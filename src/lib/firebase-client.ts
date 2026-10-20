/* Same public Firebase project as the owner's other products (web config = public constants). */
export const firebaseConfig = {
  apiKey: 'AIzaSyDIibumDNK3Gps3EsiGjdl0hZC2u7pwQYU',
  authDomain: 'nexora-social-2026.firebaseapp.com',
  projectId: 'nexora-social-2026',
  messagingSenderId: '549843291889'
};

export async function googleIdToken(): Promise<{ token: string; email: string; name: string; photo: string }> {
  const [{ initializeApp, getApps }, authMod] = await Promise.all([import('firebase/app'), import('firebase/auth')]);
  if (!getApps().length) initializeApp(firebaseConfig);
  const auth = authMod.getAuth();
  const cred = await authMod.signInWithPopup(auth, new authMod.GoogleAuthProvider());
  const token = await cred.user.getIdToken();
  return { token, email: cred.user.email ?? '', name: cred.user.displayName ?? '', photo: cred.user.photoURL ?? '' };
}
