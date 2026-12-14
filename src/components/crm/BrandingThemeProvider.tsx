'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';

export interface BrandingState {
  companyName: string;
  logoUrl: string | null;
  themeMode: 'dark' | 'light';
  primaryColor: string;
  accentColor: string;
  appDomain: string | null;
  emailDomain: string | null;
  emailReplyDomain: string | null;
  setupCompleted: boolean;
}

const DEFAULT_STATE: BrandingState = {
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

interface BrandingContextValue {
  branding: BrandingState;
  refreshBranding: () => Promise<void>;
  applyThemeVars: (next: Partial<BrandingState>) => void;
}

const BrandingContext = createContext<BrandingContextValue>({
  branding: DEFAULT_STATE,
  refreshBranding: async () => {},
  applyThemeVars: () => {},
});

function darkenHex(hex: string, amount = 0.15): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.round(parseInt(clean.slice(0, 2), 16) * (1 - amount)));
  const g = Math.max(0, Math.round(parseInt(clean.slice(2, 4), 16) * (1 - amount)));
  const b = Math.max(0, Math.round(parseInt(clean.slice(4, 6), 16) * (1 - amount)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b
    .toString(16)
    .padStart(2, '0')}`;
}

function applyDomTheme(state: BrandingState) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = state.themeMode;
  root.style.setProperty('--espo-primary', state.primaryColor);
  root.style.setProperty('--espo-primary-hover', darkenHex(state.primaryColor, 0.16));
  root.style.setProperty('--espo-accent', state.accentColor);
  root.style.setProperty('--espo-link', state.primaryColor);
}

export function BrandingThemeProvider({
  initialBranding,
  children,
}: {
  initialBranding?: BrandingState;
  children: React.ReactNode;
}) {
  const [branding, setBranding] = useState<BrandingState>(initialBranding || DEFAULT_STATE);

  useEffect(() => {
    applyDomTheme(branding);
  }, [branding]);

  const refreshBranding = useCallback(async () => {
    try {
      const res = await fetch('/api/branding', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as BrandingState;
      setBranding(data);
    } catch {
      // Ignore network errors
    }
  }, []);

  useEffect(() => {
    if (initialBranding) return;
    let active = true;
    fetch('/api/branding', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: BrandingState | null) => {
        if (active && data) setBranding(data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [initialBranding]);

  const applyThemeVars = useCallback((next: Partial<BrandingState>) => {
    setBranding((prev) => ({ ...prev, ...next }));
  }, []);

  return (
    <BrandingContext.Provider value={{ branding, refreshBranding, applyThemeVars }}>
      {children}
    </BrandingContext.Provider>
  );
}

export function useBranding() {
  return useContext(BrandingContext);
}
