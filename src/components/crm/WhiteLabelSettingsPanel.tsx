'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  Palette,
  Upload,
  Globe,
  Mail,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  Zap,
  Moon,
  Sun,
  Copy,
  Check,
  Save,
} from 'lucide-react';
import { useBranding } from '@/components/crm/BrandingThemeProvider';
import { extractColorsFromLogoFile } from '@/lib/whitelabel/color-extract';

interface DnsRecordItem {
  type: 'TXT' | 'CNAME' | 'MX';
  host: string;
  value: string;
  priority?: number;
  purpose: string;
  verified: boolean;
}

export default function WhiteLabelSettingsPanel() {
  const { refreshBranding, applyThemeVars } = useBranding();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [dnsLoading, setDnsLoading] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [companyName, setCompanyName] = useState('OpenCRM');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [themeMode, setThemeMode] = useState<'dark' | 'light'>('dark');
  const [primaryColor, setPrimaryColor] = useState('#3b82f6');
  const [accentColor, setAccentColor] = useState('#6366f1');
  const [appDomain, setAppDomain] = useState('');
  const [emailDomain, setEmailDomain] = useState('');
  const [emailReplyDomain, setEmailReplyDomain] = useState('');

  const [smtpHost, setSmtpHost] = useState('smtp-relay.brevo.com');
  const [smtpPort, setSmtpPort] = useState(587);
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpFrom, setSmtpFrom] = useState('');

  const [brevoApiKey, setBrevoApiKey] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [brevoInboundSecret, setBrevoInboundSecret] = useState('');
  const [cloudflareApiToken, setCloudflareApiToken] = useState('');
  const [cloudflareZoneId, setCloudflareZoneId] = useState('');

  const [hasBrevoApiKey, setHasBrevoApiKey] = useState(false);
  const [hasSmtpPass, setHasSmtpPass] = useState(false);
  const [hasBrevoInboundSecret, setHasBrevoInboundSecret] = useState(false);
  const [hasCloudflareApiToken, setHasCloudflareApiToken] = useState(false);

  const [dnsRecords, setDnsRecords] = useState<DnsRecordItem[]>([]);
  const [dnsVerified, setDnsVerified] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadSettings = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const res = await fetch('/api/admin/whitelabel');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load white-label settings');

      setCompanyName(data.companyName || 'OpenCRM');
      setLogoUrl(data.logoUrl || null);
      setThemeMode(data.themeMode === 'light' ? 'light' : 'dark');
      setPrimaryColor(data.primaryColor || '#3b82f6');
      setAccentColor(data.accentColor || '#6366f1');
      setAppDomain(data.appDomain || '');
      setEmailDomain(data.emailDomain || '');
      setEmailReplyDomain(data.emailReplyDomain || '');
      setSmtpHost(data.smtpHost || 'smtp-relay.brevo.com');
      setSmtpPort(data.smtpPort || 587);
      setSmtpUser(data.smtpUser || '');
      setSmtpFrom(data.smtpFrom || '');
      setHasBrevoApiKey(Boolean(data.hasBrevoApiKey));
      setHasSmtpPass(Boolean(data.hasSmtpPass));
      setHasBrevoInboundSecret(Boolean(data.hasBrevoInboundSecret));
      setHasCloudflareApiToken(Boolean(data.hasCloudflareApiToken));
      setCloudflareZoneId(data.cloudflareZoneId || '');
      setDnsRecords(Array.isArray(data.dnsRecords) ? data.dnsRecords : []);
      setDnsVerified(Boolean(data.dnsVerified));
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Load failed' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/whitelabel')
      .then(async (res) => ({ ok: res.ok, data: await res.json() }))
      .then(({ ok, data }) => {
        if (!active) return;
        if (!ok) throw new Error(data.error || 'Failed to load white-label settings');
        setCompanyName(data.companyName || 'OpenCRM');
        setLogoUrl(data.logoUrl || null);
        setThemeMode(data.themeMode === 'light' ? 'light' : 'dark');
        setPrimaryColor(data.primaryColor || '#3b82f6');
        setAccentColor(data.accentColor || '#6366f1');
        setAppDomain(data.appDomain || '');
        setEmailDomain(data.emailDomain || '');
        setEmailReplyDomain(data.emailReplyDomain || '');
        setSmtpHost(data.smtpHost || 'smtp-relay.brevo.com');
        setSmtpPort(data.smtpPort || 587);
        setSmtpUser(data.smtpUser || '');
        setSmtpFrom(data.smtpFrom || '');
        setHasBrevoApiKey(Boolean(data.hasBrevoApiKey));
        setHasSmtpPass(Boolean(data.hasSmtpPass));
        setHasBrevoInboundSecret(Boolean(data.hasBrevoInboundSecret));
        setHasCloudflareApiToken(Boolean(data.hasCloudflareApiToken));
        setCloudflareZoneId(data.cloudflareZoneId || '');
        setDnsRecords(Array.isArray(data.dnsRecords) ? data.dnsRecords : []);
        setDnsVerified(Boolean(data.dnsVerified));
      })
      .catch((err) => {
        if (active) setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Load failed' });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleLogoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingLogo(true);
    setMsg(null);
    try {
      // Auto-extract brand colors from uploaded logo
      const extracted = await extractColorsFromLogoFile(file);
      setPrimaryColor(extracted.primaryColor);
      setAccentColor(extracted.accentColor);
      applyThemeVars({
        primaryColor: extracted.primaryColor,
        accentColor: extracted.accentColor,
      });

      const form = new FormData();
      form.append('file', file);
      const res = await fetch('/api/admin/whitelabel', { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Logo upload failed');

      setLogoUrl(data.logoUrl);

      // Persist extracted colors alongside logo
      await fetch('/api/admin/whitelabel', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          primaryColor: extracted.primaryColor,
          accentColor: extracted.accentColor,
        }),
      });

      await refreshBranding();
      setMsg({
        type: 'ok',
        text: `Logo uploaded & theme colors auto-extracted (${extracted.primaryColor}, ${extracted.accentColor}).`,
      });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Logo upload failed' });
    } finally {
      setUploadingLogo(false);
    }
  }

  async function handleSaveAll(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/whitelabel', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName,
          themeMode,
          primaryColor,
          accentColor,
          appDomain,
          emailDomain,
          emailReplyDomain: emailReplyDomain || (emailDomain ? `reply.${emailDomain}` : ''),
          smtpHost,
          smtpPort: Number(smtpPort) || 587,
          smtpUser,
          smtpFrom,
          brevoApiKey: brevoApiKey || undefined,
          smtpPass: smtpPass || undefined,
          brevoInboundSecret: brevoInboundSecret || undefined,
          cloudflareApiToken: cloudflareApiToken || undefined,
          cloudflareZoneId,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save settings');

      setBrevoApiKey('');
      setSmtpPass('');
      setBrevoInboundSecret('');
      setCloudflareApiToken('');
      applyThemeVars({ companyName, themeMode, primaryColor, accentColor, logoUrl });
      await refreshBranding();
      await loadSettings();
      setMsg({ type: 'ok', text: 'White-label branding, theme, and domain settings saved.' });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'Save failed' });
    } finally {
      setSaving(false);
    }
  }

  async function handleDnsAction(action: 'register' | 'verify' | 'cloudflare-sync') {
    setDnsLoading(action);
    setMsg(null);
    try {
      const res = await fetch('/api/admin/email-dns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          domain: emailDomain,
          replyDomain: emailReplyDomain || (emailDomain ? `reply.${emailDomain}` : ''),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'DNS operation failed');

      setDnsRecords(data.dnsRecords || []);
      setDnsVerified(Boolean(data.dnsVerified));
      setMsg({
        type: 'ok',
        text:
          action === 'cloudflare-sync'
            ? `Synced ${data.cloudflareSynced || 0} DNS records to Cloudflare & checked verification.`
            : data.dnsVerified
              ? 'Domain DNS verified and authenticated!'
              : 'DNS records fetched from Brevo. Add them to your DNS provider and click Verify.',
      });
    } catch (err) {
      setMsg({ type: 'err', text: err instanceof Error ? err.message : 'DNS error' });
    } finally {
      setDnsLoading(null);
    }
  }

  function copyValue(key: string, val: string) {
    navigator.clipboard.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  }

  if (loading) {
    return (
      <div className="espo-panel p-6 flex items-center gap-2 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading White-Label & Domain Settings...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {msg && (
        <div
          className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${
            msg.type === 'ok'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-400'
          }`}
        >
          {msg.type === 'ok' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          )}
          <span>{msg.text}</span>
        </div>
      )}

      <form onSubmit={handleSaveAll} className="espo-panel p-5 space-y-6">
        <div className="flex items-center justify-between border-b border-[var(--espo-border)] pb-3">
          <div className="flex items-center gap-2">
            <Palette className="h-5 w-5 text-[var(--espo-primary)]" />
            <div>
              <h2 className="text-base font-semibold">White-Label Branding & Logo Theme</h2>
              <p className="text-xs text-slate-500">
                Upload your company logo to auto-extract brand colors and apply Dark/Light theme.
              </p>
            </div>
          </div>
          <button
            type="submit"
            disabled={saving}
            style={{ backgroundColor: 'var(--espo-primary)' }}
            className="inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-60"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save Settings
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1">Company / CRM Name</label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full rounded-md border px-3 py-2 text-sm"
                placeholder="Acme Corp"
              />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1">Company Logo (PNG, JPG, WEBP, SVG)</label>
              <div className="flex items-center gap-3">
                <div className="h-12 w-28 rounded-md border border-[var(--espo-border)] flex items-center justify-center overflow-hidden bg-slate-900/40 p-1">
                  {logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={logoUrl} alt={companyName} className="max-h-full max-w-full object-contain" />
                  ) : (
                    <span className="text-xs text-slate-500">No logo</span>
                  )}
                </div>
                <label className="inline-flex items-center gap-1.5 rounded-md border border-[var(--espo-border)] px-3 py-2 text-xs font-medium cursor-pointer hover:bg-slate-800/40">
                  {uploadingLogo ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Upload className="h-3.5 w-3.5" />
                  )}
                  Upload & Extract Colors
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="hidden"
                    onChange={handleLogoUpload}
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1">CRM Theme Mode</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setThemeMode('dark');
                    applyThemeVars({ themeMode: 'dark' });
                  }}
                  className={`flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-medium ${
                    themeMode === 'dark'
                      ? 'border-[var(--espo-primary)] bg-blue-500/15 text-blue-400'
                      : 'border-[var(--espo-border)] text-slate-400'
                  }`}
                >
                  <Moon className="h-3.5 w-3.5" /> Dark Mode (Default)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setThemeMode('light');
                    applyThemeVars({ themeMode: 'light' });
                  }}
                  className={`flex items-center justify-center gap-2 rounded-md border px-3 py-2 text-xs font-medium ${
                    themeMode === 'light'
                      ? 'border-[var(--espo-primary)] bg-blue-500/15 text-blue-500'
                      : 'border-[var(--espo-border)] text-slate-400'
                  }`}
                >
                  <Sun className="h-3.5 w-3.5" /> Light Mode
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Primary Brand Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => {
                      setPrimaryColor(e.target.value);
                      applyThemeVars({ primaryColor: e.target.value });
                    }}
                    className="h-9 w-12 rounded border border-[var(--espo-border)] cursor-pointer bg-transparent"
                  />
                  <input
                    type="text"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="w-full rounded-md border px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Accent Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => {
                      setAccentColor(e.target.value);
                      applyThemeVars({ accentColor: e.target.value });
                    }}
                    className="h-9 w-12 rounded border border-[var(--espo-border)] cursor-pointer bg-transparent"
                  />
                  <input
                    type="text"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="w-full rounded-md border px-2.5 py-1.5 text-xs font-mono"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Domain & Email Configuration */}
        <div className="pt-4 border-t border-[var(--espo-border)] space-y-4">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-[var(--espo-primary)]" />
            <h3 className="text-sm font-semibold">Domain & Email Transport (Encrypted in DB)</h3>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">CRM App Domain</label>
              <input
                type="text"
                value={appDomain}
                onChange={(e) => setAppDomain(e.target.value)}
                placeholder="crm.yourcompany.com"
                className="w-full rounded-md border px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Outbound Email Domain</label>
              <input
                type="text"
                value={emailDomain}
                onChange={(e) => setEmailDomain(e.target.value)}
                placeholder="yourcompany.com"
                className="w-full rounded-md border px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Inbound Reply Subdomain</label>
              <input
                type="text"
                value={emailReplyDomain}
                onChange={(e) => setEmailReplyDomain(e.target.value)}
                placeholder={emailDomain ? `reply.${emailDomain}` : 'reply.yourcompany.com'}
                className="w-full rounded-md border px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">
                Brevo API Key {hasBrevoApiKey && <span className="text-emerald-400">(Saved)</span>}
              </label>
              <input
                type="password"
                value={brevoApiKey}
                onChange={(e) => setBrevoApiKey(e.target.value)}
                placeholder={hasBrevoApiKey ? '•••••••• (leave blank to keep)' : 'xkeysib-...'}
                className="w-full rounded-md border px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Inbound Webhook Secret {hasBrevoInboundSecret && <span className="text-emerald-400">(Saved)</span>}
              </label>
              <input
                type="password"
                value={brevoInboundSecret}
                onChange={(e) => setBrevoInboundSecret(e.target.value)}
                placeholder={hasBrevoInboundSecret ? '••••••••' : 'random-webhook-secret'}
                className="w-full rounded-md border px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                Cloudflare API Token (1-Click DNS){' '}
                {hasCloudflareApiToken && <span className="text-emerald-400">(Saved)</span>}
              </label>
              <input
                type="password"
                value={cloudflareApiToken}
                onChange={(e) => setCloudflareApiToken(e.target.value)}
                placeholder={hasCloudflareApiToken ? '••••••••' : 'Optional CF Bearer Token'}
                className="w-full rounded-md border px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Cloudflare Zone ID (Optional)</label>
              <input
                type="text"
                value={cloudflareZoneId}
                onChange={(e) => setCloudflareZoneId(e.target.value)}
                placeholder="Auto-detected from domain"
                className="w-full rounded-md border px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">SMTP Host (Fallback)</label>
              <input
                type="text"
                value={smtpHost}
                onChange={(e) => setSmtpHost(e.target.value)}
                className="w-full rounded-md border px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">SMTP Port</label>
              <input
                type="number"
                value={smtpPort}
                onChange={(e) => setSmtpPort(Number(e.target.value))}
                className="w-full rounded-md border px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">SMTP User / From</label>
              <input
                type="text"
                value={smtpUser}
                onChange={(e) => setSmtpUser(e.target.value)}
                placeholder="smtp-login"
                className="w-full rounded-md border px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">
                SMTP Password {hasSmtpPass && <span className="text-emerald-400">(Saved)</span>}
              </label>
              <input
                type="password"
                value={smtpPass}
                onChange={(e) => setSmtpPass(e.target.value)}
                placeholder={hasSmtpPass ? '••••••••' : 'SMTP password'}
                className="w-full rounded-md border px-3 py-2 text-xs"
              />
            </div>
          </div>
        </div>
      </form>

      {/* Dual-Mode Domain Email DNS Setup */}
      <div className="espo-panel p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--espo-border)] pb-3">
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-[var(--espo-primary)]" />
            <div>
              <h3 className="text-sm font-semibold flex items-center gap-2">
                1-Click Domain Email DNS Setup
                {dnsVerified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-medium text-emerald-400">
                    <CheckCircle2 className="h-3 w-3" /> Verified
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-500">
                Standard: Fetch SPF/DKIM/DMARC/MX from Brevo &amp; Verify. Pro: Auto-sync via Cloudflare API.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={dnsLoading !== null}
              onClick={() => handleDnsAction('register')}
              className="inline-flex items-center gap-1.5 rounded-md border border-[var(--espo-border)] px-3 py-1.5 text-xs font-medium hover:bg-slate-800/40 disabled:opacity-50"
            >
              {dnsLoading === 'register' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              1. Generate Brevo DNS
            </button>

            <button
              type="button"
              disabled={dnsLoading !== null || !hasCloudflareApiToken}
              onClick={() => handleDnsAction('cloudflare-sync')}
              title={
                hasCloudflareApiToken
                  ? 'Auto-push DNS records to Cloudflare'
                  : 'Save Cloudflare API Token above to enable 1-click sync'
              }
              className="inline-flex items-center gap-1.5 rounded-md bg-amber-600/90 hover:bg-amber-500 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-40"
            >
              {dnsLoading === 'cloudflare-sync' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Zap className="h-3.5 w-3.5" />
              )}
              1-Click Cloudflare Sync
            </button>

            <button
              type="button"
              disabled={dnsLoading !== null}
              onClick={() => handleDnsAction('verify')}
              style={{ backgroundColor: 'var(--espo-primary)' }}
              className="inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium text-white hover:opacity-90 disabled:opacity-50"
            >
              {dnsLoading === 'verify' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              Verify DNS
            </button>
          </div>
        </div>

        {dnsRecords.length === 0 ? (
          <p className="text-xs text-slate-500">
            Save your Email Domain &amp; Brevo API Key above, then click{' '}
            <strong>1. Generate Brevo DNS</strong>.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left espo-table">
              <thead>
                <tr>
                  <th className="py-2 px-3">Purpose</th>
                  <th className="py-2 px-3">Type</th>
                  <th className="py-2 px-3">Host</th>
                  <th className="py-2 px-3">Value</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {dnsRecords.map((rec, idx) => (
                  <tr key={`${rec.purpose}-${idx}`}>
                    <td className="py-2 px-3 font-medium text-xs">{rec.purpose}</td>
                    <td className="py-2 px-3 font-mono text-xs">{rec.type}</td>
                    <td className="py-2 px-3 font-mono text-xs max-w-[180px] truncate">{rec.host}</td>
                    <td className="py-2 px-3 font-mono text-xs max-w-[280px]">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate">{rec.value}</span>
                        <button
                          type="button"
                          onClick={() => copyValue(`${idx}`, rec.value)}
                          className="text-slate-400 hover:text-white shrink-0"
                          title="Copy value"
                        >
                          {copiedKey === `${idx}` ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                      </div>
                    </td>
                    <td className="py-2 px-3 text-xs">
                      {rec.verified ? (
                        <span className="text-emerald-400 font-medium">Verified</span>
                      ) : (
                        <span className="text-amber-400">Pending</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
