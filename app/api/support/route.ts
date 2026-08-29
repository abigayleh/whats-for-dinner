import { NextRequest, NextResponse } from 'next/server';

import { captureError } from '../../lib/captureError';
import { escapeHtml } from '../../lib/escapeHtml';
import { createResendClient } from '../../lib/resendClient';

const resend = createResendClient();

const MAX_EMAIL_LENGTH = 254;
const MAX_MESSAGE_LENGTH = 5000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Best-effort flood control. The map lives in one serverless instance and dies
// with it, so this thins bursts rather than enforcing a real quota.
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const MAX_TRACKED_IPS = 1000;
const sendsByIp = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  if (sendsByIp.size > MAX_TRACKED_IPS) sendsByIp.clear();

  const recent = (sendsByIp.get(ip) || []).filter((sentAt) => now - sentAt < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW) {
    sendsByIp.set(ip, recent);
    return true;
  }

  sendsByIp.set(ip, [...recent, now]);
  return false;
}

export async function POST(request: NextRequest) {
  try {
    const { email, message, company } = await request.json();

    // Honeypot hit. Report success so a bot learns nothing from the response.
    if (typeof company === 'string' && company.trim()) {
      return NextResponse.json({ success: true });
    }

    const senderEmail = String(email || '').trim();
    const body = String(message || '').trim();

    if (!EMAIL_PATTERN.test(senderEmail) || senderEmail.length > MAX_EMAIL_LENGTH) {
      return NextResponse.json({ error: 'Enter a valid email address.' }, { status: 400 });
    }
    if (!body) {
      return NextResponse.json({ error: 'Enter a message.' }, { status: 400 });
    }
    if (body.length > MAX_MESSAGE_LENGTH) {
      return NextResponse.json(
        { error: `Keep your message under ${MAX_MESSAGE_LENGTH} characters.` },
        { status: 400 }
      );
    }

    const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
    if (isRateLimited(ip)) {
      return NextResponse.json(
        { error: 'Too many messages just now. Please try again later.' },
        { status: 429 }
      );
    }

    // The recipient is only ever this env var — taking it from the body is what
    // would turn a public route into an open relay.
    const supportEmail = process.env.SUPPORT_EMAIL;
    if (!supportEmail) {
      captureError(new Error('SUPPORT_EMAIL is not set'), { route: 'POST /api/support' });
      return NextResponse.json({ error: 'Support is unavailable right now.' }, { status: 500 });
    }

    const result = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev',
      to: supportEmail,
      // Replying from the inbox reaches the person who wrote in.
      replyTo: senderEmail,
      subject: "What's for Dinner support request",
      html: `
        <p><strong>From:</strong> ${escapeHtml(senderEmail)}</p>
        <p>${escapeHtml(body).replace(/\n/g, '<br>')}</p>
      `,
    });

    if (result.error) {
      console.error('Resend rejected the support email:', result.error);
      captureError(result.error, { route: 'POST /api/support', stage: 'resend' });
      return NextResponse.json({ error: 'Could not send your message. Please try again.' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Support request error:', error);
    captureError(error, { route: 'POST /api/support' });
    return NextResponse.json({ error: 'Could not send your message. Please try again.' }, { status: 500 });
  }
}
