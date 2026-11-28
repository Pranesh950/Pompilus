import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';

import { SEED_EVENTS } from '../data/seedEvents';
import { isDemoMode } from '../lib/env';
import { db } from '../lib/firebase';
import type { Category, EventItem } from '../types';
import {
  demoCreateEvent,
  demoFetchEvent,
  demoLoadSeedEvents,
  demoSubscribeEvents,
} from './demoStore';

const EVENTS = 'events';

function mapEvent(id: string, data: Record<string, unknown>): EventItem {
  return {
    id,
    schoolId: typeof data.schoolId === 'string' ? data.schoolId : '',
    title: typeof data.title === 'string' ? data.title : '',
    date: typeof data.date === 'string' ? data.date : '',
    startTime: typeof data.startTime === 'string' ? data.startTime : null,
    endTime: typeof data.endTime === 'string' ? data.endTime : null,
    location: typeof data.location === 'string' ? data.location : '',
    category: (data.category as Category) ?? 'School',
    description: typeof data.description === 'string' ? data.description : '',
    hasFood: data.hasFood === true,
    createdBy: typeof data.createdBy === 'string' ? data.createdBy : '',
    createdAt: (data.createdAt as EventItem['createdAt']) ?? null,
  };
}

/** Live timeline data: an admin's new event shows up without a refresh. */
export function subscribeSchoolEvents(
  schoolId: string,
  onData: (events: EventItem[]) => void,
  onError?: (error: unknown) => void,
): () => void {
  if (isDemoMode) return demoSubscribeEvents(schoolId, onData);

  const eventsQuery = query(
    collection(db, EVENTS),
    where('schoolId', '==', schoolId),
    orderBy('date'),
  );

  return onSnapshot(
    eventsQuery,
    (snapshot) => onData(snapshot.docs.map((document) => mapEvent(document.id, document.data()))),
    (error) => {
      console.warn('Could not load events', error);
      onError?.(error);
      onData([]);
    },
  );
}

export async function fetchEvent(eventId: string): Promise<EventItem | null> {
  if (isDemoMode) return demoFetchEvent(eventId);

  const snapshot = await getDoc(doc(db, EVENTS, eventId));
  return snapshot.exists() ? mapEvent(eventId, snapshot.data()) : null;
}

export async function fetchEventsByIds(eventIds: string[]): Promise<EventItem[]> {
  const results = await Promise.all(eventIds.map((eventId) => fetchEvent(eventId)));
  return results.filter((event): event is EventItem => event !== null);
}

export interface NewEventInput {
  schoolId: string;
  title: string;
  date: string;
  startTime: string | null;
  endTime: string | null;
  location: string;
  category: Category;
  description: string;
  hasFood: boolean;
  createdBy: string;
}

export async function createEvent(input: NewEventInput): Promise<string> {
  if (isDemoMode) return demoCreateEvent(input);

  const { createdBy, ...fields } = input;
  const reference = await addDoc(collection(db, EVENTS), {
    ...fields,
    createdBy,
    createdAt: serverTimestamp(),
  });
  return reference.id;
}

/**
 * Writes the six verified Novi events from src/data/seedEvents.ts with stable
 * document IDs, so running it twice does not duplicate anything.
 */
export async function loadSeedEvents(schoolId: string, createdBy: string): Promise<number> {
  if (isDemoMode) return demoLoadSeedEvents(schoolId, createdBy);

  const batch = writeBatch(db);

  SEED_EVENTS.forEach((seedEvent) => {
    const { id, ...fields } = seedEvent;
    batch.set(
      doc(db, EVENTS, id),
      { ...fields, schoolId, createdBy, createdAt: serverTimestamp() },
      { merge: true },
    );
  });

  await batch.commit();
  return SEED_EVENTS.length;
}

/** Used by the seed script path only when a client needs to verify emptiness. */
export async function countEvents(schoolId: string): Promise<number> {
  const snapshot = await getDocs(query(collection(db, EVENTS), where('schoolId', '==', schoolId)));
  return snapshot.size;
}
