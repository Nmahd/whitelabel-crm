import dns from 'node:dns/promises';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, createUniversalAdminClient } from '@/lib/supabase/server';
import { isSuperAdminUser } from '@/lib/auth/super-admin';
import { getServerEmailConfig } from '@/lib/whitelabel/config';

const dnsRecordSchema = z.object({
  type: z.enum(['TXT', 'CNAME', 'MX']),
  host: z.string().trim().min(1).max(255),
  value: z.string().trim().min(1).max(2048),
  priority: z.number().int().min(0).max(65535).optional(),
  purpose: z.string().trim().min(1).max(64),
  verified: z.boolean().default(false),
});

const dnsActionSchema = z.object({
  action: z.enum(['analyze', 'save-records', 'verify', 'register', 'cloudflare-sync']),
  domain: z.string().trim().min(3).max(255).optional(),
  replyDomain: z.string().trim().max(255).optional(),
  records: z.array(dnsRecordSchema).optional(),
});

export interface DnsRecordItem {
  type: 'TXT' | 'CNAME' | 'MX';
  host: string;
  value: string;
  priority?: number;
  purpose: string;
  verified: boolean;
}

export interface DomainAnalysisReport {
  domain: string;
  dnsProvider: string;
  mailProvider: string;
  nameservers: string[];
  hasSpf: boolean;
  hasDmarc: boolean;
  hasMx: boolean;
  existingMx: Array<{ exchange: string; priority: number }>;
  existingSpf: string | null;
  existingDmarc: string | null;
}

function normalizeDomainInput(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '');
}

function resolveFqdn(host: string, domain: string): string {
  const clean = host.trim().toLowerCase().replace(/\.$/, '');
  if (!clean || clean === '@') return domain;
  if (clean === domain || clean.endsWith(`.${domain}`)) return clean;
  return `${clean}.${domain}`;
}

function detectDnsProvider(nameservers: string[]): string {
  const joined = nameservers.join(' ').toLowerCase();
  if (joined.includes('cloudflare')) return 'Cloudflare';
  if (joined.includes('awsdns')) return 'AWS Route 53';
  if (joined.includes('domaincontrol')) return 'GoDaddy';
  if (joined.includes('registrar-servers')) return 'Namecheap';
  if (joined.includes('googledomains') || joined.includes('google.com')) return 'Google Cloud DNS';
  if (joined.includes('digitalocean')) return 'DigitalOcean';
  if (joined.includes('vercel-dns')) return 'Vercel DNS';
  return nameservers.length > 0 ? nameservers[0] : 'Unknown';
}

function detectMailProvider(mx: Array<{ exchange: string; priority: number }>): string {
  const joined = mx.map((m) => m.exchange.toLowerCase()).join(' ');
  if (joined.includes('google.com') || joined.includes('googlemail.com')) return 'Google Workspace';
  if (joined.includes('outlook.com') || joined.includes('protection.outlook')) return 'Microsoft 365';
  if (joined.includes('zoho.')) return 'Zoho Mail';
  if (joined.includes('brevo.com') || joined.includes('sendinblue')) return 'Brevo';
  if (joined.includes('amazonses.com')) return 'Amazon SES';
  if (joined.includes('mailgun.org')) return 'Mailgun';
  if (joined.includes('mimecast') || joined.includes('pphosted')) return 'Enterprise Relay';
  return mx.length > 0 ? `Custom (${mx[0].exchange})` : 'No MX Configured';
}

