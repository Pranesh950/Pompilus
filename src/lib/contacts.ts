import * as Contacts from 'expo-contacts/legacy';

import { DEMO_UID } from '../services/demoData';
import { demoContactMatches } from '../services/demoStore';
import { findProfilesByEmails, findProfilesByPhones } from '../services/users';
import type { PublicUser } from '../types';
import { isDemoMode } from './env';
import { normalizeEmail, normalizePhone } from './util';

export type ContactMatch = PublicUser & { matchedBy: 'email' | 'phone' };

export interface ContactScanResult {
  status: 'granted' | 'denied';
  matches: ContactMatch[];
}

/**
 * Asks for contacts permission, then matches the device address book against
 * registered users by email and phone number. Only matches are returned — the
 * raw contacts never leave the device.
 */
export async function scanContactsForFriends(): Promise<ContactScanResult> {
  if (isDemoMode) {
    const matches = await demoContactMatches(DEMO_UID);
    return {
      status: 'granted',
      matches: matches.map((user) => ({ ...user, matchedBy: 'email' as const })),
    };
  }

  const permission = await Contacts.requestPermissionsAsync();
  if (permission.status !== 'granted') {
    return { status: 'denied', matches: [] };
  }

  const { data } = await Contacts.getContactsAsync({
    fields: [Contacts.Fields.Emails, Contacts.Fields.PhoneNumbers],
  });

  const emails = new Set<string>();
  const phones = new Set<string>();

  data.forEach((contact) => {
    contact.emails?.forEach((entry) => {
      if (entry.email) emails.add(normalizeEmail(entry.email));
    });
    contact.phoneNumbers?.forEach((entry) => {
      if (!entry.number) return;
      const normalized = normalizePhone(entry.number);
      if (normalized.length >= 10) phones.add(normalized);
    });
  });

  const [byEmail, byPhone] = await Promise.all([
    emails.size > 0 ? findProfilesByEmails([...emails]) : Promise.resolve([]),
    phones.size > 0 ? findProfilesByPhones([...phones]) : Promise.resolve([]),
  ]);

  const merged = new Map<string, ContactMatch>();
  byEmail.forEach((user) => merged.set(user.uid, { ...user, matchedBy: 'email' }));
  byPhone.forEach((user) => {
    if (!merged.has(user.uid)) merged.set(user.uid, { ...user, matchedBy: 'phone' });
  });

  return { status: 'granted', matches: [...merged.values()] };
}

export async function contactsPermissionGranted(): Promise<boolean> {
  // Demo mode never reads the address book; it offers the fixed classmates.
  if (isDemoMode) return true;

  const permission = await Contacts.getPermissionsAsync();
  return permission.status === 'granted';
}
