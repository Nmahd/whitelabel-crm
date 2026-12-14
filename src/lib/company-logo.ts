/**
 * Dynamic company logo URL helpers.
 * Logos are resolved on the fly from the company's website domain
 * without uploading or storing image binaries in the database.
 */

const IP_HOST_REGEX = /^\d{1,3}(\.\d{1,3}){3}$/;

export function normalizeWebsiteUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function extractDomainFromWebsite(raw: string | null | undefined): string | null {
  const normalized = normalizeWebsiteUrl(raw);
  if (!normalized) return null;
  try {
    const { hostname } = new URL(normalized);
    if (!hostname || hostname === 'localhost' || IP_HOST_REGEX.test(hostname)) {
      return null;
    }
    return hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return null;
  }
}

export function getCompanyLogoUrl(
  website: string | null | undefined,
  size: 64 | 128 = 128
): string | null {
  const domain = extractDomainFromWebsite(website);
  if (!domain) return null;
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=${size}`;
}
