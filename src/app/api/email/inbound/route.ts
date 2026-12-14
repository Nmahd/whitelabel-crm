import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { createUniversalAdminClient } from '@/lib/supabase/server';
import { getServerEmailConfig } from '@/lib/whitelabel/config';
import { extractCleanReplyText } from '@/lib/email/clean-reply';

interface BrevoAddress {
  Address?: string;
  Name?: string;
}

interface BrevoInboundItem {
  From?: BrevoAddress | string;
  To?: (BrevoAddress | string)[];
  ReplyTo?: BrevoAddress | string;
  Subject?: string;
  RawTextBody?: string;
  ExtractedMarkdownMessage?: string;
  RawHtmlBody?: string;
  MessageId?: string;
  InReplyTo?: string;
  Headers?: Record<string, string | string[]>;
}

function timingSafeMatch(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function extractEmail(val?: BrevoAddress | string | null): string {
  if (!val) return '';
  if (typeof val === 'string') {
    const match = val.match(/<([^>]+)>/);
    return (match ? match[1] : val).trim().toLowerCase();
  }
  return (val.Address || '').trim().toLowerCase();
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

export async function POST(request: Request) {
  try {
    const emailCfg = await getServerEmailConfig();
    const expectedSecret = emailCfg.brevoInboundSecret;
    if (!expectedSecret) {
      return NextResponse.json(
        { error: 'Inbound webhook secret not configured.' },
        { status: 503 }
      );
    }

    const url = new URL(request.url);
    const querySecret = url.searchParams.get('secret') || '';
    const headerSecret =
      request.headers.get('x-brevo-secret') ||
      request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ||
      '';

    const providedSecret = headerSecret || querySecret;
    if (!providedSecret || !timingSafeMatch(providedSecret, expectedSecret)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const payload = await request.json();
    const items: BrevoInboundItem[] = Array.isArray(payload?.items)
      ? payload.items
      : Array.isArray(payload)
        ? payload
        : [payload];

    const admin = await createUniversalAdminClient();
    const emailDomain = emailCfg.emailDomain;
    const replyDomain = emailCfg.emailReplyDomain;

    let saved = 0;
    let ignored = 0;

    for (const item of items) {
      const senderEmail = extractEmail(item.From);
      if (!senderEmail || !senderEmail.includes('@')) {
        ignored += 1;
        continue;
      }

      const recipientEmails = (item.To || [])
        .map((t) => extractEmail(t))
        .filter(Boolean);

      const inReplyToRaw =
        item.InReplyTo ||
        (typeof item.Headers?.['In-Reply-To'] === 'string'
          ? item.Headers['In-Reply-To']
          : '') ||
        '';
      const inReplyTo = inReplyToRaw.trim();
      const messageId = (item.MessageId || '').trim() || null;

      // 1. Check if sender is a known CRM Contact or Lead
      const [{ data: contact }, { data: lead }] = await Promise.all([
        admin.from('contacts').select('id, assigned_user_id, created_by').ilike('email', senderEmail).limit(1).maybeSingle(),
        admin.from('leads').select('id, assigned_user_id, created_by').ilike('email', senderEmail).limit(1).maybeSingle(),
      ]);

      // 2. Check if this is a reply to an Outbound email sent from CRM
      let priorOutbound: { id: string; created_by: string | null; from_email: string } | null = null;
      if (inReplyTo) {
        const { data } = await admin
          .from('emails')
          .select('id, created_by, from_email')
          .eq('message_id', inReplyTo)
          .limit(1)
          .maybeSingle();
        priorOutbound = data;
      }
      if (!priorOutbound) {
        const { data } = await admin
          .from('emails')
          .select('id, created_by, from_email')
          .ilike('to_email', senderEmail)
          .eq('direction', 'Outbound')
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        priorOutbound = data;
      }

      // Strict Client-Only Filter: ignore unrelated / spam emails
      const isKnownClient = Boolean(contact || lead || priorOutbound);
      if (!isKnownClient) {
        ignored += 1;
        continue;
      }

      // 3. Resolve owning team member (profile)
      let ownerId: string | null = null;
      let ownerEmail = recipientEmails[0] || '';

      for (const rcpt of recipientEmails) {
        const [localPart, domain] = rcpt.split('@');
        if (!localPart || !domain) continue;
        if (domain === replyDomain || domain === emailDomain) {
          // Support both user@reply.grawick.com and user+tag@reply.grawick.com
          const cleanLocal = localPart.split('+')[0];
          const candidateEmail = `${cleanLocal}@${emailDomain}`;
          const { data: prof } = await admin
            .from('profiles')
            .select('id, email')
            .ilike('email', candidateEmail)
            .limit(1)
            .maybeSingle();
          if (prof?.id) {
            ownerId = prof.id;
            ownerEmail = prof.email;
            break;
          }
        }
      }

      if (!ownerId) {
        ownerId =
          priorOutbound?.created_by ||
          contact?.assigned_user_id ||
          contact?.created_by ||
          lead?.assigned_user_id ||
          lead?.created_by ||
          null;
      }

      const rawBody =
        item.ExtractedMarkdownMessage?.trim() ||
        item.RawTextBody?.trim() ||
        (item.RawHtmlBody ? stripHtml(item.RawHtmlBody) : '') ||
        '';
      const bodyText = rawBody ? extractCleanReplyText(rawBody) : '(Empty message body)';

      const subject = (item.Subject || '(No Subject)').slice(0, 255);
      const parentType = contact ? 'Contact' : lead ? 'Lead' : null;
      const parentId = contact?.id || lead?.id || null;

      // Avoid duplicate inserts if Brevo retries the same MessageId
      if (messageId) {
        const { data: existing } = await admin
          .from('emails')
          .select('id')
          .eq('message_id', messageId)
          .limit(1)
          .maybeSingle();
        if (existing?.id) {
          ignored += 1;
          continue;
        }
      }

      const { error: insertError } = await admin.from('emails').insert({
        subject,
        from_email: senderEmail,
        to_email: ownerEmail || `crm@${emailDomain}`,
        message_id: messageId,
        in_reply_to: inReplyTo || null,
        body: bodyText.slice(0, 20000),
        status: 'Received',
        direction: 'Inbound',
        parent_type: parentType,
        parent_id: parentId,
        created_by: ownerId,
      });

      if (insertError) {
        throw new Error(`DB insert failed: ${insertError.message}`);
      }

      if (ownerId) {
        await admin.from('notifications').insert({
          user_id: ownerId,
          title: 'New Client Email Reply',
          message: `${senderEmail}: "${subject}"`,
          link: '/emails',
        });
      }

      saved += 1;
    }

    return NextResponse.json({ success: true, saved, ignored });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Inbound processing failed' },
      { status: 500 }
    );
  }
}
