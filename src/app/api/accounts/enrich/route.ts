import dns from 'dns/promises';
import net from 'net';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { extractDomainFromWebsite, getCompanyLogoUrl, normalizeWebsiteUrl } from '@/lib/company-logo';

const enrichRequestSchema = z.object({
  website: z.string().trim().min(1, 'Website URL is required').max(500),
});

const MAX_HTML_BYTES = 750_000;
const FETCH_TIMEOUT_MS = 6_000;

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some(Number.isNaN)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (
      lower === '::1' ||
      lower === '::' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe80') ||
      lower.startsWith('::ffff:127.') ||
      lower.startsWith('::ffff:10.') ||
      lower.startsWith('::ffff:192.168.')
    ) {
      return true;
    }
    return false;
  }
  return true;
}

async function assertSafePublicHost(targetUrl: URL): Promise<void> {
  const host = targetUrl.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Local or internal hostnames are not allowed.');
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new Error('Private IP addresses are not allowed.');
    }
    return;
  }

  const records = await dns.lookup(host, { all: true });
  if (!records.length) {
    throw new Error('Unable to resolve website domain.');
  }
  for (const record of records) {
    if (isPrivateIp(record.address)) {
      throw new Error('Target domain resolves to a restricted network.');
    }
  }
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMetaContent(html: string, attrName: 'name' | 'property', attrValue: string): string | null {
  const escaped = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patternA = new RegExp(
    `<meta[^>]*\\b${attrName}=["']${escaped}["'][^>]*\\bcontent=["']([^"']+)["'][^>]*>`,
    'i'
  );
  const patternB = new RegExp(
    `<meta[^>]*\\bcontent=["']([^"']+)["'][^>]*\\b${attrName}=["']${escaped}["'][^>]*>`,
    'i'
  );
  const match = html.match(patternA) || html.match(patternB);
  return match?.[1] ? decodeHtmlEntities(match[1]) : null;
}

function extractLinkHref(html: string, relKeywords: string[]): string | null {
  for (const rel of relKeywords) {
    const escaped = rel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const patternA = new RegExp(
      `<link[^>]*\\brel=["'][^"']*\\b${escaped}\\b[^"']*["'][^>]*\\bhref=["']([^"']+)["'][^>]*>`,
      'i'
    );
    const patternB = new RegExp(
      `<link[^>]*\\bhref=["']([^"']+)["'][^>]*\\brel=["'][^"']*\\b${escaped}\\b[^"']*["'][^>]*>`,
      'i'
    );
    const match = html.match(patternA) || html.match(patternB);
    if (match?.[1]) return match[1].trim();
  }
  return null;
}

function resolveHttpUrl(candidate: string | null, baseUrl: string): string | null {
  if (!candidate) return null;
  try {
    const resolved = new URL(candidate, baseUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return null;
    return resolved.toString();
  } catch {
    return null;
  }
}

function extractJsonLdOrganization(html: string): {
  name?: string;
  email?: string;
  phone?: string;
  industry?: string;
  logo?: string;
} {
  const result: { name?: string; email?: string; phone?: string; industry?: string; logo?: string } = {};
  const scriptRegex = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;

  while ((match = scriptRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      const items = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.['@graph'])
          ? parsed['@graph']
          : [parsed];

      for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        const typeVal = Array.isArray(item['@type']) ? item['@type'].join(' ') : String(item['@type'] || '');
        if (!/Organization|LocalBusiness|Corporation|Company|WebSite/i.test(typeVal)) continue;

        if (!result.name && typeof item.name === 'string') result.name = item.name.trim();
        if (!result.email && typeof item.email === 'string') {
          result.email = item.email.replace(/^mailto:/i, '').trim();
        }
        if (!result.phone && typeof item.telephone === 'string') {
          result.phone = item.telephone.trim();
        }
        if (!result.industry && typeof item.industry === 'string') {
          result.industry = item.industry.trim();
        }
        if (!result.logo) {
          if (typeof item.logo === 'string') result.logo = item.logo;
          else if (item.logo && typeof item.logo.url === 'string') result.logo = item.logo.url;
        }
      }
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }
  return result;
}

function extractTitleFallback(html: string, domain: string | null): string | null {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (titleMatch?.[1]) {
    const cleaned = decodeHtmlEntities(titleMatch[1]).split(/\s[|\-–—:]\s/)[0]?.trim();
    if (cleaned && cleaned.length >= 2 && cleaned.length <= 80) {
      return cleaned;
    }
  }
  if (!domain) return null;
  const base = domain.split('.')[0] || '';
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : null;
}

