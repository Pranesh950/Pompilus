import type { Category } from '../types';

export interface SeedSchool {
  id: string;
  name: string;
  domain: string;
  city: string;
}

export interface SeedEvent {
  id: string;
  title: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:mm local, null when the time is not confirmed */
  startTime: string | null;
  endTime: string | null;
  location: string;
  category: Category;
  description: string;
  hasFood: boolean;
}

export const SEED_SCHOOL: SeedSchool = {
  id: 'novi-high',
  name: 'Novi High School',
  domain: 'stu.novik12.org',
  city: 'Novi, MI',
};

/**
 * Verified Nov 30 – Dec 6, 2026 Novi Athletics events.
 * No times are invented: the Dec 2 wrestling dual is seeded as TBD.
 * Descriptions contain no dates that would go stale.
 */
export const SEED_EVENTS: SeedEvent[] = [
  {
    id: 'novi-2026-12-01-bball-south-lyon-freshman',
    title: 'Boys Basketball @ South Lyon (Freshman)',
    date: '2026-12-01',
    startTime: '16:00',
    endTime: null,
    location: 'South Lyon High School',
    category: 'Sports',
    description: 'Freshman boys basketball, away at South Lyon High School.',
    hasFood: false,
  },
  {
    id: 'novi-2026-12-01-bball-south-lyon-varsity',
    title: 'Boys Basketball @ South Lyon (Varsity)',
    date: '2026-12-01',
    startTime: '19:00',
    endTime: null,
    location: 'South Lyon High School',
    category: 'Sports',
    description: 'Varsity boys basketball, away at South Lyon High School.',
    hasFood: false,
  },
  {
    id: 'novi-2026-12-02-wrestling-home-dual',
    title: 'Wrestling — Home Dual',
    date: '2026-12-02',
    startTime: null,
    endTime: null,
    location: 'Novi High School',
    category: 'Sports',
    description:
      'Home dual meet. Start time is not confirmed yet — check the official Novi Athletics schedule and update this event once it is posted.',
    hasFood: false,
  },
  {
    id: 'novi-2026-12-04-bball-franklin-freshman',
    title: 'Boys Basketball vs Franklin (Freshman)',
    date: '2026-12-04',
    startTime: '16:00',
    endTime: null,
    location: 'Novi High School',
    category: 'Sports',
    description: 'Freshman boys basketball at home vs Franklin.',
    hasFood: false,
  },
  {
    id: 'novi-2026-12-04-bball-franklin-varsity',
    title: 'Boys Basketball vs Franklin (Varsity)',
    date: '2026-12-04',
    startTime: '19:00',
    endTime: null,
    location: 'Novi High School',
    category: 'Sports',
    description: 'Varsity boys basketball at home vs Franklin.',
    hasFood: false,
  },
  {
    id: 'novi-2026-12-04-hockey-howell',
    title: 'Boys Ice Hockey @ Howell',
    date: '2026-12-04',
    startTime: '20:00',
    endTime: null,
    location: 'Howell',
    category: 'Sports',
    description: 'Varsity boys ice hockey, away at Howell.',
    hasFood: false,
  },
];
