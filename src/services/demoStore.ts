import AsyncStorage from '@react-native-async-storage/async-storage';

import { SEED_EVENTS } from '../data/seedEvents';
import { compareEvents } from '../lib/date';
import type { EventItem, Follow, PublicUser, Rsvp, School, UserProfile } from '../types';
import {
  createDemoDb,
  DEMO_UID,
  demoFriendUids,
  followId,
  hydrateDemoDb,
  rsvpId,
  toPublicUser,
  type DemoDb,
} from './demoData';

/**
 * On-device stand-in for Firestore. It backs demo mode only (no Firebase
 * project configured, or EXPO_PUBLIC_DEMO_MODE=1): the school, the six seeded
 * events, RSVPs, follows, and the profile are persisted in AsyncStorage so an
 * RSVP survives an app restart exactly like it would in Firestore.
 */

const STORAGE_KEY = 'novi:demo:db:v1';

export interface DemoStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

type Listener = () => void;

let storage: DemoStorage = AsyncStorage;
let state: DemoDb | null = null;
let loading: Promise<DemoDb> | null = null;
const listeners = new Set<Listener>();

function emit(): void {
  listeners.forEach((listener) => listener());
}

/** Test seam: the app always persists through AsyncStorage. */
export function setDemoStorage(next: DemoStorage): void {
  if (state || loading) throw new Error('Demo storage must be swapped before the store loads');
  storage = next;
}

async function load(): Promise<DemoDb> {
  if (state) return state;

  if (!loading) {
    loading = storage.getItem(STORAGE_KEY)
      .then((raw) => {
        state = raw ? hydrateDemoDb(JSON.parse(raw)) : createDemoDb();
        return state;
      })
      .catch(() => {
        state = createDemoDb();
        return state;
      });
  }

  return loading;
}

function save(): void {
  if (!state) return;
  storage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => undefined);
}

function commit(mutator: (db: DemoDb) => void): void {
  if (!state) return;
  mutator(state);
  emit();
  save();
}

/** Subscribes a query and immediately emits the current result. */
function subscribe(emitNow: () => void): () => void {
  const listener = () => emitNow();
  listeners.add(listener);
  void load().then(() => {
    if (listeners.has(listener)) emitNow();
  });
  return () => {
    listeners.delete(listener);
  };
}

export async function warmDemoStore(): Promise<void> {
  await load();
}

// --- session -----------------------------------------------------------------

export async function demoLoadSession(): Promise<UserProfile | null> {
  const db = await load();
  return db.sessionUid ? db.users[db.sessionUid] ?? null : null;
}

export async function demoSignIn(school: School): Promise<UserProfile> {
  const db = await load();
  const previous = db.users[DEMO_UID];

  const profile: UserProfile = {
    uid: DEMO_UID,
    displayName: previous?.displayName ?? 'Demo Student',
    email: `demo.student@${school.domain}`,
    photoURL: null,
    schoolId: school.id,
    phone: previous?.phone ?? null,
    createdAt: null,
  };

  commit((next) => {
    next.users[DEMO_UID] = profile;
    next.sessionUid = DEMO_UID;
  });

  return profile;
}

export async function demoSignOut(): Promise<void> {
  await load();
  commit((db) => {
    db.sessionUid = null;
  });
}

export function demoFriendUidsFor(uid: string): Promise<string[]> {
  return load().then((db) => demoFriendUids(db, uid));
}

// --- schools -----------------------------------------------------------------

export async function demoFetchSchool(schoolId: string): Promise<School | null> {
  const db = await load();
  return db.schools.find((school) => school.id === schoolId) ?? null;
}

export function demoSubscribeSchools(onData: (schools: School[]) => void): () => void {
  return subscribe(() => {
    if (!state) return;
    onData([...state.schools].sort((a, b) => a.name.localeCompare(b.name)));
  });
}

// --- events ------------------------------------------------------------------

export function demoSubscribeEvents(
  schoolId: string,
  onData: (events: EventItem[]) => void,
): () => void {
  return subscribe(() => {
    if (!state) return;
    onData(state.events.filter((event) => event.schoolId === schoolId).sort(compareEvents));
  });
}

export async function demoFetchEvent(eventId: string): Promise<EventItem | null> {
  const db = await load();
  return db.events.find((event) => event.id === eventId) ?? null;
}

export async function demoCreateEvent(
  input: Omit<EventItem, 'id' | 'createdAt'>,
): Promise<string> {
  await load();
  const id = `demo-event-${Date.now()}`;

  commit((db) => {
    db.events = [...db.events, { ...input, id, createdAt: null }];
  });

  return id;
}

export async function demoLoadSeedEvents(schoolId: string, createdBy: string): Promise<number> {
  await load();

  commit((db) => {
    SEED_EVENTS.forEach((seedEvent) => {
      const { id, ...fields } = seedEvent;
      const existing = db.events.find((event) => event.id === id);
      const next: EventItem = {
        id,
        ...fields,
        schoolId,
        createdBy,
        createdAt: existing?.createdAt ?? null,
      };
      db.events = existing
        ? db.events.map((event) => (event.id === id ? next : event))
        : [...db.events, next];
    });
  });

  return SEED_EVENTS.length;
}

// --- rsvps -------------------------------------------------------------------

