const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Local YYYY-MM-DD key. Never use Date#toISOString here: that is UTC. */
export function toDateKey(date: Date): string {
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Parses YYYY-MM-DD as local midnight (new Date('2026-12-01') would be UTC). */
export function parseDateKey(key: string): Date {
  const [year, month, day] = key.split('-').map((part) => Number(part));
  return new Date(year || 1970, (month || 1) - 1, day || 1, 0, 0, 0, 0);
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date.getTime());
  next.setDate(next.getDate() + days);
  return next;
}

export function todayKey(): string {
  return toDateKey(new Date());
}

export function daysFromToday(count: number): string[] {
  const today = new Date();
  return Array.from({ length: count }, (_, index) => toDateKey(addDays(today, index)));
}

/** "16:00" -> "4:00 PM". Null means the time is not confirmed yet. */
export function formatTime(time: string | null): string {
  if (!time) return 'TBD';
  const [hourPart, minutePart] = time.split(':');
  const hours = Number(hourPart);
  const minutes = Number(minutePart ?? '0');
  if (Number.isNaN(hours)) return 'TBD';
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const displayHour = hours % 12 === 0 ? 12 : hours % 12;
  return `${displayHour}:${`${minutes}`.padStart(2, '0')} ${suffix}`;
}

export function formatTimeRange(start: string | null, end: string | null): string {
  if (!start) return 'Time TBD';
  if (!end) return formatTime(start);
  return `${formatTime(start)} – ${formatTime(end)}`;
}

/** "2026-12-01" -> "Tue, Dec 1" */
export function formatShortDate(key: string): string {
  const date = parseDateKey(key);
  return `${WEEKDAYS_SHORT[date.getDay()]}, ${MONTHS_SHORT[date.getMonth()]} ${date.getDate()}`;
}

/** "2026-12-04" -> "Friday, Dec 4" — the home-screen date greeting. */
export function formatGreeting(key: string): string {
  const date = parseDateKey(key);
  return `${WEEKDAYS[date.getDay()]}, ${MONTHS_SHORT[date.getMonth()]} ${date.getDate()}`;
}

/** "2026-12-01" -> "Tuesday, December 1, 2026" */
export function formatLongDate(key: string): string {
  const date = parseDateKey(key);
  return `${WEEKDAYS[date.getDay()]}, ${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

/** Section/day label: Today, Tomorrow, or "Tue, Dec 1". */
export function dayLabel(key: string): string {
  const today = todayKey();
  if (key === today) return 'Today';
  if (key === toDateKey(addDays(new Date(), 1))) return 'Tomorrow';
  return formatShortDate(key);
}

/** Compact label for the day picker, e.g. { weekday: 'Tue', day: '1' }. */
export function shortDayParts(key: string): { weekday: string; day: string } {
  const date = parseDateKey(key);
  return { weekday: WEEKDAYS_SHORT[date.getDay()] ?? '', day: `${date.getDate()}` };
}

/** Combine a date key and "HH:mm" into a local Date. Null when time is TBD. */
export function combineDateTime(dateKey: string, time: string | null): Date | null {
  if (!time) return null;
  const [hourPart, minutePart] = time.split(':');
  const hours = Number(hourPart);
  const minutes = Number(minutePart ?? '0');
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  const date = parseDateKey(dateKey);
  date.setHours(hours, minutes, 0, 0);
  return date;
}

/** Sort by date, then start time, with "TBD" events last within a day. */
export function compareEvents(
  a: { date: string; startTime: string | null },
  b: { date: string; startTime: string | null },
): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1;
  if (a.startTime === b.startTime) return 0;
  if (!a.startTime) return 1;
  if (!b.startTime) return -1;
  return a.startTime < b.startTime ? -1 : 1;
}
