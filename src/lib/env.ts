/**
 * All configuration comes from EXPO_PUBLIC_* env vars (see .env.example).
 * Those are inlined by Metro at build time, so no secret should ever live here.
 */
export const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '',
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '',
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? '',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId,
);

/**
 * Demo mode runs the whole app against an on-device store seeded with the
 * school, the six events, and a few classmates. It turns on automatically when
 * Firebase is not configured, so the app works before any external accounts
 * exist, and can be forced with EXPO_PUBLIC_DEMO_MODE=1.
 */
export const isDemoMode = !isFirebaseConfigured || process.env.EXPO_PUBLIC_DEMO_MODE === '1';

/**
 * Where the one-time email link lands before handing back to the app. This must
 * be an authorized Firebase Auth domain (the project's Hosting site serves
 * public/auth.html and redirects to the app's custom scheme).
 */
export const AUTH_LINK_URL =
  process.env.EXPO_PUBLIC_AUTH_LINK_URL ??
  `https://${firebaseConfig.projectId || 'isef-d2def'}.web.app/auth.html`;

/** PIN that unlocks the in-app event entry screen. Change it in .env. */
export const ADMIN_PIN = process.env.EXPO_PUBLIC_ADMIN_PIN ?? '2468';