function extractContactEmail(html: string): string | null {
  const mailtoMatch = html.match(/href=["']mailto:([^"'?#\s>]+)/i);
  if (mailtoMatch?.[1]) {
    const candidate = decodeHtmlEntities(mailtoMatch[1]).toLowerCase();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate)) return candidate;
  }

  const emailRegex = /\b([a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,})\b/gi;
  let m: RegExpExecArray | null;
  while ((m = emailRegex.exec(html)) !== null) {
    const email = m[1].toLowerCase();
    if (
      !email.includes('example.') &&
      !email.includes('sentry.') &&
      !email.includes('wixpress.') &&
      !email.endsWith('.png') &&
      !email.endsWith('.jpg') &&
      !email.startsWith('noreply@') &&
      !email.startsWith('no-reply@')
    ) {
      return email;
    }
  }
  return null;
}

function extractContactPhone(html: string): string | null {
  const telMatch = html.match(/href=["']tel:([^"']+)/i);
  if (telMatch?.[1]) {
    const cleaned = decodeHtmlEntities(telMatch[1]).trim();
    if (cleaned.length >= 7 && cleaned.length <= 24) return cleaned;
  }
  return null;
}

async function readLimitedText(response: Response, limitBytes: number): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      total += value.byteLength;
      chunks.push(value);
      if (total >= limitBytes) {
        await reader.cancel();
        break;
      }
    }
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(Buffer.concat(chunks));
}

/**
 * Authenticated endpoint to preview & extract public company metadata
 * from a website URL without uploading or storing logos in the database.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = enrichRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Valid website URL is required.' },
        { status: 400 }
      );
    }

    const normalizedUrl = normalizeWebsiteUrl(parsed.data.website);
    if (!normalizedUrl) {
      return NextResponse.json(
        { error: 'Please enter a valid website domain (e.g. example.com).' },
        { status: 400 }
      );
    }

    const targetUrl = new URL(normalizedUrl);
    await assertSafePublicHost(targetUrl);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    let html = '';
    let finalUrl = normalizedUrl;

    try {
      const response = await fetch(normalizedUrl, {
        method: 'GET',
        redirect: 'follow',
        signal: controller.signal,
        headers: {
          'User-Agent': 'OpenCRM-MetadataBot/1.0',
          Accept: 'text/html,application/xhtml+xml',
        },
      });

      finalUrl = response.url || normalizedUrl;
      await assertSafePublicHost(new URL(finalUrl));

      if (!response.ok) {
        return NextResponse.json(
          {
            error: `Website returned HTTP ${response.status}. You can still fill details manually.`,
            website: finalUrl,
            logoUrl: getCompanyLogoUrl(finalUrl),
          },
          { status: 422 }
        );
      }

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('text/html') && !contentType.includes('application/xhtml+xml')) {
        return NextResponse.json(
          {
            error: 'Website did not return HTML metadata. You can continue manually.',
            website: finalUrl,
            logoUrl: getCompanyLogoUrl(finalUrl),
          },
          { status: 422 }
        );
      }

      html = await readLimitedText(response, MAX_HTML_BYTES);
    } finally {
      clearTimeout(timeoutId);
    }

    const domain = extractDomainFromWebsite(finalUrl);
    const org = extractJsonLdOrganization(html);

    const ogSiteName = extractMetaContent(html, 'property', 'og:site_name');
    const appName = extractMetaContent(html, 'name', 'application-name');
    const name = org.name || ogSiteName || appName || extractTitleFallback(html, domain);

    const description =
      extractMetaContent(html, 'property', 'og:description') ||
      extractMetaContent(html, 'name', 'description');

    const iconHref = extractLinkHref(html, ['apple-touch-icon', 'icon', 'shortcut icon']);
    const logoUrl =
      resolveHttpUrl(org.logo || null, finalUrl) ||
      resolveHttpUrl(iconHref, finalUrl) ||
      getCompanyLogoUrl(finalUrl);

    const email = org.email || extractContactEmail(html);
    const phone = org.phone || extractContactPhone(html);
    const industry = org.industry || null;

    return NextResponse.json({
      website: finalUrl,
      domain,
      name: name || '',
      industry: industry || '',
      phone: phone || '',
      email: email || '',
      description: description || '',
      logoUrl: logoUrl || null,
    });
  } catch (err) {
    const message =
      err instanceof Error && err.name === 'AbortError'
        ? 'Website timed out while fetching. You can fill details manually.'
        : err instanceof Error
          ? err.message
          : 'Could not fetch website details. You can continue manually.';
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
