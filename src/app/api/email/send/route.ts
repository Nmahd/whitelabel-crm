import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { buildOutboundEmailContent } from '@/lib/email/signature';
import { getServerEmailConfig } from '@/lib/whitelabel/config';

const sendEmailSchema = z.object({
  recipients: z.array(z.string().trim().email()).min(1).max(50),
  subject: z.string().trim().min(1).max(255),
  body: z.string().trim().min(1).max(20000),
  campaignId: z.string().uuid().optional().nullable(),
  parentType: z.enum(['Account', 'Contact', 'Lead', 'Opportunity']).optional().nullable(),
  parentId: z.string().uuid().optional().nullable(),
});

async function resolveParentEntity(
  supabase: Awaited<ReturnType<typeof createClient>>,
  recipientEmail: string
): Promise<{ parent_type: 'Contact' | 'Lead'; parent_id: string } | null> {
  const { data: contact } = await supabase
    .from('contacts')
    .select('id')
    .ilike('email', recipientEmail)
    .limit(1)
    .maybeSingle();

  if (contact?.id) {
    return { parent_type: 'Contact', parent_id: contact.id };
  }

  const { data: lead } = await supabase
    .from('leads')
    .select('id')
    .ilike('email', recipientEmail)
    .limit(1)
    .maybeSingle();

  if (lead?.id) {
    return { parent_type: 'Lead', parent_id: lead.id };
  }

  return null;
}

async function sendViaBrevoApi(params: {
  apiKey: string;
  senderEmail: string;
  senderName: string;
  replyToEmail: string;
  to: string;
  subject: string;
  text: string;
  html: string;
  messageId: string;
}) {
  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': params.apiKey,
    },
    body: JSON.stringify({
      sender: {
        email: params.senderEmail,
        ...(params.senderName ? { name: params.senderName } : {}),
      },
      replyTo: { email: params.replyToEmail },
      to: [{ email: params.to }],
      subject: params.subject,
      textContent: params.text,
      htmlContent: params.html,
      headers: {
        'Message-ID': params.messageId,
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    let detail = errText;
    try {
      const parsed = JSON.parse(errText);
      detail = parsed.message || parsed.code || errText;
    } catch {
      // keep raw text
    }
    throw new Error(`Brevo API (${res.status}): ${detail}`);
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const json = await request.json();
    const parsed = sendEmailSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Validation failed', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const emailCfg = await getServerEmailConfig();
    const { recipients, subject, body, campaignId, parentType, parentId } = parsed.data;
    const host = emailCfg.smtpHost;
    const port = emailCfg.smtpPort;
    const smtpUser = emailCfg.smtpUser;
    const smtpPass = emailCfg.smtpPass;
    const brevoApiKey =
      emailCfg.brevoApiKey || (smtpPass.startsWith('xkeysib-') ? smtpPass : '');

    if (!brevoApiKey && (!host || !smtpUser || !smtpPass)) {
      return NextResponse.json(
        {
          error:
            'Email provider not configured. Configure Brevo API Key or SMTP in Administration Settings (or Environment Variables).',
        },
        { status: 400 }
      );
    }

    let profile: {
      full_name?: string | null;
      email?: string | null;
      title?: string | null;
      phone?: string | null;
      signature_enabled?: boolean | null;
    } | null = null;

    const { data: fullProfile, error: profErr } = await supabase
      .from('profiles')
      .select('full_name, email, title, phone, signature_enabled')
      .eq('id', user.id)
      .maybeSingle();

    if (profErr) {
      const { data: basicProfile } = await supabase
        .from('profiles')
        .select('full_name, email')
        .eq('id', user.id)
        .maybeSingle();
      profile = basicProfile;
    } else {
      profile = fullProfile;
    }

    const emailDomain = emailCfg.emailDomain;
    const replyDomain = emailCfg.emailReplyDomain;

    const userEmail = (profile?.email || user.email || '').trim().toLowerCase();
    const displayName = (profile?.full_name || user.user_metadata?.full_name || '')
      .toString()
      .replace(/["\r\n<>]/g, '')
      .trim();

    const isDomainMember = userEmail.endsWith(`@${emailDomain}`);
    const senderEmail = isDomainMember
      ? userEmail
      : (emailCfg.smtpFrom || smtpUser || userEmail || `noreply@${emailDomain}`).trim().toLowerCase();

    const localPart = (isDomainMember ? userEmail : senderEmail).split('@')[0] || 'crm';
    const replyToEmail = isDomainMember
      ? `${localPart}@${replyDomain}`
      : userEmail || senderEmail;

    const fromHeader = displayName ? `"${displayName}" <${senderEmail}>` : senderEmail;
    const includeSignature = profile?.signature_enabled !== false;
    const { text: finalText, html: finalHtml } = buildOutboundEmailContent(
      body,
      {
        fullName: displayName || senderEmail,
        email: senderEmail,
        title: profile?.title,
        phone: profile?.phone,
        companyName: emailCfg.companyName,
        companyDomain: emailCfg.emailDomain,
      },
      includeSignature
    );

    const transporter = !brevoApiKey
      ? nodemailer.createTransport({
          host,
          port,
          secure: port === 465,
          auth: { user: smtpUser, pass: smtpPass },
        })
      : null;

    const results: { to: string; ok: boolean; error?: string }[] = [];

    for (const to of recipients) {
      const normalizedTo = to.trim().toLowerCase();
      const messageId = `<${crypto.randomUUID()}@${emailDomain}>`;
      const parent =
        parentType && parentId
          ? { parent_type: parentType, parent_id: parentId }
          : await resolveParentEntity(supabase, normalizedTo);

      try {
        if (brevoApiKey) {
          await sendViaBrevoApi({
            apiKey: brevoApiKey,
            senderEmail,
            senderName: displayName,
            replyToEmail,
            to: normalizedTo,
            subject,
            text: finalText,
            html: finalHtml,
            messageId,
          });
        } else if (transporter) {
          await transporter.sendMail({
            from: fromHeader,
            replyTo: replyToEmail,
            to: normalizedTo,
            subject,
            text: finalText,
            html: finalHtml,
            headers: {
              'Message-ID': messageId,
            },
          });
        }

        await supabase.from('emails').insert({
          subject,
          from_email: senderEmail,
          to_email: normalizedTo,
          reply_to_email: replyToEmail,
          message_id: messageId,
          body,
          status: 'Sent',
          direction: 'Outbound',
          parent_type: parent?.parent_type ?? null,
          parent_id: parent?.parent_id ?? null,
          campaign_id: campaignId ?? null,
          created_by: user.id,
        });

        results.push({ to: normalizedTo, ok: true });
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : 'Email send failed';
        await supabase.from('emails').insert({
          subject,
          from_email: senderEmail,
          to_email: normalizedTo,
          reply_to_email: replyToEmail,
          message_id: messageId,
          body,
          status: 'Failed',
          direction: 'Outbound',
          parent_type: parent?.parent_type ?? null,
          parent_id: parent?.parent_id ?? null,
          campaign_id: campaignId ?? null,
          error_message: errMsg,
          created_by: user.id,
        });
        results.push({ to: normalizedTo, ok: false, error: errMsg });
      }
    }

    const failed = results.filter((r) => !r.ok);
    if (failed.length === results.length) {
      return NextResponse.json(
        { error: failed[0]?.error || 'All emails failed to send.', results },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, results });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Server error' },
      { status: 500 }
    );
  }
}
