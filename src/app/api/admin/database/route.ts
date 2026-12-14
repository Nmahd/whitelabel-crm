import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { z } from 'zod';
import { createClient, createUniversalAdminClient } from '@/lib/supabase/server';
import { isSuperAdminUser } from '@/lib/auth/super-admin';
import { hashPassword } from '@/lib/auth/session';
import {
  createDbAdapterFromConfig,
  loadDbConfig,
  saveDbConfig,
  type DbConnectionConfig,
  type DbEngine,
} from '@/lib/db';

const dbSwitchSchema = z.object({
  action: z.enum(['test', 'switch']),
  engine: z.enum(['supabase', 'postgres', 'mariadb', 'mongodb', 'firebase']),
  supabaseUrl: z.string().trim().optional(),
  anonKey: z.string().trim().optional(),
  serviceRoleKey: z.string().trim().optional(),
  postgresUri: z.string().trim().optional(),
  mariadbUri: z.string().trim().optional(),
  mongoUri: z.string().trim().optional(),
  mongoDbName: z.string().trim().optional(),
  firebaseServiceAccountJson: z.string().trim().optional(),
  adminPassword: z.string().min(8).optional().or(z.literal('')),
});

function maskConnection(cfg: DbConnectionConfig | null): string {
  if (!cfg) return 'Not configured';
  switch (cfg.engine) {
    case 'supabase':
      return cfg.supabaseUrl || 'Supabase Project';
    case 'postgres':
      return (cfg.postgresUri || '').replace(/:\/\/[^@]+@/, '://***:***@');
    case 'mariadb':
      return (cfg.mariadbUri || '').replace(/:\/\/[^@]+@/, '://***:***@');
    case 'mongodb':
      return `${(cfg.mongoUri || '').replace(/:\/\/[^@]+@/, '://***:***@')} (${cfg.mongoDbName || 'whitelabel_crm'})`;
    case 'firebase':
      return 'Firebase Cloud Firestore (Service Account)';
  }
}

async function requireSuperAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const admin = await createUniversalAdminClient();
  const { data: profile } = await admin
    .from('profiles')
    .select('id, email, full_name, role')
    .eq('id', user.id)
    .maybeSingle();

  if (!isSuperAdminUser({ role: profile?.role, email: user.email })) {
    return null;
  }

  return {
    user,
    admin,
    profile: {
      id: user.id,
      email: (profile?.email || user.email || '').toLowerCase(),
      fullName: profile?.full_name || 'Super Admin',
    },
  };
}

export async function GET() {
  const ctx = await requireSuperAdmin();
  if (!ctx) {
    return NextResponse.json({ error: 'Forbidden: Super Admin only' }, { status: 403 });
  }

  const cfg = await loadDbConfig();
  return NextResponse.json({
    engine: cfg?.engine || 'not-configured',
    summary: maskConnection(cfg),
  });
}

export async function POST(request: Request) {
  const ctx = await requireSuperAdmin();
  if (!ctx) {
    return NextResponse.json({ error: 'Forbidden: Super Admin only' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = dbSwitchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const v = parsed.data;
    const nextCfg: DbConnectionConfig = {
      engine: v.engine as DbEngine,
      supabaseUrl: v.supabaseUrl,
      supabaseAnonKey: v.anonKey,
      supabaseServiceRoleKey: v.serviceRoleKey,
      postgresUri: v.postgresUri,
      mariadbUri: v.mariadbUri,
      mongoUri: v.mongoUri,
      mongoDbName: v.mongoDbName || 'whitelabel_crm',
      firebaseServiceAccountJson: v.firebaseServiceAccountJson,
    };

    const adapter = createDbAdapterFromConfig(nextCfg);

    if (v.action === 'test') {
      const res = await adapter.testConnection();
      return NextResponse.json(res, { status: res.ok ? 200 : 400 });
    }

    // 1. Initialize schema on target DB
    const schemaRes = await adapter.initSchema();

    // 2. Carry over current organization_settings so branding & email config are preserved
    const { data: currentOrg } = await ctx.admin
      .from('organization_settings')
      .select('*')
      .eq('id', 1)
      .maybeSingle();

    if (currentOrg) {
      await adapter.execute({
        table: 'organization_settings',
        action: 'upsert',
        onConflict: 'id',
        data: { ...currentOrg, id: 1, setup_completed: true, updated_at: new Date().toISOString() },
      });
    } else {
      await adapter.execute({
        table: 'organization_settings',
        action: 'upsert',
        onConflict: 'id',
        data: {
          id: 1,
          company_name: 'OpenCRM',
          theme_mode: 'light',
          setup_completed: true,
          super_admin_email: ctx.profile.email,
        },
      });
    }

    // 3. Provision current Super Admin in target DB so user is not locked out
    if (nextCfg.engine === 'supabase') {
      const sbAdmin = createSupabaseAdmin(nextCfg.supabaseUrl!, nextCfg.supabaseServiceRoleKey!, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      if (v.adminPassword) {
        const { data: created } = await sbAdmin.auth.admin.createUser({
          email: ctx.profile.email,
          password: v.adminPassword,
          email_confirm: true,
          user_metadata: { full_name: ctx.profile.fullName, role: 'super_admin' },
        });
        if (created?.user) {
          await sbAdmin.from('profiles').upsert({
            id: created.user.id,
            email: ctx.profile.email,
            full_name: ctx.profile.fullName,
            role: 'super_admin',
          });
        }
      }
    } else {
      const { data: existingCrmUser } = await ctx.admin
        .from('crm_users')
        .select('password_hash')
        .eq('email', ctx.profile.email)
        .maybeSingle();

      const pwHash = v.adminPassword
        ? hashPassword(v.adminPassword)
        : (existingCrmUser?.password_hash as string | undefined) ||
          hashPassword(crypto.randomBytes(16).toString('hex'));

      await adapter.execute({
        table: 'crm_users',
        action: 'upsert',
        onConflict: 'email',
        data: {
          id: ctx.profile.id,
          email: ctx.profile.email,
          password_hash: pwHash,
          full_name: ctx.profile.fullName,
          role: 'super_admin',
        },
      });
      await adapter.execute({
        table: 'profiles',
        action: 'upsert',
        onConflict: 'email',
        data: {
          id: ctx.profile.id,
          email: ctx.profile.email,
          full_name: ctx.profile.fullName,
          role: 'super_admin',
        },
      });
    }

    // 4. Persist new DB config
    await saveDbConfig(nextCfg);

    return NextResponse.json({
      success: true,
      engine: nextCfg.engine,
      summary: maskConnection(nextCfg),
      tablesInitialized: schemaRes.tablesInitialized,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Database switch failed' },
      { status: 500 }
    );
  }
}
