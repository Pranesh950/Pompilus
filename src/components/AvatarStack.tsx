import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '../theme';
import type { PublicUser } from '../types';

interface AvatarStackProps {
  people: PublicUser[];
  count: number;
}

/** Overlapping 24px circles plus a count, per the event-card spec. */
export function AvatarStack({ people, count }: AvatarStackProps) {
  if (count <= 0) return null;

  return (
    <View style={styles.row}>
      <View style={styles.stack}>
        {people.slice(0, 3).map((person, index) => (
          <View key={person.uid} style={[styles.avatar, index > 0 ? styles.overlap : null]}>
            <Text style={styles.initial}>{person.displayName.slice(0, 1).toUpperCase()}</Text>
          </View>
        ))}
      </View>
      <Text style={styles.label}>
        {count} {count === 1 ? 'friend' : 'friends'} going
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  stack: {
    flexDirection: 'row',
  },
  avatar: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    backgroundColor: colors.backdrop,
    borderWidth: 2,
    borderColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlap: {
    marginLeft: -8,
  },
  initial: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.text,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
});
