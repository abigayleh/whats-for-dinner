import { NextResponse } from 'next/server';
import type { DecodedIdToken } from 'firebase-admin/auth';

import { adminAuth } from './firebaseAdmin';

// Any route that reads stored data, sends mail, or spends money has to know who
// is asking. Returns null instead of throwing so callers stay in control of the
// response shape.
export async function requireUser(request: Request): Promise<DecodedIdToken | null> {
  const header = request.headers.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return null;

  try {
    return await adminAuth.verifyIdToken(token);
  } catch (error) {
    console.warn('Rejected a request carrying an unverifiable token:', error);
    return null;
  }
}

export const unauthorized = () => NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });

export const forbidden = () => NextResponse.json({ error: 'Not allowed.' }, { status: 403 });
