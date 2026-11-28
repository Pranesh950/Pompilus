import { SEED_EVENTS, SEED_SCHOOL, type SeedEvent } from '../data/seedEvents';
import type { EventItem, Follow, PublicUser, Rsvp, School, UserProfile } from '../types';

/**
 * Pure demo-mode data: no React Native, no storage. Demo mode exists so the app
 * is fully usable before any Firebase project, Google OAuth client, or EAS
 * account exists. Nothing here is used when Firebase is configured.
 */

/** The signed-in identity used by demo mode. */
export const DEMO_UID = 'demo-me';

interface DemoStudent {
  uid: string;
  displayName: string;
  email: string;
}

/** Fixed classmates so the friend layer and RSVP counts are visible offline. */
export const DEMO_STUDENTS: DemoStudent[] = [
  { uid: 'demo-ava', displayName: 'Ava Chen', email: 'ava.chen@stu.novik12.org' },
  { uid: 'demo-marcus', displayName: 'Marcus Reed', email: 'marcus.reed@stu.novik12.org' },
  { uid: 'demo-priya', displayName: 'Priya Patel', email: 'priya.patel@stu.novik12.org' },
  { uid: 'demo-jordan', displayName: 'Jordan Lee', email: 'jordan.lee@stu.novik12.org' },
  { uid: 'demo-sam', displayName: 'Sam Rivera', email: 'sam.rivera@stu.novik12.org' },
];

export interface DemoDb {
  schools: School[];
  users: Record<string, UserProfile>;
  events: EventItem[];
  rsvps: Record<string, Rsvp>;
  follows: Record<string, Follow>;
  sessionUid: string | null;
}

const SEED_EVENT_IDS = new Set(SEED_EVENTS.map((event) => event.id));

export function followId(fromUid: string, toUid: string): string {
  return `${fromUid}_${toUid}`;
}

export function rsvpId(eventId: string, uid: string): string {
  return `${eventId}_${uid}`;
}

function demoEvent(seed: SeedEvent): EventItem {
  const { id, ...fields } = seed;
  return {
    id,
    ...fields,
    schoolId: SEED_SCHOOL.id,
    createdBy: 'seed-script',
    createdAt: null,
  };
}

function profileFor(student: DemoStudent): UserProfile {
  return {
    uid: student.uid,
    displayName: student.displayName,
    email: student.email,
    photoURL: null,
    schoolId: SEED_SCHOOL.id,
    phone: null,
    createdAt: null,
  };
}

export function toPublicUser(profile: UserProfile): PublicUser {
  return {
    uid: profile.uid,
    displayName: profile.displayName,
    email: profile.email,
    photoURL: profile.photoURL,
  };
}

export function createDemoDb(sessionUid: string | null = null): DemoDb {
  const users: Record<string, UserProfile> = {};
  DEMO_STUDENTS.forEach((student) => {
    users[student.uid] = profileFor(student);
  });

  const follows: Record<string, Follow> = {};
  const addFollow = (fromUid: string, toUid: string, status: Follow['status']) => {
    follows[followId(fromUid, toUid)] = {
      id: followId(fromUid, toUid),
      fromUid,
      toUid,
      status,
      createdAt: null,
    };
  };

  // Ava, Marcus, and Priya are accepted friends; Jordan is waiting on an answer.
  addFollow('demo-ava', DEMO_UID, 'accepted');
  addFollow(DEMO_UID, 'demo-marcus', 'accepted');
  addFollow(DEMO_UID, 'demo-priya', 'accepted');
  addFollow('demo-jordan', DEMO_UID, 'pending');

  const rsvps: Record<string, Rsvp> = {};
  const addRsvp = (eventId: string, uid: string) => {
    rsvps[rsvpId(eventId, uid)] = { eventId, userId: uid, createdAt: null };
  };

  addRsvp('novi-2026-12-01-bball-south-lyon-varsity', 'demo-ava');
  addRsvp('novi-2026-12-04-bball-franklin-varsity', 'demo-ava');
  addRsvp('novi-2026-12-04-bball-franklin-varsity', 'demo-marcus');
  addRsvp('novi-2026-12-02-wrestling-home-dual', 'demo-priya');

  return {
    schools: [SEED_SCHOOL],
    users,
    events: SEED_EVENTS.map(demoEvent),
    rsvps,
    follows,
    sessionUid,
  };
}

/**
 * Rebuilds a stored demo database, keeping events the user added in the admin
 * screen and the seed events' stable IDs. Used on every app launch.
 */
export function hydrateDemoDb(raw: unknown): DemoDb {
  if (!raw || typeof raw !== 'object') return createDemoDb();

  const parsed = raw as Partial<DemoDb>;
  const base = createDemoDb();
  const storedEvents = Array.isArray(parsed.events) ? parsed.events : [];

  const seededEvents = base.events.map((seedEvent) => {
    const stored = storedEvents.find((event) => event?.id === seedEvent.id);
    return stored ?? seedEvent;
  });
  const customEvents = storedEvents.filter((event) => event && !SEED_EVENT_IDS.has(event.id));

  return {
    schools:
      Array.isArray(parsed.schools) && parsed.schools.length > 0 ? parsed.schools : base.schools,
    users: { ...base.users, ...(parsed.users ?? {}) },
    events: [...seededEvents, ...customEvents],
    rsvps: { ...base.rsvps, ...(parsed.rsvps ?? {}) },
    follows: { ...base.follows, ...(parsed.follows ?? {}) },
    sessionUid: typeof parsed.sessionUid === 'string' ? parsed.sessionUid : null,
  };
}

/** Accepted friends in either direction, same rule the Firestore rules enforce. */
export function demoFriendUids(db: DemoDb, uid: string): string[] {
  const ids = new Set<string>();

  Object.values(db.follows).forEach((follow) => {
    if (follow.status !== 'accepted') return;
    if (follow.toUid === uid) ids.add(follow.fromUid);
    if (follow.fromUid === uid) ids.add(follow.toUid);
  });

  return [...ids];
}
