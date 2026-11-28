import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatTime } from '../lib/date';
import { colors, radius, shadow, spacing } from '../theme';
import type { EventItem, PublicUser } from '../types';
import { AvatarStack } from './AvatarStack';
import { Badge, CategoryPill } from './Badge';

interface EventRowProps {
  event: EventItem;
  friendCount: number;
  friendAvatars: PublicUser[];
  isGoing: boolean;
  onPress: () => void;
}

export function EventRow({ event, friendCount, friendAvatars, isGoing, onPress }: EventRowProps) {
  const hasFooter = friendCount > 0 || event.hasFood || isGoing;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${event.title}, ${formatTime(event.startTime)}, ${event.location}`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed ? styles.pressed : null]}
    >
      <View style={styles.topRow}>
        <CategoryPill category={event.category} />
        <Text style={[styles.time, event.startTime ? null : styles.tbd]}>
          {formatTime(event.startTime)}
        </Text>
      </View>

      <Text style={styles.title} numberOfLines={2}>
        {event.title}
      </Text>

      <View style={styles.locationRow}>
        <Ionicons name="location-outline" size={14} color={colors.muted} />
        <Text style={styles.location} numberOfLines={1}>
          {event.location}
        </Text>
      </View>

      {hasFooter ? (
        <View style={styles.bottomRow}>
          <AvatarStack people={friendAvatars} count={friendCount} />
          <View style={styles.badges}>
            {event.hasFood ? <Badge label="🍕 Free food" tone="food" /> : null}
            {isGoing ? <Badge label="Going" tone="going" /> : null}
          </View>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
    ...shadow,
  },
  pressed: {
    backgroundColor: colors.backdrop,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  time: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  tbd: {
    color: colors.muted,
  },
  title: {
    marginTop: spacing.sm,
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
    lineHeight: 22,
  },
  locationRow: {
    marginTop: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  location: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: colors.muted,
  },
  bottomRow: {
    marginTop: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  badges: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
});
