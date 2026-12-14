import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import { getPublicBranding } from '@/lib/whitelabel/config';
import { BrandingThemeProvider } from '@/components/crm/BrandingThemeProvider';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export async function generateMetadata(): Promise<Metadata> {
  const branding = await getPublicBranding();
  return {
    title: `${branding.companyName} CRM`,
    description: `${branding.companyName} — Open-Source Next.js & Supabase Alternative to EspoCRM`,
    robots: {
      index: false,
      follow: false,
      nocache: true,
      googleBot: {
        index: false,
        follow: false,
        noimageindex: true,
      },
    },
    icons: {
      icon: branding.logoUrl || '/icon.svg',
      shortcut: branding.logoUrl || '/icon.svg',
      apple: branding.logoUrl || '/icon.svg',
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const branding = await getPublicBranding();

  return (
    <html
      lang="en"
      data-theme={branding.themeMode}
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      style={
        {
          '--espo-primary': branding.primaryColor,
          '--espo-accent': branding.accentColor,
          '--espo-link': branding.primaryColor,
        } as React.CSSProperties
      }
    >
      <body className="min-h-full bg-[var(--background)] text-[var(--foreground)]">
        <BrandingThemeProvider initialBranding={branding}>{children}</BrandingThemeProvider>
      </body>
    </html>
  );
}
