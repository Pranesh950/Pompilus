/**
 * Parser for the Novi High School calendar feed (Finalsite iCal).
 *
 *   https://hs.novi.k12.mi.us/calendar/calendar_350.ics
 *
 * The feed is plain RFC 5545 with floating local times (America/New_York), so
 * DTSTART can be read as-is. No dependency: the feed only uses VEVENT, DATE and
 * DATE-TIME properties, which is a small enough surface to parse directly.
 *
 * Used by scripts/syncCalendar.ts (GitHub Actions, weekly) and by the tests.
 */

export interface CalendarEventDraft {
  uid: string;
  title: string;
  /** YYYY-MM-DD, school-local */
  date: string;
  /** HH:mm, null for all-day entries */
  startTime: string | null;
  endTime: string | null;
  location: string;
  description: string;
  allDay: boolean;
}

interface IcsProperty {
  name: string;
  params: Map<string, string>;
  value: string;
}

/** RFC 5545 line folding: a leading space or tab continues the previous line. */
function unfold(text: string): string[] {
  const lines: string[] = [];
  for (const raw of text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')) {
    if ((raw.startsWith(' ') || raw.startsWith('\t')) && lines.length > 0) {
      lines[lines.length - 1] += raw.slice(1);
      continue;
    }
    lines.push(raw);
  }
  return lines;
}

/** RFC 5545 TEXT escaping: \\n, \\, \\; and \\\\ */
function unescapeText(value: string): string {
  return value
    .replace(/\\[nN]/g, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\');
}

function parseProperty(line: string): IcsProperty | null {
  const colon = line.indexOf(':');
  if (colon < 0) return null;

  const head = line.slice(0, colon);
  const [name, ...rawParams] = head.split(';');
  const params = new Map<string, string>();

  for (const rawParam of rawParams) {
    const equals = rawParam.indexOf('=');
    if (equals < 0) {
      params.set(rawParam.trim().toUpperCase(), '');
      continue;
    }
    params.set(
      rawParam.slice(0, equals).trim().toUpperCase(),
      rawParam.slice(equals + 1).trim().replace(/^"|"$/g, ''),
    );
  }

  return { name: name.trim().toUpperCase(), params, value: line.slice(colon + 1) };
}

function toDateParts(compact: string): { date: string; time: string } | null {
  const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?Z?)?$/.exec(compact.trim());
  if (!match) return null;

  const [, year, month, day, hour, minute] = match;
  return {
    date: `${year}-${month}-${day}`,
    time: hour && minute ? `${hour}:${minute}` : '00:00',
  };
}

/**
 * Feed titles are prefixed with the school ("HS-Fall Break", "HS - PSAT9",
 * "HS: Winter Break"). The prefix is noise in the app's timeline.
 */
export function cleanCalendarTitle(raw: string): string {
  return unescapeText(raw)
    .replace(/^HS\s*[-–—:]\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function fallbackUid(event: CalendarEventDraft): string {
  const key = `${event.date}|${event.startTime ?? 'allday'}|${event.title}`;
  let hash = 5381;
  for (let index = 0; index < key.length; index += 1) {
    hash = ((hash << 5) + hash + key.charCodeAt(index)) >>> 0;
  }
  return `generated-${hash.toString(36)}`;
}

function buildEvent(lines: string[]): CalendarEventDraft | null {
  const properties = new Map<string, IcsProperty>();
  for (const line of lines) {
    const property = parseProperty(line);
    if (property) properties.set(property.name, property);
  }

  const start = properties.get('DTSTART');
  const summary = properties.get('SUMMARY');
  if (!start || !summary) return null;

  const startParts = toDateParts(start.value);
  if (!startParts) return null;

  const allDay = start.params.get('VALUE') === 'DATE' || !start.value.includes('T');

  // All-day entries carry no end time in this feed (DTEND is absent), and a
  // timed event that runs past midnight would be misleading, so it is dropped.
  const end = properties.get('DTEND');
  const endParts = end ? toDateParts(end.value) : null;
  const endTime = !allDay && endParts && endParts.date === startParts.date ? endParts.time : null;

  const title = cleanCalendarTitle(summary.value);
  if (!title) return null;

  const draft: CalendarEventDraft = {
    uid: unescapeText(properties.get('UID')?.value ?? '').trim(),
    title,
    date: startParts.date,
    startTime: allDay ? null : startParts.time,
    endTime,
    location: unescapeText(properties.get('LOCATION')?.value ?? '').replace(/\s+/g, ' ').trim(),
    description: unescapeText(properties.get('DESCRIPTION')?.value ?? '').trim(),
    allDay,
  };

  if (!draft.uid) draft.uid = fallbackUid(draft);
  return draft;
}

export function parseCalendarFeed(ics: string): CalendarEventDraft[] {
  const events: CalendarEventDraft[] = [];
  let current: string[] | null = null;

  for (const line of unfold(ics)) {
    const marker = line.trim().toUpperCase();
    if (marker === 'BEGIN:VEVENT') {
      current = [];
      continue;
    }
    if (marker === 'END:VEVENT') {
      if (current) {
        const event = buildEvent(current);
        if (event) events.push(event);
      }
      current = null;
      continue;
    }
    if (current) current.push(line);
  }

  return events;
}

/**
 * Stable Firestore document ID, so re-running the sync updates events instead
 * of duplicating them: "27981587@www.novi.k12.mi.us" -> "novi-cal-27981587".
 */
export function calendarEventDocId(uid: string): string {
  const local = uid.split('@')[0].replace(/[^A-Za-z0-9_-]/g, '');
  if (local) return `novi-cal-${local}`;

  const safe = uid.replace(/[^A-Za-z0-9_-]/g, '');
  return `novi-cal-${safe || 'event'}`;
}

export interface SyncedEventFields {
  schoolId: string;
  title: string;
  date: string;
  startTime: string | null;
  endTime: string | null;
  location: string;
  category: 'School';
  description: string;
  hasFood: boolean;
  createdBy: string;
  source: string;
  sourceUid: string;
}

/** Shapes a feed entry like the `events` documents the app already reads. */
export function toEventFields(
  event: CalendarEventDraft,
  schoolId: string,
  source: string,
): SyncedEventFields {
  return {
    schoolId,
    title: event.title,
    date: event.date,
    startTime: event.startTime,
    endTime: event.endTime,
    location: event.location,
    category: 'School',
    description: event.description,
    hasFood: false,
    createdBy: 'calendar-sync',
    source,
    sourceUid: event.uid,
  };
}
