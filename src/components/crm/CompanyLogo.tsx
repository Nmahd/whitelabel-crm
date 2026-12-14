'use client';

import { useState } from 'react';
import { Building2 } from 'lucide-react';
import { getCompanyLogoUrl } from '@/lib/company-logo';

interface CompanyLogoProps {
  name?: string | null;
  website?: string | null;
  previewUrl?: string | null;
  sizeClass?: string;
}

/**
 * Renders a company logo from an external URL or website domain favicon
 * with an automatic initials/icon fallback. Never uploads or stores binaries.
 */
export default function CompanyLogo({
  name,
  website,
  previewUrl,
  sizeClass = 'h-8 w-8',
}: CompanyLogoProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const src = previewUrl || getCompanyLogoUrl(website);
  const showImage = Boolean(src && failedUrl !== src);
  const initial = (name || '').trim().charAt(0).toUpperCase();

  if (showImage && src) {
    return (
      <div
        className={`${sizeClass} rounded-md border border-slate-200 bg-white flex items-center justify-center overflow-hidden shrink-0`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={name ? `${name} logo` : 'Company logo'}
          className="h-full w-full object-contain p-1"
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(src)}
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-md border border-slate-200 bg-slate-100 text-slate-600 flex items-center justify-center font-semibold text-xs shrink-0`}
    >
      {initial || <Building2 className="h-4 w-4 text-slate-400" />}
    </div>
  );
}
