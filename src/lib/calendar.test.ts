import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  calendarEventDocId,
  cleanCalendarTitle,
  parseCalendarFeed,
  toEventFields,
} from './calendar';

// Trimmed from https://hs.novi.k12.mi.us/calendar/calendar_350.ics
const FEED = [
  'BEGIN:VCALENDAR',
  'VERSION:2.0',
  'PRODID:-//Novi Community School District/finalsite//NONSGML v1.0//EN',
  'X-WR-CALNAME:Novi High School',
  'BEGIN:VEVENT',
  'UID:27981587@www.novi.k12.mi.us',
  'DTSTAMP:20261126T231050Z',
  'DTSTART:20261028T190000',
  'DTEND:20261028T203000',
  'SUMMARY:HS-Awkward Pause - Freshmen',
  'DESCRIPTION:',
  'LOCATION:Black Box #149',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:27980905@www.novi.k12.mi.us',
  'DTSTART;VALUE=DATE:20261030',
  'SUMMARY:HS-Fall Break - No Staff/Students',
  'END:VEVENT',
  'BEGIN:VEVENT',
  'UID:28000111@www.novi.k12.mi.us',
  'DTSTART:20270501T180000',
  'SUMMARY:HS-Prom 2027',
  'DESCRIPTION:Doors open at 5:30 \\, line up by 5:45',
  'LOCATION:VIBE Credit Union Showplace\\, 46100 Grand River Ave\\, Novi\\, MI',
  'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n');

test('a feed parses into events with local dates and times', () => {
  const events = parseCalendarFeed(FEED);
  assert.equal(events.length, 3);

  const [first, break_, prom] = events;

  assert.equal(first.uid, '27981587@www.novi.k12.mi.us');
  assert.equal(first.title, 'Awkward Pause - Freshmen');
  assert.equal(first.date, '2026-10-28');
  assert.equal(first.startTime, '19:00');
  assert.equal(first.endTime, '20:30');
  assert.equal(first.location, 'Black Box #149');
  assert.equal(first.allDay, false);
  assert.equal(first.description, '');

  assert.equal(break_.date, '2026-10-30');
  assert.equal(break_.startTime, null);
  assert.equal(break_.endTime, null);
  assert.equal(break_.allDay, true);
  assert.equal(break_.title, 'Fall Break - No Staff/Students');

  assert.equal(prom.title, 'Prom 2027');
  assert.equal(prom.location, 'VIBE Credit Union Showplace, 46100 Grand River Ave, Novi, MI');
  assert.equal(prom.description, 'Doors open at 5:30 , line up by 5:45');
  assert.equal(prom.endTime, null);
});

test('a feed with no events parses to an empty list instead of throwing', () => {
  assert.deepEqual(parseCalendarFeed('BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n'), []);
  assert.deepEqual(parseCalendarFeed(''), []);
});

test('the school prefix is stripped from titles', () => {
  assert.equal(cleanCalendarTitle('HS-Awkward Pause - Freshmen'), 'Awkward Pause - Freshmen');
  assert.equal(cleanCalendarTitle('HS: Winter Break - No Staff/Students'), 'Winter Break - No Staff/Students');
  assert.equal(cleanCalendarTitle('HS - Last Day of School (Early Dismissal 11:12 AM)'), 'Last Day of School (Early Dismissal 11:12 AM)');
  assert.equal(cleanCalendarTitle('  HS   Pops Concert  '), 'HS Pops Concert');
  assert.equal(cleanCalendarTitle('Boys Basketball vs Franklin'), 'Boys Basketball vs Franklin');
});

test('document IDs are stable, so re-running the sync never duplicates', () => {
  assert.equal(calendarEventDocId('27981587@www.novi.k12.mi.us'), 'novi-cal-27981587');
  assert.equal(calendarEventDocId('27981587@www.novi.k12.mi.us'), calendarEventDocId('27981587@www.novi.k12.mi.us'));
  assert.equal(calendarEventDocId('weird/uid with spaces'), 'novi-cal-weirduidwithspaces');
  assert.ok(calendarEventDocId('@').length > 'novi-cal-'.length);
});

test('feed entries map onto the app event shape', () => {
  const [first] = parseCalendarFeed(FEED);
  const fields = toEventFields(first, 'novi-high', 'novi-hs-calendar');

  assert.equal(fields.schoolId, 'novi-high');
  assert.equal(fields.category, 'School');
  assert.equal(fields.hasFood, false);
  assert.equal(fields.createdBy, 'calendar-sync');
  assert.equal(fields.source, 'novi-hs-calendar');
  assert.equal(fields.sourceUid, '27981587@www.novi.k12.mi.us');
  assert.equal(fields.date, '2026-10-28');
  assert.equal(fields.startTime, '19:00');
});
