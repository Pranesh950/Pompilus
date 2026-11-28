import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SEED_EVENTS, SEED_SCHOOL } from '../data/seedEvents';
import { createDemoDb, DEMO_STUDENTS, DEMO_UID, demoFriendUids, hydrateDemoDb, rsvpId } from './demoData';

test('the seed matches the verified Dec 1-4, 2026 Novi schedule', () => {
  assert.equal(SEED_SCHOOL.domain, 'stu.novik12.org');
  assert.equal(SEED_EVENTS.length, 6);

  assert.deepEqual(
    SEED_EVENTS.map((event) => [event.date, event.startTime]),
    [
      ['2026-12-01', '16:00'],
      ['2026-12-01', '19:00'],
      ['2026-12-02', null],
      ['2026-12-04', '16:00'],
      ['2026-12-04', '19:00'],
      ['2026-12-04', '20:00'],
    ],
  );

  SEED_EVENTS.forEach((event) => {
    assert.equal(event.category, 'Sports');
    assert.equal(event.hasFood, false);
  });

  const wrestling = SEED_EVENTS.find((event) => event.date === '2026-12-02');
  assert.ok(wrestling);
  assert.equal(wrestling.startTime, null, 'the home dual must stay time TBD');
  assert.equal(wrestling.endTime, null);
});

test('demo mode seeds the school, events, classmates, and request state', () => {
  const db = createDemoDb();

  assert.deepEqual(db.schools.map((school) => school.id), [SEED_SCHOOL.id]);
  assert.equal(db.events.length, 6);
  db.events.forEach((event) => assert.equal(event.schoolId, SEED_SCHOOL.id));

  assert.equal(Object.keys(db.users).length, DEMO_STUDENTS.length);
  assert.equal(demoFriendUids(db, DEMO_UID).length, 3);
  assert.ok(!demoFriendUids(db, DEMO_UID).includes('demo-jordan'));

  const jordan = Object.values(db.follows).find((follow) => follow.fromUid === 'demo-jordan');
  assert.ok(jordan);
  assert.equal(jordan.toUid, DEMO_UID);
  assert.equal(jordan.status, 'pending');

  assert.ok(db.rsvps[rsvpId('novi-2026-12-01-bball-south-lyon-varsity', 'demo-ava')]);
  assert.ok(db.rsvps[rsvpId('novi-2026-12-02-wrestling-home-dual', 'demo-priya')]);
});

test('stored demo state keeps user-added events and the session', () => {
  const db = createDemoDb();
  const customEvent = {
    ...db.events[0],
    id: 'demo-event-user-added',
    title: 'Club fair',
    date: '2026-12-03',
  };

  const restored = hydrateDemoDb({
    ...db,
    events: [...db.events, customEvent],
    sessionUid: DEMO_UID,
  });

  assert.equal(restored.events.length, 7);
  assert.ok(restored.events.some((event) => event.id === customEvent.id));
  assert.equal(restored.sessionUid, DEMO_UID);
  assert.equal(restored.schools.length, 1);
  assert.equal(demoFriendUids(restored, DEMO_UID).length, 3);
});

test('empty or corrupt stored state falls back to the seed', () => {
  assert.equal(hydrateDemoDb(null).events.length, 6);
  assert.equal(hydrateDemoDb('not a database').events.length, 6);
});
