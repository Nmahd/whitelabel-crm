import fs from 'node:fs/promises';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { createClient as createSupabaseAdmin } from '@supabase/supabase-js';
import { Client as PgClient } from 'pg';
import { z } from 'zod';
import { getPublicBranding } from '@/lib/whitelabel/config';

const setupSchema = z.object({
  supabaseUrl: z.string().trim().url(),
  anonKey: z.string().trim().min(20),
  serviceRoleKey: z.string().trim().min(20),
  postgresUri: z.string().trim().min(15),
  companyName: z.string().trim().min(1).max(120),
  appDomain: z.string().trim().max(255).optional().default(''),
  adminName: z.string().trim().min(1).max(120),
  adminEmail: z.string().trim().email(),
  adminPassword: z.string().min(8, 'Password must be at least 8 characters'),
});

export async function GET() {
  const envConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );

  const branding = await getPublicBranding();

  return NextResponse.json({
    envConfigured,
    setupCompleted: branding.setupCompleted,
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
  });
}

export async function POST(request: Request) {
  try {
    const existingBranding = await getPublicBranding();
    if (existingBranding.setupCompleted) {
      return NextResponse.json(
        { error: 'Setup is already completed. Use Administration Settings to update configuration.' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const parsed = setupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const {
      supabaseUrl,
      anonKey,
      serviceRoleKey,
      postgresUri,
      companyName,
      appDomain,
      adminName,
      adminEmail,
      adminPassword,
    } = parsed.data;

    // 1. Run all SQL migrations against the provided Supabase Postgres URI
    const migrationsDir = path.join(process.cwd(), 'supabase', 'migrations');
    const files = (await fs.readdir(migrationsDir))
      .filter((f) => f.endsWith('.sql'))
      .sort((a, b) => a.localeCompare(b));

    const pg = new PgClient({
      connectionString: postgresUri,
      ssl: { rejectUnauthorized: false },
    });

    const executedMigrations: string[] = [];
    try {
      await pg.connect();
      for (const file of files) {
        const sql = await fs.readFile(path.join(migrationsDir, file), 'utf8');
        await pg.query(sql);
        executedMigrations.push(file);
      }
    } catch (dbErr) {
      return NextResponse.json(
        {
          error: `Database migration failed (${executedMigrations.length}/${files.length}): ${
            dbErr instanceof Error ? dbErr.message : 'Postgres connection error'
          }`,
        },
        { status: 400 }
      );
    } finally {
      await pg.end().catch(() => undefined);
    }

    // 2. Create or promote first Super Admin user via Supabase Admin API
    const adminClient = createSupabaseAdmin(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    let adminUserId: string | null = null;
    const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
      email: adminEmail,
      password: adminPassword,
      email_confirm: true,
      user_metadata: { full_name: adminName, role: 'super_admin' },
    });

    if (created?.user) {
      adminUserId = created.user.id;
    } else {
      const { data: listed } = await adminClient.auth.admin.listUsers({ perPage: 200 });
      const existingUser = listed?.users?.find(
        (u) => (u.email || '').toLowerCase() === adminEmail.toLowerCase()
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
      email: adminEmail.toLowerCase(),
      full_name: adminName,
      role: 'super_admin',
    });

    // 3. Persist initial organization_settings
    const cleanDomain = appDomain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '');

    await adminClient.from('organization_settings').upsert({
      id: 1,
      company_name: companyName,
      app_domain: cleanDomain || null,
      theme_mode: 'dark',
      primary_color: '#3b82f6',
      accent_color: '#6366f1',
      setup_completed: true,
      super_admin_email: adminEmail.toLowerCase(),
      updated_at: new Date().toISOString(),
    });

    // 4. Best-effort write .env.local for local / self-hosted Node deployments
    let wroteEnvLocal = false;
    const envContent = [
      `NEXT_PUBLIC_SUPABASE_URL=${supabaseUrl}`,
      `NEXT_PUBLIC_SUPABASE_ANON_KEY=${anonKey}`,
      `SUPABASE_SERVICE_ROLE_KEY=${serviceRoleKey}`,
    ].join('\n');

    try {
      const envLocalPath = path.join(process.cwd(), '.env.local');
      await fs.access(envLocalPath).catch(async () => {
        await fs.writeFile(envLocalPath, `${envContent}\n`, 'utf8');
        wroteEnvLocal = true;
      });
    } catch {
      // Read-only serverless filesystem (e.g., Vercel) - ignore safely
    }

    return NextResponse.json({
      success: true,
      migrationsCount: executedMigrations.length,
      adminEmail: adminEmail.toLowerCase(),
      wroteEnvLocal,
      envSnippet: envContent,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Setup failed' },
      { status: 500 }
    );
  }
}