async function analyzeDomainLive(domain: string): Promise<DomainAnalysisReport> {
  const [mxRes, txtRes, dmarcRes, nsRes] = await Promise.allSettled([
    dns.resolveMx(domain),
    dns.resolveTxt(domain),
    dns.resolveTxt(`_dmarc.${domain}`),
    dns.resolveNs(domain),
  ]);

  const existingMx =
    mxRes.status === 'fulfilled'
      ? mxRes.value.map((m) => ({ exchange: m.exchange.toLowerCase(), priority: m.priority }))
      : [];

  const rootTxt =
    txtRes.status === 'fulfilled' ? txtRes.value.map((chunks) => chunks.join('')) : [];
  const dmarcTxt =
    dmarcRes.status === 'fulfilled' ? dmarcRes.value.map((chunks) => chunks.join('')) : [];
  const nameservers =
    nsRes.status === 'fulfilled' ? nsRes.value.map((n) => n.toLowerCase()) : [];

  const existingSpf = rootTxt.find((t) => t.toLowerCase().startsWith('v=spf1')) || null;
  const existingDmarc = dmarcTxt.find((t) => t.toLowerCase().startsWith('v=dmarc1')) || null;

  return {
    domain,
    dnsProvider: detectDnsProvider(nameservers),
    mailProvider: detectMailProvider(existingMx),
    nameservers,
    hasSpf: Boolean(existingSpf),
    hasDmarc: Boolean(existingDmarc),
    hasMx: existingMx.length > 0,
    existingMx,
    existingSpf,
    existingDmarc,
  };
}

async function verifyRecordLive(rec: DnsRecordItem, domain: string): Promise<boolean> {
  const fqdn = resolveFqdn(rec.host, domain);
  const expected = rec.value.trim().toLowerCase().replace(/\.$/, '');

  try {
    if (rec.type === 'TXT') {
      const rows = await dns.resolveTxt(fqdn);
      const flat = rows.map((chunks) => chunks.join('').trim().toLowerCase());
      return flat.some((val) => val === expected || val.includes(expected));
    }
    if (rec.type === 'MX') {
      const rows = await dns.resolveMx(fqdn);
      return rows.some(
        (m) => m.exchange.trim().toLowerCase().replace(/\.$/, '') === expected
      );
    }
    if (rec.type === 'CNAME') {
      const rows = await dns.resolveCname(fqdn);
      return rows.some((c) => c.trim().toLowerCase().replace(/\.$/, '') === expected);
    }
  } catch {
    return false;
  }
  return false;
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
    .select('role')
    .eq('id', user.id)
    .maybeSingle();

  if (!isSuperAdminUser({ role: profile?.role, email: user.email })) {
    return null;
  }
  return { user, admin };
}

function mapBrevoRecords(
  raw: Record<string, unknown>,
  domain: string,
  replyDomain: string
): DnsRecordItem[] {
  const records: DnsRecordItem[] = [];
  const dnsMap = (raw.dns_records || {}) as Record<
    string,
    { type?: string; host_name?: string; value?: string; status?: boolean }
  >;

  for (const [key, rec] of Object.entries(dnsMap)) {
    if (!rec || !rec.host_name || !rec.value) continue;
    records.push({
      type: (rec.type?.toUpperCase() === 'CNAME' ? 'CNAME' : 'TXT') as 'TXT' | 'CNAME',
      host: rec.host_name,
      value: rec.value,
      purpose: key.toUpperCase(),
      verified: Boolean(rec.status),
    });
  }

  records.push({
    type: 'MX',
    host: replyDomain || `reply.${domain}`,
    value: 'mx.brevo.com',
    priority: 10,
    purpose: 'INBOUND_REPLY_MX',
    verified: Boolean(raw.verified),
  });

  return records;
}

async function syncCloudflareDns(
  token: string,
  zoneIdInput: string,
  domain: string,
  records: DnsRecordItem[]
): Promise<{ synced: number; zoneId: string }> {
  let zoneId = zoneIdInput.trim();

  if (!zoneId) {
    const zoneRes = await fetch(
      `https://api.cloudflare.com/client/v4/zones?name=${encodeURIComponent(domain)}`,
      { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } }
    );
    const zoneJson = await zoneRes.json();
    if (!zoneRes.ok || !zoneJson.success || !zoneJson.result?.[0]?.id) {
      throw new Error(
        zoneJson?.errors?.[0]?.message || `Cloudflare zone not found for ${domain}`
      );
    }
    zoneId = zoneJson.result[0].id as string;
  }

  let synced = 0;
  for (const rec of records) {
    const name = resolveFqdn(rec.host, domain);
    const listRes = await fetch(
      `https://api.cloudflare.com/client/v4/zones/${zoneId}/dns_records?type=${rec.type}&name=${encodeURIComponent(name)}`,
      { headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } }
    );
    const listJson = await listRes.json();
    const existingId = listJson?.result?.[0]?.id as string | undefined;

    const payload: Record<string, unknown> = {
      type: rec.type,
      name,
      content: rec.value,
      ttl: 3600,
      ...(rec.type === 'MX' ? { priority: rec.priority || 10 } : {}),
      ...(rec.type === 'CNAME' ? { proxied: false } : {}),
    };

    const endpoint = existingId
      ? `https://api.cloudflare.com/client/v4/zones/${zoneId}/dns_records/${existingId}`
      : `https://api.cloudflare.com/client/v4/zones/${zoneId}/dns_records`;

    const writeRes = await fetch(endpoint, {
      method: existingId ? 'PUT' : 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (writeRes.ok) synced += 1;
  }

  return { synced, zoneId };
}

