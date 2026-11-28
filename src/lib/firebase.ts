import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApp, getApps, initializeApp } from 'firebase/app';
import * as firebaseAuth from 'firebase/auth';
import { getAuth, initializeAuth, type Auth, type Persistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

import { firebaseConfig, isFirebaseConfigured } from './env';

/**
 * Demo mode may run without any Firebase project. A placeholder config keeps
 * module initialization safe; demo mode never issues a Firebase call.
 */
const appConfig = isFirebaseConfigured
  ? firebaseConfig
  : { ...firebaseConfig, apiKey: 'demo-key', projectId: 'pompilus-demo', appId: '1:0:web:demo' };

const app = getApps().length > 0 ? getApp() : initializeApp(appConfig);

/**
 * Firebase's React Native build ships `getReactNativePersistence`, but its web
 * typings do not declare it, so we reach for it through a narrow cast. When the
 * web build is resolved instead (no AsyncStorage persistence available) we fall
 * back to the default auth instance.
 */
function createAuth(): Auth {
  const rnAuth = firebaseAuth as unknown as {
    getReactNativePersistence?: (storage: unknown) => Persistence;
  };

  if (typeof rnAuth.getReactNativePersistence === 'function') {
    return initializeAuth(app, {
      persistence: rnAuth.getReactNativePersistence(AsyncStorage),
    });
  }

  return getAuth(app);
}

let authInstance: Auth;
try {
  authInstance = createAuth();
} catch {
  // Fast Refresh can re-run this module after auth was already initialized.
  authInstance = getAuth(app);
}

export const auth = authInstance;
export const db = getFirestore(app);
