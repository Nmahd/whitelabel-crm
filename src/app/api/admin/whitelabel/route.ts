import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, createUniversalAdminClient } from '@/lib/supabase/server';
import { loadDbConfig } from '@/lib/db';
import { isSuperAdminUser } from '@/lib/auth/super-admin';
import { decryptJsonSecret, encryptJsonSecret } from '@/lib/security/crypto';
import type { EncryptedOrgSecrets } from '@/lib/whitelabel/config';

const updateSchema = z.object({
  companyName: z.string().trim().min(1).max(120).optional(),
  logoUrl: z.string().trim().url().nullable().optional(),
  themeMode: z.enum(['dark', 'light']).optional(),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  appDomain: z.string().trim().max(255).nullable().optional(),
  emailDomain: z.string().trim().max(255).nullable().optional(),
  emailReplyDomain: z.string().trim().max(255).nullable().optional(),
  smtpHost: z.string().trim().max(255).nullable().optional(),
  smtpPort: z.number().int().min(1).max(65535).optional(),
  smtpUser: z.string().trim().max(255).nullable().optional(),
  smtpFrom: z.string().trim().max(255).nullable().optional(),
  brevoApiKey: z.string().trim().optional(),
  smtpPass: z.string().trim().optional(),
  brevoInboundSecret: z.string().trim().optional(),
  cloudflareApiToken: z.string().trim().optional(),
  cloudflareZoneId: z.string().trim().optional(),
});

async function requireSuperAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const admin = await createUniversalAdminClient();
  const { data: profile } = await admin
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (!isSuperAdminUser({ role: profile?.role, email: user.email })) {
    return null;
  }
  return { user, admin };
}

function detectImageExtension(bytes: Uint8Array, mime: string): string | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'png';
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpg';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'webp';
  }
  if (mime === 'image/svg+xml') {
    const fullSvg = Buffer.from(bytes).toString('utf8').toLowerCase();
    if (
      fullSvg.includes('<svg') &&
      !fullSvg.includes('<script') &&
      !fullSvg.includes('<foreignobject') &&
      !fullSvg.includes('javascript:') &&
      !fullSvg.includes('data:text/html') &&
      !/\son[a-z]+\s*=/.test(fullSvg)
    ) {
      return 'svg';
    }
  }
  return null;
}

