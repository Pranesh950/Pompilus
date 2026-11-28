import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { combineDateTime, formatTime, parseDateKey } from './date';
import { colors } from '../theme';
import type { EventItem, NotificationPrefs } from '../types';

const DEFAULT_PREFS: NotificationPrefs = { dayBefore: true, hourBefore: true };

const prefsKey = (uid: string) => `novi:notificationPrefs:${uid}`;
const remindersKey = (uid: string) => `novi:reminderIds:${uid}`;

export async function loadNotificationPrefs(uid: string): Promise<NotificationPrefs> {
  try {
    const raw = await AsyncStorage.getItem(prefsKey(uid));
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<NotificationPrefs>;
    return {
      dayBefore: parsed.dayBefore ?? true,
      hourBefore: parsed.hourBefore ?? true,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export async function saveNotificationPrefs(uid: string, prefs: NotificationPrefs): Promise<void> {
  await AsyncStorage.setItem(prefsKey(uid), JSON.stringify(prefs));
}

async function readReminderMap(uid: string): Promise<Record<string, string[]>> {
  try {
    const raw = await AsyncStorage.getItem(remindersKey(uid));
    return raw ? (JSON.parse(raw) as Record<string, string[]>) : {};
  } catch {
    return {};
  }
}

async function writeReminderMap(uid: string, map: Record<string, string[]>): Promise<void> {
  await AsyncStorage.setItem(remindersKey(uid), JSON.stringify(map));
}

export async function configureNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Event reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: colors.accent,
    });
  } catch (error) {
    // Expo Go on Android currently rejects every channel call with a native
    // NullPointerException (expo/expo#53907). That is a client bug, not a
    // configuration one: never let it crash the app or block permissions.
    console.warn('Could not configure the Android notification channel', error);
  }
}

export async function ensureNotificationPermission(): Promise<boolean> {
  await configureNotificationChannel();

  const current = await Notifications.getPermissionsAsync();
  if (current.status === 'granted') return true;
  if (!current.canAskAgain) return false;

  const next = await Notifications.requestPermissionsAsync();
  return next.status === 'granted';
}

async function scheduledTimes(event: EventItem, prefs: NotificationPrefs): Promise<Date[]> {
  const now = Date.now();
  const minimumLead = 60 * 1000;
  const times: Date[] = [];

  if (prefs.dayBefore) {
    const dayBefore = parseDateKey(event.date);
    dayBefore.setDate(dayBefore.getDate() - 1);
    dayBefore.setHours(18, 0, 0, 0);
    if (dayBefore.getTime() > now + minimumLead) times.push(dayBefore);
  }

  if (prefs.hourBefore) {
    const start = combineDateTime(event.date, event.startTime);
    if (start) {
      const hourBefore = new Date(start.getTime() - 60 * 60 * 1000);
      if (hourBefore.getTime() > now + minimumLead) times.push(hourBefore);
    }
  }

  return times;
}

/**
 * Schedules the two reminders for one event: 6:00 PM the day before, and one
 * hour before start. Events without a confirmed start time only get the
 * day-before reminder.
 */
export async function scheduleEventReminders(
  event: EventItem,
  uid: string,
  prefs: NotificationPrefs,
): Promise<void> {
  await cancelEventReminders(event.id, uid);

  const times = await scheduledTimes(event, prefs);
  if (times.length === 0) return;

  const granted = await ensureNotificationPermission();
  if (!granted) return;

  const content = {
    title: event.title,
    body: `${formatTime(event.startTime)} · ${event.location}`,
    data: { eventId: event.id },
  };

  const scheduledIds: string[] = [];
  for (const date of times) {
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content,
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date },
      });
      scheduledIds.push(id);
    } catch (error) {
      console.warn('Could not schedule reminder', error);
    }
  }

  if (scheduledIds.length === 0) return;

  const map = await readReminderMap(uid);
  map[event.id] = scheduledIds;
  await writeReminderMap(uid, map);
}

export async function cancelEventReminders(eventId: string, uid: string): Promise<void> {
  const map = await readReminderMap(uid);
  const ids = map[eventId];
  if (!ids || ids.length === 0) return;

  await Promise.all(
    ids.map(async (id) => {
      try {
        await Notifications.cancelScheduledNotificationAsync(id);
      } catch {
        // Already delivered or removed by the OS: nothing to do.
      }
    }),
  );

  delete map[eventId];
  await writeReminderMap(uid, map);
}

export async function cancelAllEventReminders(uid: string): Promise<void> {
  const map = await readReminderMap(uid);
  const ids = Object.values(map).flat();

  await Promise.all(
    ids.map(async (id) => {
      try {
        await Notifications.cancelScheduledNotificationAsync(id);
      } catch {
        // Ignore missing notifications.
      }
    }),
  );

  await writeReminderMap(uid, {});
}
