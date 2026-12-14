import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { z } from 'zod';
import { getPublicBranding } from '@/lib/whitelabel/config';
import {
  createDbAdapterFromConfig,
  loadDbConfig,
  saveDbConfig,
  type DbConnectionConfig,
  type DbEngine,
} from '@/lib/db';
import { hashPassword } from '@/lib/auth/session';

const dbFieldsSchema = z.object({
  engine: z.enum(['supabase', 'postgres', 'mariadb', 'mongodb', 'firebase']),
  supabaseUrl: z.string().trim().optional(),
  anonKey: z.string().trim().optional(),
  serviceRoleKey: z.string().trim().optional(),
  postgresUri: z.string().trim().optional(),
  mariadbUri: z.string().trim().optional(),
  mongoUri: z.string().trim().optional(),
  mongoDbName: z.string().trim().optional(),
  firebaseServiceAccountJson: z.string().trim().optional(),
});

const setupSchema = dbFieldsSchema.extend({
  action: z.enum(['test', 'install']).default('install'),
  companyName: z.string().trim().max(120).optional(),
  appDomain: z.string().trim().max(255).optional().default(''),
  themeMode: z.enum(['light', 'dark']).optional().default('light'),
  adminName: z.string().trim().max(120).optional(),
  adminEmail: z.string().trim().email().optional(),
  adminPassword: z.string().min(8).optional(),
});

function buildDbConfig(data: z.infer<typeof dbFieldsSchema>): DbConnectionConfig {
  return {
    engine: data.engine as DbEngine,
    supabaseUrl: data.supabaseUrl,
    supabaseAnonKey: data.anonKey,
    supabaseServiceRoleKey: data.serviceRoleKey,
    postgresUri: data.postgresUri,
    mariadbUri: data.mariadbUri,
    mongoUri: data.mongoUri,
    mongoDbName: data.mongoDbName || 'whitelabel_crm',
    firebaseServiceAccountJson: data.firebaseServiceAccountJson,
  };
}

export async function GET() {
  const existingCfg = await loadDbConfig();
  const branding = await getPublicBranding();

  return NextResponse.json({
    envConfigured: Boolean(existingCfg),
    activeEngine: existingCfg?.engine || null,
    setupCompleted: branding.setupCompleted,
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = setupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const existingBranding = await getPublicBranding();
    if (existingBranding.setupCompleted) {
      return NextResponse.json(
        { error: 'Setup is already completed. Use Administration Settings to update configuration.' },
        { status: 403 }
      );
    }

    const v = parsed.data;
    const dbCfg = buildDbConfig(v);
    const adapter = createDbAdapterFromConfig(dbCfg);

    // Action 1: Test Database Connection
    if (v.action === 'test') {
      const testRes = await adapter.testConnection();
      return NextResponse.json(testRes, { status: testRes.ok ? 200 : 400 });
    }

    if (!v.companyName || !v.adminName || !v.adminEmail || !v.adminPassword) {
      return NextResponse.json(
        { error: 'Company Name, Super Admin Name, Email, and Password (8+ chars) are required.' },
        { status: 400 }
      );
    }

    // 1. Initialize schema/collections
    const schemaRes = await adapter.initSchema();

    // 2. Save encrypted DB connection config
    const savedConfigFile = await saveDbConfig(dbCfg);

    // 3. Provision first Super Admin user
    const adminEmail = v.adminEmail.toLowerCase();
    if (dbCfg.engine === 'supabase') {
      const adminClient = createSupabaseAdmin(dbCfg.supabaseUrl!, dbCfg.supabaseServiceRoleKey!, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      let adminUserId: string | null = null;
      const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
        email: adminEmail,
        password: v.adminPassword,
        email_confirm: true,
        user_metadata: { full_name: v.adminName, role: 'super_admin' },
      });

      if (created?.user) {
        adminUserId = created.user.id;
      } else {
        const { data: listed } = await adminClient.auth.admin.listUsers({ perPage: 200 });
        const existingUser = listed?.users?.find(
          (u) => (u.email || '').toLowerCase() === adminEmail
        );
        if (!existingUser) {
          return NextResponse.json(
            { error: createErr?.message || 'Failed to create Super Admin user.' },
            { status: 400 }
          );
        }
        adminUserId = existingUser.id;
      }

      await adminClient.from('profiles').upsert({
        id: adminUserId,
        email: adminEmail,
        full_name: v.adminName,
        role: 'super_admin',
      });
    } else {
      const newAdminId = crypto.randomUUID();
      await adapter.execute({
        table: 'crm_users',
        action: 'upsert',
        onConflict: 'email',
        data: {
          id: newAdminId,
          email: adminEmail,
          password_hash: hashPassword(v.adminPassword),
          full_name: v.adminName,
          role: 'super_admin',
        },
      });
      await adapter.execute({
        table: 'profiles',
        action: 'upsert',
        onConflict: 'email',
        data: {
          id: newAdminId,
          email: adminEmail,
          full_name: v.adminName,
          role: 'super_admin',
        },
      });
    }

    // 4. Persist initial organization_settings
    const cleanDomain = (v.appDomain || '')
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '');

    await adapter.execute({
      table: 'organization_settings',
      action: 'upsert',
      onConflict: 'id',
      data: {
        id: 1,
        company_name: v.companyName,
        app_domain: cleanDomain || null,
        theme_mode: v.themeMode || 'light',
        primary_color: v.themeMode === 'dark' ? '#3b82f6' : '#286090',
        accent_color: v.themeMode === 'dark' ? '#3b82f6' : '#286090',
        setup_completed: true,
        super_admin_email: adminEmail,
        updated_at: new Date().toISOString(),
      },
    });

    // 5. Build env snippet for stateless/ephemeral container hosts
    const envLines: string[] = [`CRM_DB_ENGINE=${dbCfg.engine}`];
    if (dbCfg.engine === 'supabase') {
      envLines.push(
        `NEXT_PUBLIC_SUPABASE_URL=${dbCfg.supabaseUrl}`,
        `NEXT_PUBLIC_SUPABASE_ANON_KEY=${dbCfg.supabaseAnonKey}`,
        `SUPABASE_SERVICE_ROLE_KEY=${dbCfg.supabaseServiceRoleKey}`
      );
    } else if (dbCfg.engine === 'postgres') {
      envLines.push(`DATABASE_URL=${dbCfg.postgresUri}`);
    } else if (dbCfg.engine === 'mariadb') {
      envLines.push(`MARIADB_URL=${dbCfg.mariadbUri}`);
    } else if (dbCfg.engine === 'mongodb') {
      envLines.push(`MONGODB_URI=${dbCfg.mongoUri}`, `MONGODB_DB=${dbCfg.mongoDbName}`);
    } else if (dbCfg.engine === 'firebase') {
      envLines.push(`FIREBASE_SERVICE_ACCOUNT_JSON=${dbCfg.firebaseServiceAccountJson}`);
    }

    let wroteEnvLocal = false;
    if (dbCfg.engine === 'supabase') {
      try {
        const envLocalPath = path.join(process.cwd(), '.env.local');
        await fs.access(envLocalPath).catch(async () => {
          await fs.writeFile(envLocalPath, `${envLines.join('\n')}\n`, 'utf8');
          wroteEnvLocal = true;
        });
      } catch {
        // Ignore on read-only hosts
      }
    }

    return NextResponse.json({
      success: true,
      engine: dbCfg.engine,
      migrationsCount: schemaRes.tablesInitialized,
      adminEmail,
      savedConfigFile,
      wroteEnvLocal,
      envSnippet: envLines.join('\n'),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Setup failed' },
      { status: 500 }
    );
  }
}
