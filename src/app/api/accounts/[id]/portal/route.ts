import crypto from 'crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

const actionSchema = z.object({
  action: z.enum(['enable', 'disable', 'regenerate']),
});

/**
 * Authenticated CRM endpoint to manage a client Account's private portal magic link:
 * POST /api/accounts/<account_id>/portal
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const parsed = actionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid portal action.' }, { status: 400 });
    }

    const { data: existing, error: fetchErr } = await supabase
      .from('accounts')
      .select('id, portal_token, portal_enabled')
      .eq('id', id)
      .maybeSingle();

    if (fetchErr) {
      return NextResponse.json({ error: fetchErr.message }, { status: 500 });
    }
    if (!existing) {
      return NextResponse.json({ error: 'Account not found.' }, { status: 404 });
    }

    const { action } = parsed.data;
    let nextEnabled = Boolean(existing.portal_enabled);
    let nextToken: string | null = existing.portal_token || null;

    if (action === 'enable') {
      nextEnabled = true;
      if (!nextToken) {
        nextToken = crypto.randomBytes(32).toString('hex');
      }
    } else if (action === 'disable') {
      nextEnabled = false;
    } else if (action === 'regenerate') {
      nextEnabled = true;
      nextToken = crypto.randomBytes(32).toString('hex');
    }

    const { data: updated, error: updErr } = await supabase
      .from('accounts')
      .update({
        portal_enabled: nextEnabled,
        portal_token: nextToken,
      })
      .eq('id', id)
      .select('id, portal_enabled, portal_token')
      .single();

    if (updErr) {
      return NextResponse.json({ error: updErr.message }, { status: 500 });
    }

    return NextResponse.json({
      portal_enabled: updated.portal_enabled,
      portal_token: updated.portal_token,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}
