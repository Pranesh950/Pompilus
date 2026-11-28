import { getDoc, doc } from 'firebase/firestore';

import { isDemoMode } from '../lib/env';
import { db } from '../lib/firebase';
import { demoIsAdmin } from './demoStore';

export async function isAdmin(uid: string): Promise<boolean> {
  if (isDemoMode) return demoIsAdmin(uid);

  try {
    const snapshot = await getDoc(doc(db, 'admins', uid));
    return snapshot.exists();
  } catch (error) {
    console.warn('Could not check admin status', error);
    return false;
  }
}
