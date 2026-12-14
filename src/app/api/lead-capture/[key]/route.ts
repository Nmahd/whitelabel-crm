import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createUniversalAdminClient } from '@/lib/supabase/server';
import { checkRateLimit, getClientIp } from '@/lib/security/master-key';

const captureSchema = z.object({
  firstName: z.string().trim().max(120).optional().default(''),
  lastName: z.string().trim().min(1, 'lastName is required').max(120),
  email: z.string().trim().email().optional().or(z.literal('')),
  phone: z.string().trim().max(50).optional(),
  company: z.string().trim().max(150).optional(),
  website: z.string().trim().max(255).optional(),
  description: z.string().trim().max(2000).optional(),
  opportunityAmount: z.coerce.number().min(0).optional(),
});

/**
 * EspoCRM-compatible Web-to-Lead endpoint:
 * POST /api/lead-capture/<api_key>
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ key: string }> }
) {
  try {
    const { key } = await params;
    const ip = getClientIp(request);
    const rl = checkRateLimit(`lead-capture:${ip}`, 30, 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Rate limit exceeded. Retry in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }
    if (!key || key.length < 8) {
      return NextResponse.json({ error: 'Invalid API key' }, { status: 401 });
    }

    const admin = await createUniversalAdminClient();
    const { data: keyRecord, error: keyError } = await admin
      .from('lead_capture_keys')
      .select('id, default_source, is_active')
      .eq('api_key', key)
      .maybeSingle();

    if (keyError || !keyRecord || !keyRecord.is_active) {
      return NextResponse.json({ error: 'Unauthorized or inactive capture key' }, { status: 401 });
    }

    const body = await request.json();
    const parsed = captureSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const payload = parsed.data;
    const { data: lead, error: insertError } = await admin
      .from('leads')
      .insert({
        first_name: payload.firstName,
        last_name: payload.lastName,
        email: payload.email || null,
        phone: payload.phone || null,
        company: payload.company || null,
        website: payload.website || null,
        description: payload.description || null,
        opportunity_amount: payload.opportunityAmount ?? 0,
        status: 'New',
        source: keyRecord.default_source || 'Web',
      })
      .select('id, status, created_at')
      .single();

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, lead }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}
