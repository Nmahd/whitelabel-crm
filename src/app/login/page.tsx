'use client';

import { useState, FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Loader2, Lock, Mail, AlertCircle, CheckCircle2 } from 'lucide-react';
import { useBranding } from '@/components/crm/BrandingThemeProvider';

export default function LoginPage() {
  const { branding } = useBranding();
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setStatus('loading');
    setMessage('');

    try {
      if (mode === 'login') {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Authentication failed.');
        setStatus('success');
        setMessage('Signed in successfully. Redirecting...');
        router.push('/');
        router.refresh();
      } else {
        const supabase = createClient();
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
        });
        if (error) throw error;
        setStatus('success');
        setMessage('Password reset link sent! Check your email inbox.');
      }
    } catch (err) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : 'Authentication failed.');
    }
  }

  return (
    <div className="min-h-screen bg-[#f2f2f2] flex items-center justify-center p-4">
      <div className="w-full max-w-[400px] bg-white border border-[#dcdcdc] rounded-[4px] shadow-sm overflow-hidden">
        <div className="bg-white px-6 py-5 border-b border-[#e6e9ed] flex flex-col items-center text-center">
          {branding.logoUrl ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={branding.logoUrl}
              alt={`${branding.companyName} CRM`}
              className="h-12 w-auto object-contain"
            />
          ) : (
            <div className="flex items-center gap-2.5">
              <span
                style={{ backgroundColor: 'var(--espo-primary)' }}
                className="h-9 w-9 rounded-lg text-white text-sm font-bold flex items-center justify-center"
              >
                {branding.companyName.slice(0, 2).toUpperCase()}
              </span>
              <span className="text-lg font-bold tracking-tight">{branding.companyName} CRM</span>
            </div>
          )}
          <p className="text-[11px] text-[#6c7a89] mt-2">
            Private Team Workspace (Invite-Only)
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="flex border-b border-slate-200 text-sm font-medium">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setStatus('idle');
                setMessage('');
              }}
              className={`flex-1 pb-2.5 border-b-2 transition-colors ${
                mode === 'login'
                  ? 'border-[#337ab7] text-[#337ab7]'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('forgot');
                setStatus('idle');
                setMessage('');
              }}
              className={`flex-1 pb-2.5 border-b-2 transition-colors ${
                mode === 'forgot'
                  ? 'border-[#337ab7] text-[#337ab7]'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              Reset Password
            </button>
          </div>

          {status === 'error' && (
            <div className="flex items-start gap-2 rounded border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{message}</span>
            </div>
          )}

          {status === 'success' && (
            <div className="flex items-start gap-2 rounded border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{message}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Email Address
            </label>
            <div className="relative">
              <Mail className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@yourcompany.com"
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#337ab7]/30 focus:border-[#337ab7]"
              />
            </div>
          </div>

          {mode === 'login' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-medium text-slate-700">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setStatus('idle');
                    setMessage('');
                  }}
                  className="text-xs text-[#337ab7] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-[#337ab7]/30 focus:border-[#337ab7]"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={status === 'loading'}
            style={{ backgroundColor: 'var(--espo-primary)' }}
            className="w-full hover:opacity-90 disabled:opacity-60 text-white text-[13px] font-medium py-2 rounded-[3px] transition-colors flex items-center justify-center gap-2"
          >
            {status === 'loading' && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'login' ? `Log In to ${branding.companyName} CRM` : 'Send Password Reset Link'}
          </button>

          <p className="text-[11px] text-center text-slate-400 pt-1">
            Access is restricted to authorized {branding.companyName} team members.
          </p>
        </form>
      </div>
    </div>
  );
}
