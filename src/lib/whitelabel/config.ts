import { createAdminClient } from '@/lib/supabase/server';
import { decryptJsonSecret } from '@/lib/security/crypto';

export type ThemeMode = 'dark' | 'light';

export interface PublicBranding {
  companyName: string;
  logoUrl: string | null;
  themeMode: ThemeMode;
  primaryColor: string;
  accentColor: string;
  appDomain: string | null;
  emailDomain: string | null;
  emailReplyDomain: string | null;
  setupCompleted: boolean;
}

export interface EncryptedOrgSecrets {
  brevoApiKey?: string;
  smtpPass?: string;
  brevoInboundSecret?: string;
  cloudflareApiToken?: string;
  cloudflareZoneId?: string;
}

export interface ServerEmailConfig {
  companyName: string;
  appDomain: string;
  emailDomain: string;
  emailReplyDomain: string;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPass: string;
  smtpFrom: string;
  brevoApiKey: string;
  brevoInboundSecret: string;
  cloudflareApiToken: string;
  cloudflareZoneId: string;
}

export const DEFAULT_BRANDING: PublicBranding = {
  companyName: 'OpenCRM',
  logoUrl: null,
  themeMode: 'dark',
  primaryColor: '#3b82f6',
  accentColor: '#6366f1',
  appDomain: null,
  emailDomain: null,
  emailReplyDomain: null,
  setupCompleted: false,
};

function hasSupabaseEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

export async function getPublicBranding(): Promise<PublicBranding> {
  if (!hasSupabaseEnv()) {
    return DEFAULT_BRANDING;
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from('organization_settings')
      .select(
        'company_name, logo_url, theme_mode, primary_color, accent_color, app_domain, email_domain, email_reply_domain, setup_completed'
      )
      .eq('id', 1)
      .maybeSingle();

    if (error || !data) {
      return DEFAULT_BRANDING;
    }

    return {
      companyName: data.company_name || 'OpenCRM',
      logoUrl: data.logo_url || null,
      themeMode: data.theme_mode === 'light' ? 'light' : 'dark',
      primaryColor: data.primary_color || '#3b82f6',
      accentColor: data.accent_color || '#6366f1',
      appDomain: data.app_domain || null,
      emailDomain: data.email_domain || null,
      emailReplyDomain: data.email_reply_domain || null,
      setupCompleted: Boolean(data.setup_completed),
    };
  } catch {
    return DEFAULT_BRANDING;
  }
}

export async function getServerEmailConfig(): Promise<ServerEmailConfig> {
  const envDomain = (process.env.EMAIL_DOMAIN || 'example.com').trim().toLowerCase();
  const fallback: ServerEmailConfig = {
    companyName: 'OpenCRM',
    appDomain: '',
    emailDomain: envDomain,
    emailReplyDomain: (process.env.EMAIL_REPLY_DOMAIN || `reply.${envDomain}`).trim().toLowerCase(),
    smtpHost: (process.env.SMTP_HOST || '').trim(),
    smtpPort: Number((process.env.SMTP_PORT || '587').trim()),
    smtpUser: (process.env.SMTP_USER || '').trim(),
    smtpPass: (process.env.SMTP_PASS || '').trim(),
    smtpFrom: (process.env.SMTP_FROM || `noreply@${envDomain}`).trim().toLowerCase(),
    brevoApiKey: (process.env.BREVO_API_KEY || '').trim(),
    brevoInboundSecret: (process.env.BREVO_INBOUND_SECRET || '').trim(),
    cloudflareApiToken: '',
    cloudflareZoneId: '',
  };

  if (!hasSupabaseEnv()) return fallback;

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from('organization_settings')
      .select(
        'company_name, app_domain, email_domain, email_reply_domain, smtp_host, smtp_port, smtp_user, smtp_from, encrypted_secrets'
      )
      .eq('id', 1)
      .maybeSingle();

    if (error || !data) return fallback;

    const secrets = decryptJsonSecret<EncryptedOrgSecrets>(data.encrypted_secrets) || {};
    const emailDomain = (data.email_domain || fallback.emailDomain).trim().toLowerCase();
    const emailReplyDomain = (
      data.email_reply_domain || `reply.${emailDomain}`
    )
      .trim()
      .toLowerCase();

    return {
      companyName: data.company_name || fallback.companyName,
      appDomain: (data.app_domain || '').trim().toLowerCase(),
      emailDomain,
      emailReplyDomain,
      smtpHost: (data.smtp_host || fallback.smtpHost).trim(),
      smtpPort: Number(data.smtp_port || fallback.smtpPort || 587),
      smtpUser: (data.smtp_user || fallback.smtpUser).trim(),
      smtpPass: (secrets.smtpPass || fallback.smtpPass).trim(),
      smtpFrom: (data.smtp_from || fallback.smtpFrom || `noreply@${emailDomain}`).trim().toLowerCase(),
      brevoApiKey: (secrets.brevoApiKey || fallback.brevoApiKey).trim(),
      brevoInboundSecret: (secrets.brevoInboundSecret || fallback.brevoInboundSecret).trim(),
      cloudflareApiToken: (secrets.cloudflareApiToken || '').trim(),
      cloudflareZoneId: (secrets.cloudflareZoneId || '').trim(),
    };
  } catch {
    return fallback;
  }
}
