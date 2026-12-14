import { NextResponse } from 'next/server';
import { getPublicBranding } from '@/lib/whitelabel/config';

export const dynamic = 'force-dynamic';

export async function GET() {
  const branding = await getPublicBranding();
  return NextResponse.json(branding, {
    headers: {
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}
