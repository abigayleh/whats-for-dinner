import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH
  ? resolve(process.env.FIREBASE_SERVICE_ACCOUNT_PATH)
  : resolve(process.cwd(), 'serviceAccountKey.json');

type ServiceAccountCredentials = {
  project_id?: string;
  client_email?: string;
  private_key?: string;
};

let serviceAccount: ServiceAccountCredentials | null = null;
if (existsSync(serviceAccountPath)) {
  try {
    serviceAccount = JSON.parse(readFileSync(serviceAccountPath, 'utf-8')) as ServiceAccountCredentials;
  } catch (error) {
    console.error('Failed to read Firebase service account file:', error);
  }
}

const resolvedProjectId = projectId || serviceAccount?.project_id;
const resolvedClientEmail = clientEmail || serviceAccount?.client_email;
const resolvedPrivateKey = privateKey || serviceAccount?.private_key;

const app = getApps().length
  ? getApps()[0]
  : initializeApp(
      resolvedProjectId && resolvedClientEmail && resolvedPrivateKey
        ? {
            credential: cert({
              projectId: resolvedProjectId,
              clientEmail: resolvedClientEmail,
              privateKey: resolvedPrivateKey,
            }),
          }
        : undefined
    );

export const adminAuth = getAuth(app);
export const adminDb = getFirestore(app);
