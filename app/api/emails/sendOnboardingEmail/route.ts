import { createResendClient } from '../../../lib/resendClient';
import { NextRequest, NextResponse } from 'next/server';

import { escapeHtml } from '../../../lib/escapeHtml';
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

    const { email, name } = await request.json();
    const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';

    if (!email) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 });
    }

    // Signed in is not the same as entitled to mail. A welcome note only ever
    // goes to the account that just signed up, or this is a relay with a login.
    if (String(email).trim().toLowerCase() !== String(caller.email || '').trim().toLowerCase()) {
      return forbidden();
    }

    const safeName = escapeHtml(name || 'there');

    const appLink = 'https://whats-for-dinnner.netlify.app';

    const result = await resend.emails.send({
      from: FROM_EMAIL,
      to: email,
      subject: "Welcome to What's for Dinner!",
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
                margin: 0 0 18px;
              }
              .highlight {
                color: #2E8B40;
                font-weight: 600;
              }
              .section-title {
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
                margin: 0 0 26px;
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
              .cta-wrapper {
                text-align: center;
                margin: 0 0 22px;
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
              .closing-italic {
                text-align: center;
                font-style: italic;
                font-size: 14px;
                color: #7C8A80;
                margin: 0;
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
                  <h1 class="card-title">Welcome aboard!</h1>
                  <p class="intro-text">
                    Hi <span class="highlight">${safeName}</span>, thanks for joining <span class="highlight">What's for dinner?</span> We're thrilled to have you at the table.
                  </p>
                  <p class="intro-text">
                    This app was built from a genuine love of cooking, sharing meals, and time spent around the table with family and friends. Meaningful connections start with great food shared together.
                  </p>

                  <div class="section-title">What you can do</div>
                  <ul>
                    <li>Plan delicious meals together</li>
                    <li>Discover and organize favorite recipes</li>
                    <li>Share recipes with the people you love</li>
                    <li>Create more meaningful family dinners</li>
                  </ul>

                  <div class="cta-wrapper">
                    <a href="${appLink}" class="cta-button" style="display:inline-block; background:#15604A; color:#FFFFFF; padding:14px 40px; text-decoration:none; border-radius:40px; font-weight:600; font-size:15px;">Start exploring recipes</a>
                  </div>

                  <p class="closing-italic">Enjoy cooking, eating, and sharing meals together ❤️</p>
                </div>

                <p class="signature">— The What's for dinner? Team</p>
              </div>
              <div class="footer">
                <p>This is an automated message. Please don't reply to this email.</p>
              </div>
            </div>
          </body>
        </html>
      `,
    });

    if (result.error) {
      console.error('Resend rejected the onboarding email:', result.error);
      captureError(result.error, { route: 'POST /api/emails/sendOnboardingEmail', stage: 'resend' });
      return NextResponse.json({ error: 'Failed to send email' }, { status: 500 });
    }

    // Best-effort heads-up to the admin that a new user signed up. Never blocks
    // or fails the signup — a rejected notification just gets logged.
    void notifyAdminOfNewUser(FROM_EMAIL, email, name);

    return NextResponse.json({ success: true, id: result.data?.id });
  } catch (error) {
    console.error('Email sending error:', error);
    captureError(error, { route: 'POST /api/emails/sendOnboardingEmail' });
    return NextResponse.json(
      { error: 'Failed to send email' },
      { status: 500 }
    );
  }
}

async function notifyAdminOfNewUser(fromEmail: string, userEmail: string, userName?: string) {
  const adminEmail = process.env.ADMIN_NOTIFICATION_EMAIL || 'abigayle@openscreen.com';
  const safeName = escapeHtml(userName || 'Unknown');
  const safeEmail = escapeHtml(userEmail);

  try {
    const result = await resend.emails.send({
      from: fromEmail,
      to: adminEmail,
      subject: `New sign-up: ${userName || userEmail}`,
      html: `
        <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; color: #3A423D;">
          <h2 style="color: #12574A; margin: 0 0 12px;">A new user just signed up 🎉</h2>
          <p style="margin: 0 0 6px;"><strong>Name:</strong> ${safeName}</p>
          <p style="margin: 0;"><strong>Email:</strong> ${safeEmail}</p>
        </div>
      `,
    });
    if (result.error) {
      console.error('Resend rejected the new-user notification:', result.error);
      captureError(result.error, { route: 'POST /api/emails/sendOnboardingEmail', stage: 'admin-notify' });
    }
  } catch (error) {
    console.error('New-user notification error:', error);
    captureError(error, { route: 'POST /api/emails/sendOnboardingEmail', stage: 'admin-notify' });
  }
}
