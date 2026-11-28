import Ionicons from '@expo/vector-icons/Ionicons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AvatarStack } from '../components/AvatarStack';
import { Badge, CategoryPill } from '../components/Badge';
import { Button } from '../components/Button';
import { EmptyState } from '../components/EmptyState';
import { useAuth } from '../context/AuthContext';
import { useConnections } from '../context/ConnectionsContext';
import { formatLongDate, formatTimeRange } from '../lib/date';
import {
  cancelEventReminders,
  loadNotificationPrefs,
  scheduleEventReminders,
} from '../lib/notifications';
import { errorMessage } from '../lib/util';
import type { RootStackParamList } from '../navigation/types';
import { fetchEvent } from '../services/events';
import { addRsvp, fetchRsvpsForUsers, removeRsvp, subscribeMyRsvp } from '../services/rsvps';
import { colors, radius, spacing } from '../theme';
import type { EventItem, PublicUser } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'EventDetail'>;

export function EventDetailScreen({ route }: Props) {
  const { eventId } = route.params;
  const { profile } = useAuth();
  const { friendUids, profiles } = useConnections();
  const insets = useSafeAreaInsets();

  const [event, setEvent] = useState<EventItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [isGoing, setIsGoing] = useState(false);
  const [friendsGoing, setFriendsGoing] = useState<PublicUser[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchEvent(eventId)
      .then((loaded) => {
        if (cancelled) return;
        setEvent(loaded);
        setLoading(false);
      })
      .catch((error) => {
        console.warn('Could not load event', error);
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [eventId]);

  useEffect(() => {
    if (!profile) return;
    return subscribeMyRsvp(eventId, profile.uid, setIsGoing);
  }, [eventId, profile?.uid]);

  const friendKey = friendUids.join('|');

  useEffect(() => {
    if (friendUids.length === 0) {
      setFriendsGoing([]);
      return;
    }

    let cancelled = false;
    fetchRsvpsForUsers(eventId, friendUids)
      .then((uids) => {
        if (cancelled) return;
        setFriendsGoing(uids.map((uid) => profiles[uid]).filter((user): user is PublicUser => Boolean(user)));
      })
      .catch((error) => console.warn('Could not load who is going', error));

    return () => {
      cancelled = true;
    };
  }, [eventId, friendKey, profiles]);

  const handleToggle = async () => {
    if (!profile || !event) return;
    setSaving(true);

    try {
      const prefs = await loadNotificationPrefs(profile.uid);

      if (isGoing) {
        await removeRsvp(event.id, profile.uid);
        await cancelEventReminders(event.id, profile.uid);
      } else {
        await addRsvp(event.id, profile.uid);
        await scheduleEventReminders(event, profile.uid, prefs);
      }
    } catch (error) {
      Alert.alert('RSVP failed', errorMessage(error, 'Could not save your RSVP. Try again.'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.text} />
      </View>
    );
  }

  if (!event) {
    return (
      <View style={styles.center}>
        <EmptyState title="Event not found" message="It may have been removed by the school." />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
        <View style={styles.tags}>
          <CategoryPill category={event.category} />
          {event.hasFood ? <Badge label="🍕 Free food" tone="food" /> : null}
        </View>

        <Text style={styles.title}>{event.title}</Text>
        <Text style={styles.date}>{formatLongDate(event.date)}</Text>

        <View style={styles.metaRow}>
          <Ionicons name="time-outline" size={18} color={colors.muted} />
          <Text style={styles.metaText}>{formatTimeRange(event.startTime, event.endTime)}</Text>
        </View>

        <View style={styles.metaRow}>
          <Ionicons name="location-outline" size={18} color={colors.muted} />
          <Text style={styles.metaText}>{event.location}</Text>
        </View>

        {event.description ? <Text style={styles.description}>{event.description}</Text> : null}

        <View style={styles.goingSection}>
          <Text style={styles.sectionLabel}>Who&apos;s going</Text>
          {friendsGoing.length === 0 ? (
            <Text style={styles.emptyGoing}>
              No friends going yet. RSVP and they&apos;ll see you here.
            </Text>
          ) : (
            <>
              <AvatarStack people={friendsGoing} count={friendsGoing.length} />
              <View style={styles.friendList}>
                {friendsGoing.map((friend) => (
                  <View key={friend.uid} style={styles.friendRow}>
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>{friend.displayName.slice(0, 1).toUpperCase()}</Text>
                    </View>
                    <Text style={styles.friendName}>{friend.displayName}</Text>
                  </View>
                ))}
              </View>
            </>
          )}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + spacing.lg }]}>
        {isGoing ? (
          <View style={styles.goingRow}>
            <View style={styles.goingPill}>
              <Text style={styles.goingPillText}>You&apos;re going ✓</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => void handleToggle()}
              disabled={saving}
              style={styles.changeButton}
            >
              <Text style={styles.changeText}>Change</Text>
            </Pressable>
          </View>
        ) : (
          <Button label="I'm going" onPress={() => void handleToggle()} loading={saving} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.bg,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  tags: {
    flexDirection: 'row',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  title: {
    marginTop: spacing.md,
    fontSize: 28,
    fontWeight: '800',
    color: colors.text,
    lineHeight: 34,
    letterSpacing: -0.5,
  },
  date: {
    marginTop: spacing.xs,
    fontSize: 15,
    color: colors.muted,
  },
  metaRow: {
    marginTop: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  metaText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    color: colors.text,
  },
  description: {
    marginTop: spacing.lg,
    fontSize: 15,
    lineHeight: 22,
    color: colors.text,
  },
  goingSection: {
    marginTop: spacing.xl,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.muted,
    marginBottom: spacing.md,
  },
  emptyGoing: {
    fontSize: 15,
    color: colors.muted,
  },
  friendList: {
    marginTop: spacing.md,
  },
  friendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: colors.backdrop,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.text,
  },
  friendName: {
    fontSize: 15,
    color: colors.text,
  },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
  goingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  goingPill: {
    flex: 1,
    minHeight: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.text,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goingPillText: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  changeButton: {
    minHeight: 48,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  changeText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    textDecorationLine: 'underline',
  },
});