export function demoSubscribeMyRsvpIds(
  uid: string,
  onData: (eventIds: string[]) => void,
): () => void {
  return subscribe(() => {
    if (!state) return;
    onData(Object.values(state.rsvps).filter((rsvp) => rsvp.userId === uid).map((rsvp) => rsvp.eventId));
  });
}

export function demoSubscribeMyRsvp(
  eventId: string,
  uid: string,
  onData: (going: boolean) => void,
): () => void {
  return subscribe(() => {
    if (!state) return;
    onData(Boolean(state.rsvps[rsvpId(eventId, uid)]));
  });
}

export async function demoAddRsvp(eventId: string, uid: string): Promise<void> {
  await load();
  commit((db) => {
    db.rsvps[rsvpId(eventId, uid)] = { eventId, userId: uid, createdAt: null };
  });
}

export async function demoRemoveRsvp(eventId: string, uid: string): Promise<void> {
  await load();
  commit((db) => {
    delete db.rsvps[rsvpId(eventId, uid)];
  });
}

export async function demoFetchMyRsvps(uid: string): Promise<Rsvp[]> {
  const db = await load();
  return Object.values(db.rsvps).filter((rsvp) => rsvp.userId === uid);
}

export async function demoFetchRsvpsForUsers(eventId: string, uids: string[]): Promise<string[]> {
  const db = await load();
  return uids.filter((uid) => Boolean(db.rsvps[rsvpId(eventId, uid)]));
}

export async function demoCountFriendsGoing(
  eventIds: string[],
  friendUids: string[],
): Promise<Record<string, number>> {
  const db = await load();
  const friends = friendUids.slice(0, 30);
  const counts: Record<string, number> = {};

  eventIds.forEach((eventId) => {
    counts[eventId] = friends.filter((uid) => Boolean(db.rsvps[rsvpId(eventId, uid)])).length;
  });

  return counts;
}

// --- follows -----------------------------------------------------------------

export function demoSubscribeIncoming(
  uid: string,
  onData: (follows: Follow[]) => void,
): () => void {
  return subscribe(() => {
    if (!state) return;
    onData(Object.values(state.follows).filter((follow) => follow.toUid === uid));
  });
}

export function demoSubscribeOutgoing(
  uid: string,
  onData: (follows: Follow[]) => void,
): () => void {
  return subscribe(() => {
    if (!state) return;
    onData(Object.values(state.follows).filter((follow) => follow.fromUid === uid));
  });
}

export async function demoSendFollowRequests(fromUid: string, toUids: string[]): Promise<number> {
  const db = await load();
  const targets = [...new Set(toUids)].filter(
    (toUid) => toUid && toUid !== fromUid && !db.follows[followId(fromUid, toUid)],
  );
  if (targets.length === 0) return 0;

  commit((next) => {
    targets.forEach((toUid) => {
      next.follows[followId(fromUid, toUid)] = {
        id: followId(fromUid, toUid),
        fromUid,
        toUid,
        status: 'pending',
        createdAt: null,
      };
    });
  });

  return targets.length;
}

export async function demoRespondToFollow(
  followDocId: string,
  status: 'accepted' | 'declined',
): Promise<void> {
  await load();
  commit((db) => {
    const existing = db.follows[followDocId];
    if (existing) db.follows[followDocId] = { ...existing, status };
  });
}

// --- users -------------------------------------------------------------------

export async function demoFetchProfile(uid: string): Promise<UserProfile | null> {
  const db = await load();
  return db.users[uid] ?? null;
}

export async function demoCreateProfile(profile: UserProfile): Promise<UserProfile> {
  await load();
  commit((db) => {
    db.users[profile.uid] = profile;
  });
  return profile;
}

export async function demoUpdateProfile(
  uid: string,
  patch: Partial<Pick<UserProfile, 'displayName' | 'phone'>>,
): Promise<void> {
  await load();
  commit((db) => {
    const existing = db.users[uid];
    if (existing) db.users[uid] = { ...existing, ...patch };
  });
}

export async function demoFetchUsersByIds(uids: string[]): Promise<PublicUser[]> {
  const db = await load();
  return [...new Set(uids)]
    .map((uid) => db.users[uid])
    .filter((profile): profile is UserProfile => Boolean(profile))
    .map(toPublicUser);
}

export async function demoFindByEmails(emails: string[]): Promise<PublicUser[]> {
  const db = await load();
  const wanted = new Set(emails.map((email) => email.trim().toLowerCase()));
  return Object.values(db.users)
    .filter((profile) => wanted.has(profile.email.toLowerCase()))
    .map(toPublicUser);
}

export async function demoFindByPhones(phones: string[]): Promise<PublicUser[]> {
  const db = await load();
  const wanted = new Set(phones);
  return Object.values(db.users)
    .filter((profile) => profile.phone !== null && wanted.has(profile.phone))
    .map(toPublicUser);
}

/**
 * Stand-in for a contact scan: no address book is read in demo mode, the fixed
 * classmates are offered instead so the bulk follow-request flow is testable.
 */
export async function demoContactMatches(uid: string): Promise<PublicUser[]> {
  const db = await load();
  return Object.values(db.users)
    .filter((profile) => profile.uid !== uid)
    .map(toPublicUser);
}

// --- admins ------------------------------------------------------------------

/** Demo mode has no admin records: the PIN is the only gate. */
export async function demoIsAdmin(uid: string): Promise<boolean> {
  return uid === DEMO_UID;
}
