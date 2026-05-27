import { Resend } from 'resend';
import { NextRequest, NextResponse } from 'next/server';

const resend = new Resend(process.env.RESEND_API_KEY);

export async function POST(request: NextRequest) {
  try {
    const { email, inviterName, invitationToken } = await request.json();
    const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';

    if (!email || !inviterName || !invitationToken) {
      return NextResponse.json(
        { error: 'Missing required fields: email, inviterName, invitationToken' },
        { status: 400 }
      );
    }

    const acceptLink = `https://whats-for-dinnner.netlify.app/acceptInvitation?inviteToken=${invitationToken}`;

    const result = await resend.emails.send({
      from: FROM_EMAIL,
      to: email,
      subject: `You're invited to join ${inviterName}'s family on What's for Dinner!`,
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <style>
              body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
                line-height: 1.6;
                color: #333;
                background-color: #f8f9fa;
                margin: 0;
                padding: 0;
              }
              .container {
                max-width: 600px;
                margin: 0 auto;
                background-color: #ffffff;
                border-radius: 12px;
                overflow: hidden;
                box-shadow: 0 4px 6px rgba(0, 0, 0, 0.07), 0 1px 3px rgba(0, 0, 0, 0.06);
              }
              .header {
                background: linear-gradient(135deg, #2c3e50 0%, #34495e 100%);
                padding: 40px 30px;
                text-align: center;
                color: white;
              }
              .header h1 {
                margin: 0;
                font-size: 32px;
                font-weight: 700;
                letter-spacing: -0.5px;
              }
              .content {
                padding: 40px 30px;
              }
              .greeting {
                font-size: 16px;
                margin: 0 0 24px 0;
                color: #2c3e50;
              }
              .intro-text {
                font-size: 15px;
                color: #555;
                margin: 0 0 20px 0;
                line-height: 1.7;
              }
              .highlight {
                color: #2c3e50;
                font-weight: 600;
              }
              .cta-button {
                display: inline-block;
                background: linear-gradient(135deg, #27ae60 0%, #229954 100%);
                color: white;
                padding: 14px 32px;
                text-decoration: none;
                border-radius: 8px;
                font-weight: 600;
                margin: 32px 0;
                border: none;
                cursor: pointer;
                font-size: 15px;
              }
              .cta-button:hover {
                background: linear-gradient(135deg, #229954 0%, #1e8449 100%);
              }
              .link-section {
                background-color: #f8f9fa;
                padding: 16px;
                border-radius: 8px;
                margin: 24px 0;
                word-break: break-all;
              }
              .link-section p {
                margin: 0;
                font-size: 13px;
                color: #999;
              }
              .link-section a {
                color: #2c3e50;
                text-decoration: none;
              }
              .benefits {
                margin: 32px 0;
              }
              .benefits-title {
                font-size: 14px;
                font-weight: 700;
                text-transform: uppercase;
                letter-spacing: 1px;
                color: #2c3e50;
                margin: 0 0 16px 0;
              }
              ul {
                list-style: none;
                padding: 0;
                margin: 0;
              }
              li {
                padding: 10px 0 10px 24px;
                position: relative;
                font-size: 15px;
                color: #555;
              }
              li:before {
                content: "✓";
                position: absolute;
                left: 0;
                color: #27ae60;
                font-weight: bold;
              }
              .signature {
                font-size: 13px;
                color: #999;
                margin: 24px 0 0 0;
                padding-top: 24px;
                border-top: 1px solid #eee;
              }
              .footer {
                background-color: #f8f9fa;
                padding: 20px 30px;
                text-align: center;
                font-size: 12px;
                color: #999;
              }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="header">
                <h1>You're Invited! 🍽️</h1>
              </div>
              <div class="content">
                <p class="intro-text">
                  Hi there!
                </p>

                <p class="intro-text">
                  You've been invited by <span class="highlight">${inviterName}</span> to join their family on <span class="highlight">What's for Dinner!</span> This means you'll be able to share saved recipes, meal plans, and grocery lists together.
                </p>

                <p style="text-align: center;">
                  <a href="${acceptLink}" class="cta-button">Accept Invitation</a>
                </p>

                <div class="link-section">
                  <p>Or copy and paste this link in your browser:</p>
                  <a href="${acceptLink}">${acceptLink}</a>
                </div>

                <div class="benefits">
                  <div class="benefits-title">By joining, you can:</div>
                  <ul>
                    <li>Share favorite recipes with your family</li>
                    <li>Collaborate on meal planning</li>
                    <li>Create grocery lists together</li>
                    <li>Make more meaningful family dinners</li>
                  </ul>
                </div>

                <p class="intro-text">
                  Looking forward to cooking together!
                </p>

                <div class="signature">
                  — The What's for Dinner Team
                </div>
              </div>
              <div class="footer">
                <p style="margin: 0;">This invitation is for ${email}. If you didn't expect this, please ignore this email.</p>
              </div>
            </div>
          </body>
        </html>
      `,
    });

    if (result.error) {
      return NextResponse.json({ error: result.error }, { status: 500 });
    }

    return NextResponse.json({ success: true, id: result.data?.id });
  } catch (error) {
    console.error('Family invitation email error:', error);
    return NextResponse.json(
      { error: 'Failed to send invitation email' },
      { status: 500 }
    );
  }
}
