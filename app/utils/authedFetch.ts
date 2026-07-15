import { auth } from '../firebaseConfig';

// Routes that read family data, send mail, or spend money verify their caller,
// so every request to one has to carry the signed-in user's token. Reads
// currentUser directly rather than taking a user param, so the .js callers in
// app/auth can use it too.
export async function authedFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const token = (await auth.currentUser?.getIdToken()) || '';

  return fetch(input, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers || {}),
      Authorization: `Bearer ${token}`,
    },
  });
}
