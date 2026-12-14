export interface SignatureProfile {
  fullName: string;
  email: string;
  title?: string | null;
  phone?: string | null;
  companyName?: string | null;
  companyDomain?: string | null;
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Clean, lightweight personal-style email signature (no <table>, no badge boxes,
 * no <a> tracking-link hooks) so 1-to-1 CRM emails land in Gmail Primary instead of Promotions.
 */
export function buildCrmHtmlSignature(profile: SignatureProfile): string {
  const safeName = escapeHtml(profile.fullName.trim() || profile.email);
  const safeEmail = escapeHtml(profile.email.trim());
  const safeTitle = profile.title?.trim() ? escapeHtml(profile.title.trim()) : '';
  const safePhone = profile.phone?.trim() ? escapeHtml(profile.phone.trim()) : '';
  const safeCompany = escapeHtml((profile.companyName || 'OpenCRM').trim());
  const safeDomain = profile.companyDomain?.trim() ? escapeHtml(profile.companyDomain.trim()) : '';

  const roleLine = safeTitle ? `${safeTitle} · ${safeCompany}` : safeCompany;
  const contactParts = [safeEmail, ...(safePhone ? [safePhone] : []), ...(safeDomain ? [safeDomain] : [])].join(' · ');

  return `<div style="margin-top:18px;padding-top:12px;border-top:1px solid #e2e8f0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:13px;line-height:1.55;color:#334155;">
  <div style="color:#94a3b8;font-size:12px;">--</div>
  <div style="font-weight:600;color:#0f172a;">${safeName}</div>
  <div style="color:#475569;">${roleLine}</div>
  <div style="color:#64748b;margin-top:2px;">${contactParts}</div>
</div>`;
}

export function buildCrmTextSignature(profile: SignatureProfile): string {
  const name = profile.fullName.trim() || profile.email;
  const company = (profile.companyName || 'OpenCRM').trim();
  const roleLine = profile.title?.trim() ? `${profile.title.trim()} · ${company}` : company;
  const domain = profile.companyDomain?.trim();
  const contactParts = [
    profile.email.trim(),
    ...(profile.phone?.trim() ? [profile.phone.trim()] : []),
    ...(domain ? [domain] : []),
  ].join(' · ');

  return ['--', name, roleLine, contactParts].join('\n');
}

export function buildOutboundEmailContent(
  body: string,
  profile: SignatureProfile,
  includeSignature: boolean
): { text: string; html: string } {
  const escapedBody = escapeHtml(body).replace(/\r?\n/g, '<br />');
  const signatureHtml = includeSignature ? buildCrmHtmlSignature(profile) : '';
  const signatureText = includeSignature ? `\n\n${buildCrmTextSignature(profile)}` : '';

  const html = `<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:14px;line-height:1.6;color:#1e293b;">
  <div>${escapedBody}</div>
  ${signatureHtml}
</div>`;

  return {
    text: `${body}${signatureText}`,
    html,
  };
}
