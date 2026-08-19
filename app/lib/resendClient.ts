import { Resend } from 'resend';
import { captureError } from './captureError';

// A missing key throws at module evaluation, which Next turns into a 500 without
// ever calling onRequestError — so it must be reported here. Rethrown unchanged.
export const createResendClient = () => {
  try {
    return new Resend(process.env.RESEND_API_KEY);
  } catch (error) {
    captureError(error, { scope: 'module-init', client: 'resend' });
    throw error;
  }
};