export async function POST(request: Request) {
  const ctx = await requireSuperAdmin();
  if (!ctx) {
    return NextResponse.json({ error: 'Forbidden: Super Admin only' }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = dnsActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid request payload' }, { status: 400 });
    }

    const cfg = await getServerEmailConfig();
    const domain = normalizeDomainInput(parsed.data.domain || cfg.emailDomain || '');
    const replyDomain = normalizeDomainInput(
      parsed.data.replyDomain || cfg.emailReplyDomain || (domain ? `reply.${domain}` : '')
    );

    if (!domain || !domain.includes('.')) {
      return NextResponse.json({ error: 'Valid website or email domain is required.' }, { status: 400 });
    }

    // 1. Analyze any website/domain's live MX, SPF, DMARC & Nameservers
    if (parsed.data.action === 'analyze') {
      const analysis = await analyzeDomainLive(domain);
      const suggestedRecords: DnsRecordItem[] = [];

      if (analysis.existingMx.length > 0) {
        for (const mx of analysis.existingMx) {
          suggestedRecords.push({
            type: 'MX',
            host: '@',
            value: mx.exchange,
            priority: mx.priority,
            purpose: 'MX',
            verified: true,
          });
        }
      } else {
        suggestedRecords.push({
          type: 'MX',
          host: '@',
          value: `mail.${domain}`,
          priority: 10,
          purpose: 'MX',
          verified: false,
        });
      }

      suggestedRecords.push({
        type: 'TXT',
        host: '@',
        value: analysis.existingSpf || 'v=spf1 a mx ~all',
        purpose: 'SPF',
        verified: analysis.hasSpf,
      });

      suggestedRecords.push({
        type: 'TXT',
        host: `_dmarc.${domain}`,
        value: analysis.existingDmarc || `v=DMARC1; p=quarantine; rua=mailto:postmaster@${domain}`,
        purpose: 'DMARC',
        verified: analysis.hasDmarc,
      });

      const allVerified = suggestedRecords.length > 0 && suggestedRecords.every((r) => r.verified);

      await ctx.admin
        .from('organization_settings')
        .update({
          email_domain: domain,
          email_reply_domain: replyDomain || `reply.${domain}`,
          dns_records: suggestedRecords,
          dns_verified: allVerified,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1);

      return NextResponse.json({
        success: true,
        analysis,
        dnsRecords: suggestedRecords,
        dnsVerified: allVerified,
      });
    }

    // 2. Save custom MX / SPF / DKIM / DMARC records
    if (parsed.data.action === 'save-records') {
      const records = parsed.data.records || [];
      const allVerified = records.length > 0 && records.every((r) => r.verified);
      await ctx.admin
        .from('organization_settings')
        .update({
          email_domain: domain,
          email_reply_domain: replyDomain || `reply.${domain}`,
          dns_records: records,
          dns_verified: allVerified,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1);

      return NextResponse.json({ success: true, dnsRecords: records, dnsVerified: allVerified });
    }

    // 3. Universal Live DNS Verification (works for ANY provider — Google, Zoho, M365, SES, Brevo, Custom)
    if (parsed.data.action === 'verify') {
      const { data: orgRow } = await ctx.admin
        .from('organization_settings')
        .select('dns_records')
        .eq('id', 1)
        .maybeSingle();

      const existingRecords =
        parsed.data.records ||
        (Array.isArray(orgRow?.dns_records) ? (orgRow.dns_records as DnsRecordItem[]) : []);

      if (existingRecords.length === 0) {
        return NextResponse.json(
          { error: 'No DNS records to verify. Click Analyze Domain or add custom records first.' },
          { status: 400 }
        );
      }

      const verifiedRecords = await Promise.all(
        existingRecords.map(async (rec) => ({
          ...rec,
          verified: await verifyRecordLive(rec, domain),
        }))
      );

      const allVerified = verifiedRecords.every((r) => r.verified);

      await ctx.admin
        .from('organization_settings')
        .update({
          email_domain: domain,
          email_reply_domain: replyDomain,
          dns_records: verifiedRecords,
          dns_verified: allVerified,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1);

      return NextResponse.json({
        success: true,
        dnsRecords: verifiedRecords,
        dnsVerified: allVerified,
      });
    }

    // 4. Optional Brevo Domain Auto-Generator
    if (parsed.data.action === 'register') {
      if (!cfg.brevoApiKey) {
        return NextResponse.json(
          { error: 'Save your Brevo API Key first, or use Analyze Domain + Custom DNS.' },
          { status: 400 }
        );
      }

      let brevoData: Record<string, unknown> = {};
      const regRes = await fetch('https://api.brevo.com/v3/senders/domains', {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          'api-key': cfg.brevoApiKey,
        },
        body: JSON.stringify({ name: domain }),
      });
      const regJson = await regRes.json();
      if (regRes.ok) {
        brevoData = regJson;
      } else {
        const getRes = await fetch(
          `https://api.brevo.com/v3/senders/domains/${encodeURIComponent(domain)}`,
          { headers: { accept: 'application/json', 'api-key': cfg.brevoApiKey } }
        );
        if (!getRes.ok) {
          return NextResponse.json(
            { error: regJson?.message || 'Brevo domain registration failed' },
            { status: 400 }
          );
        }
        brevoData = await getRes.json();
      }

      const records = mapBrevoRecords(brevoData, domain, replyDomain);
      const verified = Boolean(brevoData.verified || brevoData.authenticated);

      await ctx.admin
        .from('organization_settings')
        .update({
          email_domain: domain,
          email_reply_domain: replyDomain,
          dns_records: records,
          dns_verified: verified,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1);

      return NextResponse.json({ success: true, dnsRecords: records, dnsVerified: verified });
    }

    // 5. Optional 1-Click Cloudflare Sync for ANY configured records
    if (parsed.data.action === 'cloudflare-sync') {
      if (!cfg.cloudflareApiToken) {
        return NextResponse.json(
          { error: 'Save your Cloudflare API Token first for 1-click DNS sync.' },
          { status: 400 }
        );
      }

      const { data: orgRow } = await ctx.admin
        .from('organization_settings')
        .select('dns_records')
        .eq('id', 1)
        .maybeSingle();

      const recordsToSync =
        parsed.data.records ||
        (Array.isArray(orgRow?.dns_records) ? (orgRow.dns_records as DnsRecordItem[]) : []);

      if (recordsToSync.length === 0) {
        return NextResponse.json(
          { error: 'No DNS records configured. Analyze Domain or add records first.' },
          { status: 400 }
        );
      }

      const cfResult = await syncCloudflareDns(
        cfg.cloudflareApiToken,
        cfg.cloudflareZoneId,
        domain,
        recordsToSync
      );

      const verifiedRecords = await Promise.all(
        recordsToSync.map(async (rec) => ({
          ...rec,
          verified: await verifyRecordLive(rec, domain),
        }))
      );
      const allVerified = verifiedRecords.every((r) => r.verified);

      await ctx.admin
        .from('organization_settings')
        .update({
          email_domain: domain,
          email_reply_domain: replyDomain,
          dns_records: verifiedRecords,
          dns_verified: allVerified,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1);

      return NextResponse.json({
        success: true,
        cloudflareSynced: cfResult.synced,
        dnsRecords: verifiedRecords,
        dnsVerified: allVerified,
      });
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'DNS operation failed' },
      { status: 500 }
    );
  }
}
