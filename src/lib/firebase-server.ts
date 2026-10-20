import * as admin from 'firebase-admin';

let ready = false;
export function firebaseAdmin() {
  if (ready) return admin.auth();
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON missing');
  const cert = JSON.parse(raw);
  if (!admin.apps.length) admin.initializeApp({ credential: admin.credential.cert(cert), projectId: cert.project_id });
  ready = true;
  return admin.auth();
}
