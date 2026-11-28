import assert from 'node:assert/strict';
import { test } from 'node:test';

import { compareEvents, combineDateTime, formatTime, formatTimeRange } from './date';
import { normalizeEmailLink, withHandoffParams } from './authLink';
import { displayNameFromEmail,
  emailMatchesDomain,
  isSchoolEmail,
  normalizeEmail,
  normalizePhone,
} from './util';

test('the school domain gate rejects every other domain', () => {
  const domain = 'stu.novik12.org';

  assert.equal(emailMatchesDomain('student@stu.novik12.org', domain), true);
  assert.equal(emailMatchesDomain('Student@STU.NOVIK12.ORG', domain), true);
  assert.equal(emailMatchesDomain('student@stu.novik12.org', '@stu.novik12.org'), true);

  assert.equal(emailMatchesDomain('student@gmail.com', domain), false);
  assert.equal(emailMatchesDomain('student@stu.novik12.org.evil.com', domain), false);
  assert.equal(emailMatchesDomain('student@novik12.org', domain), false);
  assert.equal(emailMatchesDomain('not-an-email', domain), false);
  assert.equal(emailMatchesDomain('', domain), false);
});

test('pasted sign-in links and bare codes normalize for the SDK', () => {
  const code = 'ABC123def-_.x';
  const expected = `pompilus://auth?mode=signIn&oobCode=${encodeURIComponent(code)}`;

  assert.equal(normalizeEmailLink(`  ${code}  `), expected);
  assert.equal(
    normalizeEmailLink(`https://isef-d2def.firebaseapp.com/__/auth/action?mode=signIn&oobCode=${code}&lang=en`),
    expected,
  );
  assert.equal(normalizeEmailLink(`https://isef-d2def.web.app/auth.html?oobCode=${code}`), expected);
  assert.equal(normalizeEmailLink(`pompilus://auth?mode=signIn&oobCode=${code}`), expected);
  assert.equal(normalizeEmailLink(''), null);
  assert.equal(normalizeEmailLink('   '), null);
});

test('handoff session ids append to the hosted page URL', () => {
  assert.equal(
    withHandoffParams('https://isef-d2def.web.app/auth.html', 'abc-123'),
    'https://isef-d2def.web.app/auth.html?sessionId=abc-123',
  );
  assert.equal(
    withHandoffParams('https://isef-d2def.web.app/auth.html?x=1', 'abc 123'),
    'https://isef-d2def.web.app/auth.html?x=1&sessionId=abc%20123',
  );
});

test('Novi High only accepts @stu.novik12.org addresses', () => {
  const novi = { id: 'novi-high', domain: 'stu.novik12.org' };
  const other = { id: 'other-high', domain: 'students.otherschool.org' };

  assert.equal(isSchoolEmail('ava.chen@stu.novik12.org', novi), true);
  assert.equal(isSchoolEmail(' Ava.Chen@STU.NOVIK12.ORG ', novi), true);
  assert.equal(isSchoolEmail('ava.chen@stu.novik12.org.evil.com', novi), false);
  assert.equal(isSchoolEmail('ava.chen@gmail.com', novi), false);
  assert.equal(isSchoolEmail('ava.chen@novik12.org', novi), false);
  assert.equal(isSchoolEmail('@stu.novik12.org', novi), false);
  assert.equal(isSchoolEmail('not-an-email', novi), false);

  assert.equal(isSchoolEmail('student@students.otherschool.org', other), true);
  assert.equal(isSchoolEmail('student@stu.novik12.org', other), false);
});

test('emails normalize before matching contacts', () => {
  assert.equal(normalizeEmail('  Ava.Chen@Stu.NoviK12.org '), 'ava.chen@stu.novik12.org');
});

test('a display name is derived from the school email', () => {
  assert.equal(displayNameFromEmail('ava.chen@stu.novik12.org'), 'Ava Chen');
  assert.equal(displayNameFromEmail('marcus_reed@stu.novik12.org'), 'Marcus Reed');
  assert.equal(displayNameFromEmail('jsmith@stu.novik12.org'), 'Jsmith');
  assert.equal(displayNameFromEmail('@stu.novik12.org'), 'Novi student');
});

test('phone numbers normalize to 10 digits for contact matching', () => {
  assert.equal(normalizePhone('+1 (248) 555-0100'), '2485550100');
  assert.equal(normalizePhone('248.555.0100'), '2485550100');
  assert.equal(normalizePhone('555-0100'), '5550100');
});

test('times render in 12-hour form and unconfirmed times show TBD', () => {
  assert.equal(formatTime('16:00'), '4:00 PM');
  assert.equal(formatTime('19:00'), '7:00 PM');
  assert.equal(formatTime('00:00'), '12:00 AM');
  assert.equal(formatTime('12:30'), '12:30 PM');
  assert.equal(formatTime(null), 'TBD');
  assert.equal(formatTimeRange(null, null), 'Time TBD');
  assert.equal(formatTimeRange('20:00', null), '8:00 PM');
});

test('events sort by day, then start time, with TBD last', () => {
  const events = [
    { date: '2026-12-04', startTime: null },
    { date: '2026-12-01', startTime: '19:00' },
    { date: '2026-12-04', startTime: '16:00' },
    { date: '2026-12-01', startTime: '16:00' },
  ];

  assert.deepEqual(events.sort(compareEvents), [
    { date: '2026-12-01', startTime: '16:00' },
    { date: '2026-12-01', startTime: '19:00' },
    { date: '2026-12-04', startTime: '16:00' },
    { date: '2026-12-04', startTime: null },
  ]);
});

test('a date key and time combine into local time (not UTC)', () => {
  const start = combineDateTime('2026-12-04', '19:00');
  assert.ok(start);
  assert.equal(start.getFullYear(), 2026);
  assert.equal(start.getMonth(), 11);
  assert.equal(start.getDate(), 4);
  assert.equal(start.getHours(), 19);
  assert.equal(start.getMinutes(), 0);

  assert.equal(combineDateTime('2026-12-04', null), null);
});
