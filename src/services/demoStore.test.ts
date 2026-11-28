import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  demoAddRsvp,
  demoCountFriendsGoing,
  demoCreateEvent,
  demoFetchEvent,
  demoFetchMyRsvps,
  demoFetchRsvpsForUsers,
  demoFriendUidsFor,
  demoIsAdmin,
  demoLoadSession,
  demoRespondToFollow,
  demoSendFollowRequests,
  demoSignIn,
  demoSignOut,
  demoSubscribeEvents,
  demoSubscribeSchools,
  setDemoStorage,
  warmDemoStore,
} from './demoStore';
import { DEMO_UID } from './demoData';

const memory = new Map<string, string>();

setDemoStorage({
  getItem: async (key) => memory.get(key) ?? null,
  setItem: async (key, value) => {
    memory.set(key, value);
  },
});

test('demo store supports the whole app flow with no backend', async () => {
  await warmDemoStore();

  const schoolNames: string[] = [];
  demoSubscribeSchools((schools) => schoolNames.push(...schools.map((school) => school.name)));
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.deepEqual(schoolNames, ['Novi High School']);

  const profile = await demoSignIn({
    id: 'novi-high',
    name: 'Novi High School',
    domain: 'stu.novik12.org',
    city: 'Novi, MI',
  });
  assert.equal(profile.uid, DEMO_UID);
  assert.equal(profile.email, 'demo.student@stu.novik12.org');
  assert.equal(profile.schoolId, 'novi-high');

  const eventIds: string[] = [];
  demoSubscribeEvents('novi-high', (events) => eventIds.push(...events.map((event) => event.id)));
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(eventIds.length, 6);

  const varsity = 'novi-2026-12-01-bball-south-lyon-varsity';
  await demoAddRsvp(varsity, DEMO_UID);
  assert.equal((await demoFetchMyRsvps(DEMO_UID)).length, 1);
  assert.deepEqual(await demoFetchRsvpsForUsers(varsity, [DEMO_UID, 'demo-sam']), [DEMO_UID]);

  const friends = await demoFriendUidsFor(DEMO_UID);
  assert.deepEqual(friends.sort(), ['demo-ava', 'demo-marcus', 'demo-priya']);

  const friday = 'novi-2026-12-04-bball-franklin-varsity';
  assert.equal((await demoCountFriendsGoing([friday], friends))[friday], 2);

  assert.equal(await demoSendFollowRequests(DEMO_UID, ['demo-sam']), 1);
  await demoRespondToFollow(`demo-me_demo-sam`, 'accepted');
  assert.equal((await demoFriendUidsFor(DEMO_UID)).length, 4);

  const createdId = await demoCreateEvent({
    schoolId: 'novi-high',
    title: 'Club fair',
    date: '2026-12-03',
    startTime: '12:00',
    endTime: null,
    location: 'Commons',
    category: 'Club',
    description: 'Clubs in the commons.',
    hasFood: true,
    createdBy: DEMO_UID,
  });
  const created = await demoFetchEvent(createdId);
  assert.equal(created?.title, 'Club fair');
  assert.equal(created?.hasFood, true);

  assert.equal(await demoIsAdmin(DEMO_UID), true);

  await demoSignOut();
  assert.equal(await demoLoadSession(), null);
});
