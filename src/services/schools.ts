import { collection, doc, getDoc, onSnapshot, orderBy, query } from 'firebase/firestore';

import { isDemoMode } from '../lib/env';
import { db } from '../lib/firebase';
import type { School } from '../types';
import { demoFetchSchool, demoSubscribeSchools } from './demoStore';

/** Schools are data, not UI: adding a second school is one Firestore record. */
export async function fetchSchool(schoolId: string): Promise<School | null> {
  if (isDemoMode) return demoFetchSchool(schoolId);

  const snapshot = await getDoc(doc(db, 'schools', schoolId));
  return snapshot.exists()
    ? { id: snapshot.id, ...(snapshot.data() as Omit<School, 'id'>) }
    : null;
}

export function subscribeSchools(onData: (schools: School[]) => void): () => void {
  if (isDemoMode) return demoSubscribeSchools(onData);

  const schoolsQuery = query(collection(db, 'schools'), orderBy('name'));

  return onSnapshot(
    schoolsQuery,
    (snapshot) => {
      onData(
        snapshot.docs.map((document) => ({
          id: document.id,
          ...(document.data() as Omit<School, 'id'>),
        })),
      );
    },
    (error) => {
      console.warn('Could not load schools', error);
      onData([]);
    },
  );
}
