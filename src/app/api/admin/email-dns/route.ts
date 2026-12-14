import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import { isSuperAdminUser } from '@/lib/auth/super-admin';
import { getServerEmailConfig } from '@/lib/whitelabel/config';

const dnsActionSchema = z.object({
  action: z.enum(['register', 'verify', 'cloudflare-sync']),
  domain: z.string().trim().min(3).max(255).optional(),
  replyDomain: z.string().trim().max(255).optional(),
});

export interface DnsRecordItem {
  type: 'TXT' | 'CNAME' | 'MX';
  host: string;
  value: string;
  priority?: number;
  purpose: string;
  verified: boolean;
}

async function requireSuperAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const admin = createAdminClient();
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
  const dns = (raw.dns_records || {}) as Record<
    string,
    { type?: string; host_name?: string; value?: string; status?: boolean }
  >;

  for (const [key, rec] of Object.entries(dns)) {
    if (!rec || !rec.host_name || !rec.value) continue;
    records.push({
      type: (rec.type?.toUpperCase() === 'CNAME' ? 'CNAME' : 'TXT') as 'TXT' | 'CNAME',
      host: rec.host_name,
      value: rec.value,
      purpose: key.toUpperCase(),
      verified: Boolean(rec.status),
    });
  }

  // Always include inbound reply MX record for 2-way CRM threading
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
    const name = rec.host === '@' || rec.host === domain ? domain : rec.host.endsWith(domain) ? rec.host : `${rec.host}.${domain}`;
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
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    }

    const cfg = await getServerEmailConfig();
    if (!cfg.brevoApiKey) {
      return NextResponse.json(
        { error: 'Save your Brevo API Key in Email Settings first.' },
        { status: 400 }
      );
    }

    const domain = (parsed.data.domain || cfg.emailDomain || '').trim().toLowerCase();
    const replyDomain = (parsed.data.replyDomain || cfg.emailReplyDomain || `reply.${domain}`)
      .trim()
      .toLowerCase();

    if (!domain || !domain.includes('.')) {
      return NextResponse.json({ error: 'Valid email domain is required.' }, { status: 400 });
    }

    let brevoData: Record<string, unknown> = {};

    if (parsed.data.action === 'register') {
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
        // Domain may already exist in Brevo; fetch its configuration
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
    } else if (parsed.data.action === 'verify') {
      const authRes = await fetch(
        `https://api.brevo.com/v3/senders/domains/${encodeURIComponent(domain)}/authenticate`,
        {
          method: 'PUT',
          headers: { accept: 'application/json', 'api-key': cfg.brevoApiKey },
        }
      );
      const getRes = await fetch(
        `https://api.brevo.com/v3/senders/domains/${encodeURIComponent(domain)}`,
        { headers: { accept: 'application/json', 'api-key': cfg.brevoApiKey } }
      );
      if (!authRes.ok && !getRes.ok) {
        return NextResponse.json({ error: 'Brevo verification failed' }, { status: 400 });
      }
      brevoData = getRes.ok ? await getRes.json() : await authRes.json();
    } else if (parsed.data.action === 'cloudflare-sync') {
      if (!cfg.cloudflareApiToken) {
        return NextResponse.json(
          { error: 'Save your Cloudflare API Token first for 1-click DNS sync.' },
          { status: 400 }
        );
      }

      const getRes = await fetch(
        `https://api.brevo.com/v3/senders/domains/${encodeURIComponent(domain)}`,
        { headers: { accept: 'application/json', 'api-key': cfg.brevoApiKey } }
      );
      if (!getRes.ok) {
        return NextResponse.json(
          { error: 'Register the domain with Brevo first before Cloudflare sync.' },
          { status: 400 }
        );
      }
      brevoData = await getRes.json();
      const recordsToSync = mapBrevoRecords(brevoData, domain, replyDomain);
      const cfResult = await syncCloudflareDns(
        cfg.cloudflareApiToken,
        cfg.cloudflareZoneId,
        domain,
        recordsToSync
      );

      // Trigger Brevo re-check after pushing DNS records
      await fetch(
        `https://api.brevo.com/v3/senders/domains/${encodeURIComponent(domain)}/authenticate`,
        { method: 'PUT', headers: { accept: 'application/json', 'api-key': cfg.brevoApiKey } }
      ).catch(() => undefined);

      const finalRes = await fetch(
        `https://api.brevo.com/v3/senders/domains/${encodeURIComponent(domain)}`,
        { headers: { accept: 'application/json', 'api-key': cfg.brevoApiKey } }
      );
      if (finalRes.ok) {
        brevoData = await finalRes.json();
      }

      const finalRecords = mapBrevoRecords(brevoData, domain, replyDomain);
      const verified = Boolean(brevoData.verified || brevoData.authenticated);

      await ctx.admin
        .from('organization_settings')
        .update({
          email_domain: domain,
          email_reply_domain: replyDomain,
          dns_records: finalRecords,
          dns_verified: verified,
          updated_at: new Date().toISOString(),
        })
        .eq('id', 1);

      return NextResponse.json({
        success: true,
        cloudflareSynced: cfResult.synced,
        dnsRecords: finalRecords,
        dnsVerified: verified,
      });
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

    return NextResponse.json({
      success: true,
      dnsRecords: records,
      dnsVerified: verified,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'DNS operation failed' },
      { status: 500 }
    );
  }
}
