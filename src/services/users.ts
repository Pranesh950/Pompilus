import {
  collection,
  doc,
  documentId,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

import { isDemoMode } from '../lib/env';
import { db } from '../lib/firebase';
import { chunk, normalizeEmail } from '../lib/util';
import type { PublicUser, UserProfile } from '../types';
import {
  demoCreateProfile,
  demoFetchProfile,
  demoFetchUsersByIds,
  demoFindByEmails,
  demoFindByPhones,
  demoUpdateProfile,
} from './demoStore';

const USERS = 'users';
const IN_QUERY_LIMIT = 30;

function mapProfile(uid: string, data: Record<string, unknown>): UserProfile {
  return {
    uid,
    displayName: typeof data.displayName === 'string' ? data.displayName : 'Novi student',
    email: typeof data.email === 'string' ? data.email : '',
    photoURL: typeof data.photoURL === 'string' ? data.photoURL : null,
    schoolId: typeof data.schoolId === 'string' ? data.schoolId : '',
    phone: typeof data.phone === 'string' ? data.phone : null,
    createdAt: (data.createdAt as UserProfile['createdAt']) ?? null,
  };
}

function mapPublicUser(uid: string, data: Record<string, unknown>): PublicUser {
  return {
    uid,
    displayName: typeof data.displayName === 'string' ? data.displayName : 'Novi student',
    email: typeof data.email === 'string' ? data.email : '',
    photoURL: typeof data.photoURL === 'string' ? data.photoURL : null,
  };
}

export async function fetchProfile(uid: string): Promise<UserProfile | null> {
  if (isDemoMode) return demoFetchProfile(uid);

  const snapshot = await getDoc(doc(db, USERS, uid));
  return snapshot.exists() ? mapProfile(uid, snapshot.data()) : null;
}

export async function createProfile(input: {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string | null;
  schoolId: string;
}): Promise<UserProfile> {
  if (isDemoMode) {
    return demoCreateProfile({
      uid: input.uid,
      displayName: input.displayName,
      email: normalizeEmail(input.email),
      photoURL: input.photoURL,
      schoolId: input.schoolId,
      phone: null,
      createdAt: null,
    });
  }

  const payload = {
    uid: input.uid,
    displayName: input.displayName,
    email: normalizeEmail(input.email),
    photoURL: input.photoURL,
    schoolId: input.schoolId,
    phone: null,
    createdAt: serverTimestamp(),
  };

  await setDoc(doc(db, USERS, input.uid), payload);
  return { ...payload, createdAt: null };
}

export async function updateProfileFields(
  uid: string,
  patch: Partial<Pick<UserProfile, 'displayName' | 'phone'>>,
): Promise<void> {
  if (isDemoMode) return demoUpdateProfile(uid, patch);

  await updateDoc(doc(db, USERS, uid), patch);
}

export async function fetchUsersByIds(uids: string[]): Promise<PublicUser[]> {
  if (isDemoMode) return demoFetchUsersByIds(uids);

  const unique = [...new Set(uids)].filter(Boolean);
  const results: PublicUser[] = [];

  for (const group of chunk(unique, 10)) {
    const usersQuery = query(collection(db, USERS), where(documentId(), 'in', group));
    const snapshot = await getDocs(usersQuery);
    snapshot.docs.forEach((document) => results.push(mapPublicUser(document.id, document.data())));
  }

  return results;
}

export async function findProfilesByEmails(emails: string[]): Promise<PublicUser[]> {
  if (isDemoMode) return demoFindByEmails(emails);

  const unique = [...new Set(emails.map(normalizeEmail))].filter(Boolean);
  const results: PublicUser[] = [];

  for (const group of chunk(unique, IN_QUERY_LIMIT)) {
    const usersQuery = query(collection(db, USERS), where('email', 'in', group));
    const snapshot = await getDocs(usersQuery);
    snapshot.docs.forEach((document) => results.push(mapPublicUser(document.id, document.data())));
  }

  return results;
}

export async function findProfilesByPhones(phones: string[]): Promise<PublicUser[]> {
  if (isDemoMode) return demoFindByPhones(phones);

  const unique = [...new Set(phones)].filter(Boolean);
  const results: PublicUser[] = [];

  for (const group of chunk(unique, IN_QUERY_LIMIT)) {
    const usersQuery = query(collection(db, USERS), where('phone', 'in', group));
    const snapshot = await getDocs(usersQuery);
    snapshot.docs.forEach((document) => results.push(mapPublicUser(document.id, document.data())));
  }

  return results;
}