export async function GET() {
  const ctx = await requireSuperAdmin();
  if (!ctx) {
    return NextResponse.json({ error: 'Forbidden: Super Admin only' }, { status: 403 });
  }

  const { data, error } = await ctx.admin
    .from('organization_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const secrets = decryptJsonSecret<EncryptedOrgSecrets>(data?.encrypted_secrets) || {};

  return NextResponse.json({
    companyName: data?.company_name || 'OpenCRM',
    logoUrl: data?.logo_url || null,
    themeMode: data?.theme_mode === 'light' ? 'light' : 'dark',
    primaryColor: data?.primary_color || '#3b82f6',
    accentColor: data?.accent_color || '#6366f1',
    appDomain: data?.app_domain || '',
    emailDomain: data?.email_domain || '',
    emailReplyDomain: data?.email_reply_domain || '',
    smtpHost: data?.smtp_host || '',
    smtpPort: data?.smtp_port || 587,
    smtpUser: data?.smtp_user || '',
    smtpFrom: data?.smtp_from || '',
    dnsRecords: data?.dns_records || [],
    dnsVerified: Boolean(data?.dns_verified),
    hasBrevoApiKey: Boolean(secrets.brevoApiKey),
    hasSmtpPass: Boolean(secrets.smtpPass),
    hasBrevoInboundSecret: Boolean(secrets.brevoInboundSecret),
    hasCloudflareApiToken: Boolean(secrets.cloudflareApiToken),
    cloudflareZoneId: secrets.cloudflareZoneId || '',
  });
}

export async function PATCH(request: Request) {
  const ctx = await requireSuperAdmin();
  if (!ctx) {
    return NextResponse.json({ error: 'Forbidden: Super Admin only' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = updateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const v = parsed.data;
    const { data: existing } = await ctx.admin
      .from('organization_settings')
      .select('encrypted_secrets')
      .eq('id', 1)
      .maybeSingle();

    const currentSecrets = decryptJsonSecret<EncryptedOrgSecrets>(existing?.encrypted_secrets) || {};
    const nextSecrets: EncryptedOrgSecrets = {
      brevoApiKey: v.brevoApiKey !== undefined && v.brevoApiKey !== '' ? v.brevoApiKey : currentSecrets.brevoApiKey,
      smtpPass: v.smtpPass !== undefined && v.smtpPass !== '' ? v.smtpPass : currentSecrets.smtpPass,
      brevoInboundSecret:
        v.brevoInboundSecret !== undefined && v.brevoInboundSecret !== ''
          ? v.brevoInboundSecret
          : currentSecrets.brevoInboundSecret,
      cloudflareApiToken:
        v.cloudflareApiToken !== undefined && v.cloudflareApiToken !== ''
          ? v.cloudflareApiToken
          : currentSecrets.cloudflareApiToken,
      cloudflareZoneId:
        v.cloudflareZoneId !== undefined ? v.cloudflareZoneId : currentSecrets.cloudflareZoneId,
    };

    const cleanHost = (val: string | null | undefined) =>
      val === undefined
        ? undefined
        : val === null || val === ''
          ? null
          : val.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');

    const updatePayload: Record<string, unknown> = {
      id: 1,
      encrypted_secrets: encryptJsonSecret(nextSecrets),
      updated_at: new Date().toISOString(),
    };

    if (v.companyName !== undefined) updatePayload.company_name = v.companyName;
    if (v.logoUrl !== undefined) updatePayload.logo_url = v.logoUrl;
    if (v.themeMode !== undefined) updatePayload.theme_mode = v.themeMode;
    if (v.primaryColor !== undefined) updatePayload.primary_color = v.primaryColor;
    if (v.accentColor !== undefined) updatePayload.accent_color = v.accentColor;
    if (v.appDomain !== undefined) updatePayload.app_domain = cleanHost(v.appDomain);
    if (v.emailDomain !== undefined) updatePayload.email_domain = cleanHost(v.emailDomain);
    if (v.emailReplyDomain !== undefined) updatePayload.email_reply_domain = cleanHost(v.emailReplyDomain);
    if (v.smtpHost !== undefined) updatePayload.smtp_host = v.smtpHost || null;
    if (v.smtpPort !== undefined) updatePayload.smtp_port = v.smtpPort;
    if (v.smtpUser !== undefined) updatePayload.smtp_user = v.smtpUser || null;
    if (v.smtpFrom !== undefined) updatePayload.smtp_from = v.smtpFrom || null;

    const { error } = await ctx.admin.from('organization_settings').upsert(updatePayload);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update settings' },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const ctx = await requireSuperAdmin();
  if (!ctx) {
    return NextResponse.json({ error: 'Forbidden: Super Admin only' }, { status: 403 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Missing logo file' }, { status: 400 });
    }
    if (file.size > 2 * 1024 * 1024) {
      return NextResponse.json({ error: 'Logo file must be under 2MB' }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const ext = detectImageExtension(bytes, file.type);
    if (!ext) {
      return NextResponse.json(
        { error: 'Invalid image format. Allowed: PNG, JPG, WEBP, SVG (without scripts).' },
        { status: 400 }
      );
    }

    const cfg = await loadDbConfig();
    let logoUrl = '';

    if (cfg?.engine === 'supabase' && ctx.admin.storage) {
      const filePath = `logo-${Date.now()}.${ext}`;
      const { error: uploadErr } = await ctx.admin.storage
        .from('branding')
        .upload(filePath, bytes, {
          contentType: file.type || `image/${ext === 'svg' ? 'svg+xml' : ext}`,
          upsert: true,
        });

      if (!uploadErr) {
        const { data: pub } = ctx.admin.storage.from('branding').getPublicUrl(filePath);
        logoUrl = pub.publicUrl;
      }
    }

    // Universal fallback (Postgres, MariaDB, MongoDB, Firebase, or stateless hosts)
    if (!logoUrl) {
      const mime = ext === 'svg' ? 'image/svg+xml' : ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
      logoUrl = `data:${mime};base64,${Buffer.from(bytes).toString('base64')}`;
    }

    await ctx.admin
      .from('organization_settings')
      .upsert({ id: 1, logo_url: logoUrl, updated_at: new Date().toISOString() });

    return NextResponse.json({ logoUrl });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Upload failed' },
      { status: 500 }
    );
  }
}
