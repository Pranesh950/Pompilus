/**
 * Pulls the Novi High School calendar feed and writes it to Firestore.
 *
 *   npm run sync:calendar              # write to Firestore
 *   npm run sync:calendar -- --dry-run # parse and print, no credentials needed
 *
 * Source: https://hs.novi.k12.mi.us/calendar/calendar_350.ics (Finalsite iCal,
 * reached from the "Novi High School" calendar at hs.novi.k12.mi.us/about/calendar).
 *
 * This runs weekly from .github/workflows/sync-calendar.yml. Writes use the
 * Admin SDK, so they bypass firestore.rules — that is why the workflow needs a
 * service account secret rather than a user login.
 *
 * Auth: FIREBASE_SERVICE_ACCOUNT (JSON string, used by GitHub Actions) or
 * GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account.json, or a
 * service-account.json file at the repo root (gitignored).
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

import { calendarEventDocId, parseCalendarFeed, toEventFields } from '../src/lib/calendar';

const FEED_URL =
  process.env.CALENDAR_FEED_URL ?? 'https://hs.novi.k12.mi.us/calendar/calendar_350.ics';
const SCHOOL_ID = process.env.CALENDAR_SCHOOL_ID ?? 'novi-high';
const SOURCE = 'novi-hs-calendar';
const EVENTS = 'events';
const BATCH_LIMIT = 400;
const DRY_RUN = process.argv.includes('--dry-run');

function initAdmin() {
  if (getApps().length > 0) return;

  const inline = process.env.FIREBASE_SERVICE_ACCOUNT?.trim();
  if (inline && inline.startsWith('{')) {
    initializeApp({
      credential: cert(JSON.parse(inline)),
      projectId: process.env.FIREBASE_PROJECT_ID,
    });
    console.log('Using FIREBASE_SERVICE_ACCOUNT from the environment.');
    return;
  }

  const credentialsPath =
    process.env.GOOGLE_APPLICATION_CREDENTIALS ?? resolve(process.cwd(), 'service-account.json');

  if (existsSync(credentialsPath)) {
    initializeApp({ credential: cert(JSON.parse(readFileSync(credentialsPath, 'utf8'))) });
    console.log(`Using service account: ${credentialsPath}`);
    return;
  }

  if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
    initializeApp();
    console.log('Using application default credentials.');
    return;
  }

  throw new Error(
    'No credentials. Set FIREBASE_SERVICE_ACCOUNT (JSON) or GOOGLE_APPLICATION_CREDENTIALS, ' +
      'or add service-account.json at the repo root.',
  );
}

/** School-local date key (the runner is UTC; Novi is America/New_York). */
function todayInSchoolTime(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function chunk<T>(items: T[], size: number): T[][] {
  const groups: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    groups.push(items.slice(index, index + size));
  }
  return groups;
}

async function fetchFeed(url: string): Promise<string> {
  const response = await fetch(url, {
    redirect: 'follow',
    headers: {
      // The feed 302s to /data/calendar/icalcache/; some CDNs reject bare fetches.
      'user-agent': 'PompilusCalendarSync/1.0 (+https://github.com/Pranesh950/Pompilus)',
      accept: 'text/calendar, text/plain, */*',
    },
    signal: AbortSignal.timeout(25_000),
  });

  if (!response.ok) {
    throw new Error(`Calendar feed returned HTTP ${response.status} for ${url}`);
  }

  const body = await response.text();
  if (!body.includes('BEGIN:VCALENDAR')) {
    throw new Error(`Calendar feed did not return iCal (${body.length} bytes from ${url})`);
  }

  return body;
}

async function main() {
  const ics = await fetchFeed(FEED_URL);
  const events = parseCalendarFeed(ics);

  // A silent parse failure would wipe the timeline, so refuse to continue.
  if (events.length === 0) {
    throw new Error('Calendar feed parsed to 0 events — refusing to sync.');
  }

  const today = todayInSchoolTime();
  const upcoming = events.filter((event) => event.date >= today);

  // The feed repeats neither UIDs nor days, but be defensive about duplicates.
  const drafts = new Map<string, ReturnType<typeof toEventFields>>();
  for (const event of upcoming) {
    drafts.set(calendarEventDocId(event.uid), toEventFields(event, SCHOOL_ID, SOURCE));
  }

  console.log(
    `${events.length} events in the feed, ${upcoming.length} from ${today} onward, ` +
      `${drafts.size} unique documents.`,
  );

  if (DRY_RUN) {
    for (const [id, fields] of [...drafts].slice(0, 5)) {
      const time = fields.startTime ? `${fields.date} ${fields.startTime}` : `${fields.date} (all day)`;
      console.log(`  ${id}  ${time}  ${fields.title}${fields.location ? ` — ${fields.location}` : ''}`);
    }
    console.log('Dry run: nothing written.');
    return;
  }

  initAdmin();
  const db = getFirestore();

  const snapshot = await db.collection(EVENTS).where('schoolId', '==', SCHOOL_ID).get();
  const existing = new Map(snapshot.docs.map((document) => [document.id, document.data()]));

  const now = new Date().toISOString();
  let created = 0;
  let updated = 0;

  const writes = [...drafts].map(([id, fields]) => {
    const previous = existing.get(id);
    if (previous) updated += 1;
    else created += 1;

    // Keep the original createdAt so the document does not look rewritten.
    return { id, data: { ...fields, createdAt: previous?.createdAt ?? now, syncedAt: now } };
  });

  for (const group of chunk(writes, BATCH_LIMIT)) {
    const batch = db.batch();
    for (const write of group) batch.set(db.collection(EVENTS).doc(write.id), write.data, { merge: true });
    await batch.commit();
  }

  // Cancelled events disappear from the feed, not from Firestore. Remove only
  // documents this sync owns, and only upcoming ones — past events stay for
  // anyone who RSVP'd.
  const staleIds = [...existing.entries()]
    .filter(([id, data]) => data.source === SOURCE && String(data.date ?? '') >= today && !drafts.has(id))
    .map(([id]) => id);

  for (const group of chunk(staleIds, BATCH_LIMIT)) {
    const batch = db.batch();
    for (const id of group) batch.delete(db.collection(EVENTS).doc(id));
    await batch.commit();
  }

  console.log(
    `Synced ${SCHOOL_ID}: ${created} created, ${updated} updated, ${staleIds.length} removed as cancelled.`,
  );
}

main().catch((error) => {
  console.error('Calendar sync failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});
