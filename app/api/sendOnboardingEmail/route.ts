import { Resend } from 'resend';
import { NextRequest, NextResponse } from 'next/server';

const resend = new Resend(process.env.RESEND_API_KEY);

export async function POST(request: NextRequest) {
  try {
    const { email, name } = await request.json();

    if (!email) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 });
    }

    const result = await resend.emails.send({
      // from: 'hello@whatsfordinner.com',
      // to: email,
      from: 'onboarding@resend.dev',
      to: 'abigaylehickey@gmail.com',
      subject: "Welcome to What's for Dinner!",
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
              .section-title {
                font-size: 14px;
                font-weight: 700;
                text-transform: uppercase;
                letter-spacing: 1px;
                color: #2c3e50;
                margin: 32px 0 16px 0;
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
              .closing {
                font-size: 15px;
                color: #555;
                margin: 32px 0 24px 0;
                line-height: 1.7;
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
                <h1>Welcome to What's for Dinner! 🍽️</h1>
              </div>
              <div class="content">
                <p class="greeting">Hi ${name || 'there'},</p>

                <p class="intro-text">
                  Thank you for joining <span class="highlight">What's for Dinner!</span> We're thrilled to have you as part of our community.
                </p>

                <p class="intro-text">
                  This app was created from a genuine love of cooking, sharing meals, and spending time around the table with family and friends. We believe that meaningful connections start with great food shared together.
                </p>

                <div class="section-title">What You Can Do</div>
                <ul>
                  <li>Plan delicious meals together</li>
                  <li>Discover and organize favorite recipes</li>
                  <li>Share recipes with the people you love</li>
                  <li>Create more meaningful family dinners</li>
                </ul>

                <p class="closing">
                  Get started exploring recipes, building your family, and planning amazing meals. We're here to make cooking and sharing food easier and more enjoyable. 
                </p>

                <p class="closing" style="font-style: italic; color: #777;">
                  Enjoy cooking, eating, and sharing meals together ❤️
                </p>

                <div class="signature">
                  — The What's for Dinner Team
                </div>
              </div>
              <div class="footer">
                <p style="margin: 0;">This is an automated message. Please don't reply to this email.</p>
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
    console.error('Email sending error:', error);
    return NextResponse.json(
      { error: 'Failed to send email' },
      { status: 500 }
    );
  }
}
