import type { Timestamp } from 'firebase/firestore';

export type Category = 'Sports' | 'School' | 'Club';

export const CATEGORIES: Category[] = ['Sports', 'School', 'Club'];

export interface School {
  id: string;
  name: string;
  domain: string;
  city: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string | null;
  schoolId: string;
  phone: string | null;
  createdAt: Timestamp | null;
}

/** An event as stored in Firestore. Times are local, 24h "HH:mm". */
export interface EventItem {
  id: string;
  schoolId: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:mm, or null when the time is not confirmed yet (shown as TBD). */
  startTime: string | null;
  endTime: string | null;
  location: string;
  category: Category;
  description: string;
  hasFood: boolean;
  createdBy: string;
  createdAt: Timestamp | null;
}

export interface Rsvp {
  eventId: string;
  userId: string;
  createdAt: Timestamp | null;
}

export type FollowStatus = 'pending' | 'accepted' | 'declined';

export interface Follow {
  id: string;
  fromUid: string;
  toUid: string;
  status: FollowStatus;
  createdAt: Timestamp | null;
}

export interface PublicUser {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string | null;
}

export interface NotificationPrefs {
  dayBefore: boolean;
  hourBefore: boolean;
}
