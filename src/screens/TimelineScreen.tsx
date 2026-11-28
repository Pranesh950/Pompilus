import Ionicons from '@expo/vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DayPicker } from '../components/DayPicker';
import { EmptyState } from '../components/EmptyState';
import { EventRow } from '../components/EventRow';
import { SkeletonEventCard } from '../components/SkeletonEventCard';
import { useAuth } from '../context/AuthContext';
import { useConnections } from '../context/ConnectionsContext';
import {
  compareEvents,
  dayLabel,
  daysFromToday,
  formatGreeting,
  formatShortDate,
  todayKey,
} from '../lib/date';
import type { RootStackParamList } from '../navigation/types';
import { subscribeSchoolEvents } from '../services/events';
import { fetchFriendsGoingByEvent, subscribeMyRsvpEventIds } from '../services/rsvps';
import { colors, radius, shadow, spacing } from '../theme';
import type { EventItem, PublicUser } from '../types';

const WINDOW_DAYS = 14;

interface DaySection {
  date: string;
  title: string;
  data: EventItem[];
}

function groupByDay(events: EventItem[]): DaySection[] {
  const sections: DaySection[] = [];
  events.forEach((event) => {
    const last = sections[sections.length - 1];
    if (last && last.date === event.date) {
      last.data.push(event);
      return;
    }
    sections.push({ date: event.date, title: dayLabel(event.date), data: [event] });
  });
  return sections;
}

export function TimelineScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { profile, schools } = useAuth();
  const { friendUids, outgoing, profiles } = useConnections();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasFoodOnly, setHasFoodOnly] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [myEventIds, setMyEventIds] = useState<Set<string>>(new Set());
  const [goingByEvent, setGoingByEvent] = useState<Record<string, string[]>>({});

  const days = useMemo(() => daysFromToday(WINDOW_DAYS), []);
  const today = todayKey();
  const schoolId = profile?.schoolId;
  const schoolName = schools.find((school) => school.id === schoolId)?.name ?? 'Novi High School';

  useEffect(() => {
    if (!schoolId) return;
    setLoading(true);
    return subscribeSchoolEvents(
      schoolId,
      (list) => {
        setEvents(list);
        setLoading(false);
      },
      () => setLoading(false),
    );
  }, [schoolId]);

  useEffect(() => {
    if (!profile) return;
    return subscribeMyRsvpEventIds(profile.uid, (ids) => setMyEventIds(new Set(ids)));
  }, [profile?.uid]);

  const visibleEvents = useMemo(() => {
    const windowEnd = days[days.length - 1] ?? today;
    let list = events.filter((event) => event.date >= today);

    if (selectedDate) {
      list = list.filter((event) => event.date === selectedDate);
    } else {
      list = list.filter((event) => event.date <= windowEnd);
    }

    if (hasFoodOnly) list = list.filter((event) => event.hasFood);

    return [...list].sort(compareEvents);
  }, [events, hasFoodOnly, selectedDate, today, days]);

  const sections = useMemo(() => groupByDay(visibleEvents), [visibleEvents]);
  const eventIdsKey = visibleEvents.map((event) => event.id).join('|');
  const friendKey = friendUids.join('|');

  useEffect(() => {
    const ids = eventIdsKey ? eventIdsKey.split('|') : [];
    if (ids.length === 0 || friendUids.length === 0) {
      setGoingByEvent({});
      return;
    }

    let cancelled = false;
    fetchFriendsGoingByEvent(ids, friendUids)
      .then((next) => {
        if (!cancelled) setGoingByEvent(next);
      })
      .catch((error) => console.warn('Could not load friends going', error));

    return () => {
      cancelled = true;
    };
  }, [eventIdsKey, friendKey]);

  const friendAvatars = (eventId: string): PublicUser[] =>
    (goingByEvent[eventId] ?? [])
      .map((uid) => profiles[uid])
      .filter((user): user is PublicUser => Boolean(user));

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <Text style={styles.title}>{formatGreeting(today)}</Text>
          <Text style={styles.subtitle}>{schoolName}</Text>
        </View>

        <Pressable
          accessibilityRole="switch"
          accessibilityState={{ checked: hasFoodOnly }}
          onPress={() => setHasFoodOnly((value) => !value)}
          style={[styles.foodToggle, hasFoodOnly ? styles.foodToggleOn : null]}
        >
          <Ionicons
            name="pizza-outline"
            size={16}
            color={hasFoodOnly ? '#FFFFFF' : colors.text}
          />
          <Text style={[styles.foodToggleText, hasFoodOnly ? styles.foodToggleTextOn : null]}>
            Free food
          </Text>
        </Pressable>
      </View>

      <DayPicker days={days} selected={selectedDate} onSelect={setSelectedDate} />

      {friendUids.length === 0 && outgoing.length === 0 ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('Tabs', { screen: 'Friends' })}
          style={({ pressed }) => [styles.findFriends, pressed ? styles.findFriendsPressed : null]}
        >
          <View style={styles.findFriendsText}>
            <Text style={styles.findFriendsTitle}>Find your friends who are already on the app</Text>
            <Text style={styles.findFriendsBody}>
              Match your contacts in one tap — then you&apos;ll see who&apos;s going.
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.muted} />
        </Pressable>
      ) : null}

      {loading ? (
        <View style={styles.skeletons}>
          <SkeletonEventCard />
          <SkeletonEventCard />
          <SkeletonEventCard />
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={(item) => item.id}
          stickySectionHeadersEnabled
          contentContainerStyle={styles.listContent}
          renderSectionHeader={({ section }) => {
            const headerDate = formatShortDate(section.date).toUpperCase();
            const label =
              section.title === 'Today' || section.title === 'Tomorrow'
                ? `${section.title.toUpperCase()} · ${headerDate}`
                : headerDate;
            return (
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{label}</Text>
              </View>
            );
          }}
          renderItem={({ item }) => (
            <EventRow
              event={item}
              friendCount={(goingByEvent[item.id] ?? []).length}
              friendAvatars={friendAvatars(item.id)}
              isGoing={myEventIds.has(item.id)}
              onPress={() => navigation.navigate('EventDetail', { eventId: item.id })}
            />
          )}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            <EmptyState
              title={selectedDate ? 'No events today' : 'No events this week'}
              message={
                hasFoodOnly
                  ? 'Nothing with free food in this window yet.'
                  : 'Events are added by the school. Check back soon.'
              }
            />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.backdrop,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  headerText: {
    flex: 1,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.5,
  },
  subtitle: {
    marginTop: 2,
    fontSize: 14,
    fontWeight: '500',
    color: colors.muted,
  },
  foodToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  foodToggleOn: {
    backgroundColor: colors.text,
    borderColor: colors.text,
  },
  foodToggleText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
  },
  foodToggleTextOn: {
    color: '#FFFFFF',
  },
  findFriends: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    ...shadow,
  },
  findFriendsPressed: {
    backgroundColor: colors.backdrop,
  },
  findFriendsText: {
    flex: 1,
  },
  findFriendsTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  findFriendsBody: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  sectionHeader: {
    backgroundColor: colors.backdrop,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  separator: {
    height: spacing.md,
  },
  skeletons: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    gap: spacing.md,
  },
});
