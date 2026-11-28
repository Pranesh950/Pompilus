import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';

import { isDemoMode } from '../lib/env';
import { db } from '../lib/firebase';
import type { Follow, FollowStatus } from '../types';
import {
  demoRespondToFollow,
  demoSendFollowRequests,
  demoSubscribeIncoming,
  demoSubscribeOutgoing,
} from './demoStore';

const FOLLOWS = 'follows';

export function followDocId(fromUid: string, toUid: string): string {
  return `${fromUid}_${toUid}`;
}

function mapFollow(id: string, data: Record<string, unknown>): Follow {
  return {
    id,
    fromUid: typeof data.fromUid === 'string' ? data.fromUid : '',
    toUid: typeof data.toUid === 'string' ? data.toUid : '',
    status: (data.status as FollowStatus) ?? 'pending',
    createdAt: (data.createdAt as Follow['createdAt']) ?? null,
  };
}

export function subscribeIncomingFollows(uid: string, onData: (follows: Follow[]) => void): () => void {
  if (isDemoMode) return demoSubscribeIncoming(uid, onData);

  const followsQuery = query(collection(db, FOLLOWS), where('toUid', '==', uid));

  return onSnapshot(
    followsQuery,
    (snapshot) => onData(snapshot.docs.map((document) => mapFollow(document.id, document.data()))),
    (error) => {
      console.warn('Could not load incoming requests', error);
      onData([]);
    },
  );
}

export function subscribeOutgoingFollows(uid: string, onData: (follows: Follow[]) => void): () => void {
  if (isDemoMode) return demoSubscribeOutgoing(uid, onData);

  const followsQuery = query(collection(db, FOLLOWS), where('fromUid', '==', uid));

  return onSnapshot(
    followsQuery,
    (snapshot) => onData(snapshot.docs.map((document) => mapFollow(document.id, document.data()))),
    (error) => {
      console.warn('Could not load sent requests', error);
      onData([]);
    },
  );
}

/** One tap, one batch: a follow request to every matched contact at once. */
export async function sendFollowRequests(fromUid: string, toUids: string[]): Promise<number> {
  if (isDemoMode) return demoSendFollowRequests(fromUid, toUids);

  const targets = [...new Set(toUids)].filter((toUid) => toUid && toUid !== fromUid);
  if (targets.length === 0) return 0;

  const batch = writeBatch(db);
  targets.forEach((toUid) => {
    batch.set(doc(db, FOLLOWS, followDocId(fromUid, toUid)), {
      fromUid,
      toUid,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  });

  await batch.commit();
  return targets.length;
}

export async function respondToFollowRequest(
  followId: string,
  status: Extract<FollowStatus, 'accepted' | 'declined'>,
): Promise<void> {
  if (isDemoMode) return demoRespondToFollow(followId, status);

  await updateDoc(doc(db, FOLLOWS, followId), { status });
}
