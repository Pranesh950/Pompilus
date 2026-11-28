import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';

import { isDemoMode } from '../lib/env';
import { db } from '../lib/firebase';
import type { Rsvp } from '../types';
import {
  demoAddRsvp,
  demoCountFriendsGoing,
  demoFetchMyRsvps,
  demoFetchRsvpsForUsers,
  demoRemoveRsvp,
  demoSubscribeMyRsvp,
  demoSubscribeMyRsvpIds,
} from './demoStore';

const RSVPS = 'rsvps';

/** One document per event+user pair, e.g. rsvps/{eventId}_{uid}. */
export function rsvpDocId(eventId: string, uid: string): string {
  return `${eventId}_${uid}`;
}

function mapRsvp(id: string, data: Record<string, unknown>): Rsvp {
  const [eventId] = id.split('_');
  return {
    eventId: typeof data.eventId === 'string' ? data.eventId : eventId,
    userId: typeof data.userId === 'string' ? data.userId : '',
    createdAt: (data.createdAt as Rsvp['createdAt']) ?? null,
  };
}

/** The current user's own RSVPs. Rules only allow listing your own. */
export function subscribeMyRsvpEventIds(uid: string, onData: (eventIds: string[]) => void): () => void {
  if (isDemoMode) return demoSubscribeMyRsvpIds(uid, onData);

  const rsvpsQuery = query(collection(db, RSVPS), where('userId', '==', uid));

  return onSnapshot(
    rsvpsQuery,
    (snapshot) => onData(snapshot.docs.map((document) => mapRsvp(document.id, document.data()).eventId)),
    (error) => {
      console.warn('Could not load your RSVPs', error);
      onData([]);
    },
  );
}

export function subscribeMyRsvp(eventId: string, uid: string, onData: (going: boolean) => void): () => void {
  if (isDemoMode) return demoSubscribeMyRsvp(eventId, uid, onData);

  return onSnapshot(
    doc(db, RSVPS, rsvpDocId(eventId, uid)),
    (snapshot) => onData(snapshot.exists()),
    (error) => {
      console.warn('Could not load RSVP', error);
      onData(false);
    },
  );
}

export async function addRsvp(eventId: string, uid: string): Promise<void> {
  if (isDemoMode) return demoAddRsvp(eventId, uid);

  await setDoc(doc(db, RSVPS, rsvpDocId(eventId, uid)), {
    eventId,
    userId: uid,
    createdAt: serverTimestamp(),
  });
}

export async function removeRsvp(eventId: string, uid: string): Promise<void> {
  if (isDemoMode) return demoRemoveRsvp(eventId, uid);

  await deleteDoc(doc(db, RSVPS, rsvpDocId(eventId, uid)));
}

export async function fetchMyRsvps(uid: string): Promise<Rsvp[]> {
  if (isDemoMode) return demoFetchMyRsvps(uid);

  const snapshot = await getDocs(query(collection(db, RSVPS), where('userId', '==', uid)));
  return snapshot.docs.map((document) => mapRsvp(document.id, document.data()));
}

/**
 * Friend RSVPs are read one document at a time, by ID. Security rules only
 * expose an RSVP to its owner and to accepted friends, and single-document
 * reads are the only way Firestore can enforce that per document.
 */
export async function fetchRsvpsForUsers(eventId: string, uids: string[]): Promise<string[]> {
  if (isDemoMode) return demoFetchRsvpsForUsers(eventId, uids);

  const snapshots = await Promise.all(
    uids.map(async (uid) => {
      try {
        const snapshot = await getDoc(doc(db, RSVPS, rsvpDocId(eventId, uid)));
        return snapshot.exists() ? uid : null;
      } catch (error) {
        console.warn('Could not read a friend RSVP', error);
        return null;
      }
    }),
  );

  return snapshots.filter((uid): uid is string => uid !== null);
}

/** Friend RSVPs per event for the timeline, so cards can show avatar stacks. */
export async function fetchFriendsGoingByEvent(
  eventIds: string[],
  friendUids: string[],
): Promise<Record<string, string[]>> {
  const friends = friendUids.slice(0, 30);
  const going: Record<string, string[]> = {};
  if (friends.length === 0 || eventIds.length === 0) return going;

  await Promise.all(
    eventIds.map(async (eventId) => {
      going[eventId] = await fetchRsvpsForUsers(eventId, friends);
    }),
  );

  return going;
}

/** Friend-going counts for the timeline. Capped so a big friend list stays cheap. */
export async function countFriendsGoing(
  eventIds: string[],
  friendUids: string[],
): Promise<Record<string, number>> {
  if (isDemoMode) return demoCountFriendsGoing(eventIds, friendUids);

  const friends = friendUids.slice(0, 30);
  const counts: Record<string, number> = {};
  if (friends.length === 0 || eventIds.length === 0) return counts;

  await Promise.all(
    eventIds.map(async (eventId) => {
      const going = await fetchRsvpsForUsers(eventId, friends);
      counts[eventId] = going.length;
    }),
  );

  return counts;
}
