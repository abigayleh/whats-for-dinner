import { createResendClient } from '../../../lib/resendClient';
import { NextRequest, NextResponse } from 'next/server';

import { escapeHtml } from '../../../lib/escapeHtml';
import { adminDb } from '../../../lib/firebaseAdmin';
import { loadFamilyAccess } from '../../../lib/familyAccess';
import { forbidden, requireUser, unauthorized } from '../../../lib/requireUser';
import { isDemoEmail } from '../../../lib/demo';
import { captureError } from '../../../lib/captureError';

const resend = createResendClient();

export async function POST(request: NextRequest) {
  try {
    const caller = await requireUser(request);
    if (!caller) return unauthorized();
    // Demo account: swallow real-world side effects so a visitor can't send mail.
    if (isDemoEmail(caller.email)) return NextResponse.json({ ok: true, skipped: 'demo' }, { status: 200 });

    const { inviterName, invitationToken } = await request.json();
    const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';

    if (!inviterName || !invitationToken) {
      return NextResponse.json(
        { error: 'Missing required fields: inviterName, invitationToken' },
        { status: 400 }
      );
    }

    // The recipient comes from the invitation the caller just wrote, never from
    // the body. Taking it from the request is what made this an open relay: any
    // signed-in account could address mail from this domain to anyone.
    const matches = await adminDb
      .collection('invitations')
      .where('invitationToken', '==', String(invitationToken))
      .limit(1)
      .get();

    const invitation = matches.docs[0]?.data();
    if (!invitation) return forbidden();

    // Only a confirmed member of the inviting family may trigger its mail.
    const family = await loadFamilyAccess(caller);
    if (!family.familyId || family.familyId !== String(invitation.familyId || '')) return forbidden();

    const email = String(invitation.email || '').trim();
    if (!email) return forbidden();

    // Two separate jobs: encodeURIComponent keeps the token a token, escapeHtml
    // keeps the finished link from breaking out of the href attribute around it.
    const acceptLink = `https://whats-for-dinnner.netlify.app/acceptInvitation?inviteToken=${encodeURIComponent(
      String(invitationToken)
    )}`;
    const safeAcceptLink = escapeHtml(acceptLink);
    const safeInviterName = escapeHtml(inviterName);
    const safeEmail = escapeHtml(email);

    const result = await resend.emails.send({
      from: FROM_EMAIL,
      to: email,
      subject: `You're invited to join ${inviterName}'s family on What's for Dinner!`,
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <style>
              body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
                line-height: 1.6;
                color: #3A423D;
                background-color: #FBEEE0;
                margin: 0;
                padding: 24px 0;
              }
              .container {
                max-width: 600px;
                margin: 0 auto;
                background-color: #FBEEE0;
                border-radius: 16px;
                overflow: hidden;
                box-shadow: 0 6px 20px rgba(18, 87, 74, 0.12);
              }
              .header {
                background: linear-gradient(120deg, #12574A 0%, #2E8B40 100%);
                padding: 32px 34px;
              }
              .header h1 {
                margin: 0;
                font-size: 24px;
                font-weight: 700;
                color: #FFFFFF;
                letter-spacing: -0.3px;
              }
              .header-subtitle {
                font-size: 13px;
                color: #B7DEC4;
                margin-top: 4px;
              }
              .content {
                padding: 34px 30px;
              }
              .card {
                background-color: #FFFFFF;
                border-radius: 16px;
                padding: 30px 28px;
                box-shadow: 0 2px 10px rgba(18, 87, 74, 0.06);
              }
              .card-title {
                margin: 0 0 8px;
                font-size: 30px;
                font-weight: 800;
                color: #12574A;
                letter-spacing: -0.5px;
              }
              .intro-text {
                font-size: 15px;
                line-height: 1.7;
                color: #55605A;
                margin: 0 0 26px;
              }
              .highlight {
                color: #2E8B40;
                font-weight: 600;
              }
              .cta-wrapper {
                text-align: center;
                margin: 0 0 26px;
              }
              .cta-button {
                display: inline-block;
                background: #15604A;
                color: #FFFFFF;
                padding: 14px 40px;
                text-decoration: none;
                border-radius: 40px;
                font-weight: 600;
                font-size: 15px;
              }
              .link-section {
                background-color: #F7F1E8;
                border-radius: 12px;
                padding: 14px 16px;
                margin: 0 0 28px;
                word-break: break-all;
              }
              .link-section p {
                margin: 0 0 4px;
                font-size: 12px;
                color: #A0937F;
              }
              .link-section a {
                font-size: 13px;
                color: #2E8B40;
                text-decoration: none;
              }
              .benefits-title {
                font-size: 12px;
                font-weight: 700;
                text-transform: uppercase;
                letter-spacing: 1px;
                color: #12574A;
                margin: 0 0 14px;
              }
              ul {
                list-style: none;
                padding: 0;
                margin: 0 0 6px;
              }
              li {
                padding: 5px 0 5px 26px;
                position: relative;
                font-size: 15px;
                color: #3A423D;
              }
              li:before {
                content: "✓";
                position: absolute;
                left: 0;
                color: #2E8B40;
                font-weight: bold;
              }
              .signature {
                text-align: center;
                font-size: 13px;
                color: #A0937F;
                margin: 24px 0 0;
              }
              .footer {
                padding: 0 30px 26px;
                text-align: center;
                font-size: 12px;
                color: #A0937F;
              }
              .footer p {
                margin: 0;
              }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <h1>What's for dinner? 🍽️</h1>
                <div class="header-subtitle">The family meal planner</div>
              </div>
              <div class="content">
                <div class="card">
                  <h1 class="card-title">You're invited!</h1>
                  <p class="intro-text">
                    <span class="highlight">${safeInviterName}</span> has invited you to join their family on <span class="highlight">What's for dinner?</span> Share saved recipes, plan meals together, and build grocery lists as a family.
                  </p>

                  <div class="cta-wrapper">
                    <a href="${safeAcceptLink}" class="cta-button" style="display:inline-block; background:#15604A; color:#FFFFFF; padding:14px 40px; text-decoration:none; border-radius:40px; font-weight:600; font-size:15px;">Accept invitation</a>
                  </div>

                  <div class="link-section">
                    <p>Or paste this link into your browser</p>
                    <a href="${safeAcceptLink}">${safeAcceptLink}</a>
                  </div>

                  <div class="benefits-title">What you'll get</div>
                  <ul>
                    <li>Share favorite recipes with your family</li>
                    <li>Collaborate on weekly meal planning</li>
                    <li>Build grocery lists together</li>
                    <li>Make more meaningful family dinners</li>
                  </ul>
                </div>

                <p class="signature">— The What's for dinner? Team</p>
              </div>
              <div class="footer">
                <p>This invitation was sent to ${safeEmail}. If you weren't expecting it, you can safely ignore it.</p>
              </div>
            </div>
          </body>
        </html>
      `,
    });

    if (result.error) {
      console.error('Resend rejected the invitation email:', result.error);
      captureError(result.error, { route: 'POST /api/emails/sendFamilyInvitation', stage: 'resend' });
      return NextResponse.json({ error: 'Failed to send email' }, { status: 500 });
    }

    return NextResponse.json({ success: true, id: result.data?.id });
  } catch (error) {
    console.error('Family invitation email error:', error);
    captureError(error, { route: 'POST /api/emails/sendFamilyInvitation' });
    return NextResponse.json(
      { error: 'Failed to send invitation email' },
      { status: 500 }
    );
  }
}