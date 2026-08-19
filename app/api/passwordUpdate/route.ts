import { NextRequest, NextResponse } from 'next/server';
import { createResendClient } from '@/app/lib/resendClient';
import { adminAuth, adminDb } from '@/app/lib/firebaseAdmin';
import { captureError } from '@/app/lib/captureError';

const resend = createResendClient();
const RESET_TOKEN_TTL_MS = 1000 * 60 * 60;
const APP_BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://whats-for-dinnner.netlify.app';
const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';

const isUserNotFoundError = (error: unknown) => {
  const code = (error as { code?: string })?.code;
  return code === 'auth/user-not-found';
};

const getTokenDoc = async (token: string) => {
  const snapshot = await adminDb
    .collection('passwordUpdate')
    .where('resetToken', '==', token)
    .limit(1)
    .get();

  if (snapshot.empty) {
    return null;
  }

  const docSnap = snapshot.docs[0];
  return { id: docSnap.id, ...docSnap.data() } as {
    id: string;
    email: string;
    resetToken: string;
    used?: boolean;
    expiresAtMs?: number;
  };
};

export async function POST(request: NextRequest) {
  try {
    if (!process.env.RESEND_API_KEY) {
      return NextResponse.json({ error: 'Email service is not configured' }, { status: 500 });
    }

    const body = await request.json();
    const normalizedEmail = String(body?.email || '').trim().toLowerCase();

    if (!normalizedEmail) {
      return NextResponse.json({ error: 'Email is required' }, { status: 400 });
    }

    try {
      await adminAuth.getUserByEmail(normalizedEmail);
    } catch (error) {
      if (isUserNotFoundError(error)) {
        // Avoid exposing whether an account exists.
        return NextResponse.json({ success: true });
      }
      throw error;
    }

    const resetToken = crypto.randomUUID();
    const expiresAtMs = Date.now() + RESET_TOKEN_TTL_MS;

    await adminDb.collection('passwordUpdate').add({
      email: normalizedEmail,
      resetToken,
      used: false,
      createdAtMs: Date.now(),
      expiresAtMs,
    });

    const resetLink = `${APP_BASE_URL}/newPassword?token=${encodeURIComponent(resetToken)}`;

    const emailResult = await resend.emails.send({
      from: FROM_EMAIL,
      to: normalizedEmail,
      subject: "Reset your What's for Dinner password",
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8">
            <style>
              body { font-family: Arial, sans-serif; background: #f5f7f6; margin: 0; padding: 24px; color: #24332a; }
              .card { max-width: 600px; margin: 0 auto; background: #fff; border-radius: 12px; padding: 28px; border: 1px solid #e4ebe7; }
              h1 { margin-top: 0; color: #1f3a2b; }
              p { line-height: 1.6; }
              .btn { display: inline-block; margin: 16px 0; padding: 12px 20px; background: #2b7a58; color: #fff; text-decoration: none; border-radius: 8px; font-weight: 700; }
              .link { word-break: break-all; font-size: 13px; color: #4f5f56; }
            </style>
          </head>
          <body>
            <div class="card">
              <h1>Forgot your password?</h1>
              <p>We received a request to reset your password for What's for Dinner.</p>
              <p>Click the button below to choose a new password:</p>
              <a class="btn" href="${resetLink}">Set New Password</a>
              <p class="link">If the button does not work, paste this link into your browser:<br />${resetLink}</p>
              <p>This link expires in 1 hour.</p>
            </div>
          </body>
        </html>
      `,
    });

    if (emailResult.error) {
      console.error('Resend error:', emailResult.error);
      captureError(emailResult.error, { route: 'POST /api/passwordUpdate', stage: 'resend' });
      return NextResponse.json({ error: 'Could not send reset email' }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Password reset email error:', error);
    captureError(error, { route: 'POST /api/passwordUpdate' });
    return NextResponse.json({ error: 'Could not send reset email' }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const token = String(request.nextUrl.searchParams.get('token') || '').trim();
    if (!token) {
      return NextResponse.json({ error: 'Token is required' }, { status: 400 });
    }

    const tokenDoc = await getTokenDoc(token);
    if (!tokenDoc) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 404 });
    }

    if (tokenDoc.used) {
      return NextResponse.json({ error: 'This token has already been used' }, { status: 400 });
    }

    if (!tokenDoc.expiresAtMs || tokenDoc.expiresAtMs < Date.now()) {
      return NextResponse.json({ error: 'This token has expired' }, { status: 400 });
    }

    return NextResponse.json({ success: true, email: tokenDoc.email });
  } catch (error) {
    console.error('Token validation error:', error);
    captureError(error, { route: 'GET /api/passwordUpdate' });
    return NextResponse.json({ error: 'Could not validate token' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();
    const token = String(body?.token || '').trim();
    const newPassword = String(body?.newPassword || '');

    if (!token || !newPassword) {
      return NextResponse.json({ error: 'Token and new password are required' }, { status: 400 });
    }

    if (newPassword.length < 6) {
      return NextResponse.json({ error: 'Password must be at least 6 characters' }, { status: 400 });
    }

    const tokenDoc = await getTokenDoc(token);
    if (!tokenDoc) {
      return NextResponse.json({ error: 'Invalid token' }, { status: 404 });
    }

    if (tokenDoc.used) {
      return NextResponse.json({ error: 'This token has already been used' }, { status: 400 });
    }

    if (!tokenDoc.expiresAtMs || tokenDoc.expiresAtMs < Date.now()) {
      return NextResponse.json({ error: 'This token has expired' }, { status: 400 });
    }

    const userRecord = await adminAuth.getUserByEmail(tokenDoc.email);
    await adminAuth.updateUser(userRecord.uid, { password: newPassword });

    await adminDb.collection('passwordUpdate').doc(tokenDoc.id).update({
      used: true,
      usedAtMs: Date.now(),
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Password update error:', error);
    captureError(error, { route: 'PATCH /api/passwordUpdate' });
    return NextResponse.json({ error: 'Could not update password' }, { status: 500 });
  }
}
