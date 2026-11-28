import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Linking from 'expo-linking';
import {
  isSignInWithEmailLink,
  onAuthStateChanged,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  signOut,
  type User,
} from 'firebase/auth';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { normalizeEmailLink } from '../lib/authLink';
import { AUTH_LINK_URL, isDemoMode } from '../lib/env';
import { auth } from '../lib/firebase';
import { displayNameFromEmail, errorMessage, isSchoolEmail, normalizeEmail } from '../lib/util';
import { demoLoadSession, demoSignIn, demoSignOut } from '../services/demoStore';
import { fetchSchool, subscribeSchools } from '../services/schools';
import { createProfile, fetchProfile } from '../services/users';
import type { School, UserProfile } from '../types';

const SELECTED_SCHOOL_KEY = 'novi:selectedSchoolId';
const PENDING_EMAIL_KEY = 'novi:pendingSignInEmail';

const IOS_BUNDLE_ID = 'com.novievents.app';
const ANDROID_PACKAGE = 'com.novievents.app';

interface AuthContextValue {
  initializing: boolean;
  firebaseUser: User | null;
  profile: UserProfile | null;
  schools: School[];
  schoolsLoading: boolean;
  selectedSchoolId: string | null;
  /** Email a one-time sign-in link was sent to, if we are waiting on it. */
  pendingEmail: string | null;
  busy: boolean;
  error: string | null;
  clearError: () => void;
  sendSignInLink: (email: string, school: School) => Promise<void>;
  resendSignInLink: () => Promise<void>;
  /** Completes sign-in from a pasted link or bare oobCode. */
  completeSignInWithLink: (link: string) => Promise<boolean>;
  cancelSignIn: () => Promise<void>;
  signInAsDemo: (school: School) => Promise<void>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function friendlyAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code)
      : '';

  switch (code) {
    case 'auth/operation-not-allowed':
      return 'Email link sign-in is not enabled for this Firebase project yet. Turn it on under Authentication → Sign-in method.';
    case 'auth/expired-action-code':
    case 'auth/invalid-action-code':
      return 'That sign-in link has already been used or expired. Request a new one.';
    case 'auth/invalid-email':
      return 'That does not look like an email address.';
    case 'auth/quota-exceeded':
      return 'Too many sign-in emails were sent. Wait a few minutes and try again.';
    case 'auth/unauthorized-continue-uri':
      return 'The sign-in redirect domain is not authorized in Firebase Authentication settings.';
    case 'auth/network-request-failed':
      return 'No connection. Check your network and try again.';
    default:
      return errorMessage(error, 'Could not send the sign-in link. Please try again.');
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [initializing, setInitializing] = useState(true);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [schools, setSchools] = useState<School[]>([]);
  const [schoolsLoading, setSchoolsLoading] = useState(true);
  const [selectedSchoolId, setSelectedSchoolId] = useState<string | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(
    () =>
      subscribeSchools((loaded) => {
        setSchools(loaded);
        setSchoolsLoading(false);
      }),
    [],
  );

  useEffect(() => {
    AsyncStorage.getItem(SELECTED_SCHOOL_KEY)
      .then((value) => setSelectedSchoolId(value))
      .catch(() => undefined);
    AsyncStorage.getItem(PENDING_EMAIL_KEY)
      .then((value) => {
        if (value) setPendingEmail(value);
      })
      .catch(() => undefined);
  }, []);

  // Demo mode has no Firebase auth: the session lives in the on-device store.
  useEffect(() => {
    if (!isDemoMode) return;

    demoLoadSession()
      .then((loaded) => {
        setProfile(loaded);
        if (loaded?.schoolId) {
          setSelectedSchoolId(loaded.schoolId);
          void AsyncStorage.setItem(SELECTED_SCHOOL_KEY, loaded.schoolId);
        }
      })
      .catch(() => setProfile(null))
      .finally(() => setInitializing(false));
  }, []);

  const rememberSchool = useCallback(async (schoolId: string) => {
    setSelectedSchoolId(schoolId);
    await AsyncStorage.setItem(SELECTED_SCHOOL_KEY, schoolId);
  }, []);

  /**
   * Loads the profile for a verified user, creating it on first sign-in. The
   * school comes from Firestore and the domain is checked again here, so a
   * forged client cannot open a profile outside the school domain (the rules
   * enforce the same thing, including the hard @stu.novik12.org check).
   */
  const openSession = useCallback(
    async (user: User): Promise<UserProfile> => {
      const email = normalizeEmail(user.email ?? '');
      const existing = await fetchProfile(user.uid);
      const schoolId = existing?.schoolId ?? (await AsyncStorage.getItem(SELECTED_SCHOOL_KEY));
      const school = schoolId ? await fetchSchool(schoolId) : null;

      if (!school) {
        await signOut(auth);
        throw new Error('Pick your school and request a new sign-in link.');
      }

      if (!isSchoolEmail(email, school)) {
        await signOut(auth);
        throw new Error(
          `${email || 'That account'} is not a ${school.name} account. Sign in with your @${school.domain} email.`,
        );
      }

      const loaded =
        existing ??
        (await createProfile({
          uid: user.uid,
          displayName: displayNameFromEmail(email),
          email,
          photoURL: user.photoURL,
          schoolId: school.id,
        }));

      setProfile(loaded);
      setPendingEmail(null);
      await AsyncStorage.removeItem(PENDING_EMAIL_KEY);
      await rememberSchool(school.id);
      return loaded;
    },
    [rememberSchool],
  );

  /**
   * Sends the one-time link. Nothing is created until the link is opened, and
   * the address must belong to the selected school — @stu.novik12.org for
   * Novi High.
   */
  const requestLink = useCallback(async (email: string, school: School) => {
    await sendSignInLinkToEmail(auth, email, {
      url: AUTH_LINK_URL,
      handleCodeInApp: true,
      iOS: { bundleId: IOS_BUNDLE_ID },
      android: {
        packageName: ANDROID_PACKAGE,
        installApp: true,
        minimumVersion: '1',
      },
    });

    await AsyncStorage.setItem(PENDING_EMAIL_KEY, email);
    setPendingEmail(email);
  }, []);

  const sendSignInLink = useCallback(
    async (emailInput: string, school: School) => {
      setBusy(true);
      setError(null);

      try {
        const email = normalizeEmail(emailInput);
        if (!isSchoolEmail(email, school)) {
          throw new Error(
            `${email || 'That address'} is not a ${school.name} email. Use your @${school.domain} address.`,
          );
        }

        await rememberSchool(school.id);
        await requestLink(email, school);
      } catch (linkError) {
        setError(friendlyAuthError(linkError));
        throw linkError;
      } finally {
        setBusy(false);
      }
    },
    [rememberSchool, requestLink],
  );

  const resendSignInLink = useCallback(async () => {
    setBusy(true);
    setError(null);

    try {
      const email = pendingEmail ?? (await AsyncStorage.getItem(PENDING_EMAIL_KEY));
      if (!email) throw new Error('Enter your school email to get a new link.');

      const schoolId = await AsyncStorage.getItem(SELECTED_SCHOOL_KEY);
      const school = schoolId ? await fetchSchool(schoolId) : null;
      if (!school) throw new Error('Pick your school, then request a new link.');
      if (!isSchoolEmail(email, school)) {
        throw new Error(`Use your @${school.domain} school email.`);
      }

      await requestLink(email, school);
    } catch (resendError) {
      setError(friendlyAuthError(resendError));
      throw resendError;
    } finally {
      setBusy(false);
    }
  }, [pendingEmail, requestLink]);

  const cancelSignIn = useCallback(async () => {
    await AsyncStorage.removeItem(PENDING_EMAIL_KEY);
    setPendingEmail(null);
    setError(null);
    if (!isDemoMode) await signOut(auth);
  }, []);

  /**
   * Completes sign-in from a link or code. Called both by the deep-link
   * listener and by the paste field, so it returns whether it worked.
   */
  const finishSignIn = useCallback(async (rawLink: string): Promise<boolean> => {
    const url = normalizeEmailLink(rawLink);
    if (!url || !isSignInWithEmailLink(auth, url)) {
      setError('That does not look like a sign-in link. Paste the full link from the email.');
      return false;
    }

    const email = await AsyncStorage.getItem(PENDING_EMAIL_KEY);
    if (!email) {
      setError('Request a new link on this phone, then paste it here.');
      return false;
    }

    setBusy(true);
    setError(null);

    try {
      const schoolId = await AsyncStorage.getItem(SELECTED_SCHOOL_KEY);
      const school = schoolId ? await fetchSchool(schoolId) : null;
      if (!school) throw new Error('Pick Novi High School, then request a new link.');
      if (!isSchoolEmail(email, school)) {
        throw new Error(`${email} is not a ${school.name} email.`);
      }

      await signInWithEmailLink(auth, email, url);
      await AsyncStorage.removeItem(PENDING_EMAIL_KEY);
      setPendingEmail(null);
      // onAuthStateChanged opens the session once the link sign-in succeeds.
      return true;
    } catch (linkError) {
      setError(friendlyAuthError(linkError));
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  const completeSignInWithLink = useCallback(
    (link: string) => finishSignIn(link),
    [finishSignIn],
  );

  useEffect(() => {
    if (isDemoMode) return;

    const handleUrl = (url: string | null) => {
      if (!url) return;
      const normalized = normalizeEmailLink(url);
      if (normalized && isSignInWithEmailLink(auth, normalized)) void finishSignIn(url);
    };

    void Linking.getInitialURL()
      .then(handleUrl)
      .catch(() => undefined);
    const subscription = Linking.addEventListener('url', ({ url }) => handleUrl(url));

    return () => subscription.remove();
  }, [finishSignIn]);

  useEffect(() => {
    if (isDemoMode) return;

    return onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);

      if (!user) {
        setProfile(null);
        setInitializing(false);
        return;
      }

      if (!user.emailVerified) {
        setProfile(null);
        setError('That account has not verified its email. Sign in with a one-time email link.');
        setInitializing(false);
        return;
      }

      openSession(user)
        .catch((sessionError) => {
          setError(errorMessage(sessionError, 'Could not load your profile. Sign in again.'));
          setProfile(null);
        })
        .finally(() => setInitializing(false));
    });
  }, [openSession]);

  const signInAsDemo = useCallback(
    async (school: School) => {
      setBusy(true);
      setError(null);

      try {
        const demoProfile = await demoSignIn(school);
        setProfile(demoProfile);
        await rememberSchool(school.id);
      } catch (demoError) {
        setError(errorMessage(demoError, 'Could not start demo mode.'));
        throw demoError;
      } finally {
        setBusy(false);
      }
    },
    [rememberSchool],
  );

  const signOutUser = useCallback(async () => {
    if (isDemoMode) {
      await demoSignOut();
    } else {
      await signOut(auth);
    }

    await AsyncStorage.removeItem(PENDING_EMAIL_KEY);
    setPendingEmail(null);
    setProfile(null);
    setFirebaseUser(null);
    setError(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      initializing,
      firebaseUser,
      profile,
      schools,
      schoolsLoading,
      selectedSchoolId,
      pendingEmail,
      busy,
      error,
      clearError: () => setError(null),
      sendSignInLink,
      resendSignInLink,
      completeSignInWithLink,
      cancelSignIn,
      signInAsDemo,
      signOutUser,
    }),
    [
      initializing,
      firebaseUser,
      profile,
      schools,
      schoolsLoading,
      selectedSchoolId,
      pendingEmail,
      busy,
      error,
      sendSignInLink,
      resendSignInLink,
      completeSignInWithLink,
      cancelSignIn,
      signInAsDemo,
      signOutUser,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
