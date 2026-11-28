import { StyleSheet, View } from 'react-native';

import { colors, radius, shadow, spacing } from '../theme';

/** Static skeleton shaped like an event card, shown while the feed loads. */
export function SkeletonEventCard() {
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={[styles.block, styles.pill]} />
        <View style={[styles.block, styles.time]} />
      </View>
      <View style={[styles.block, styles.title]} />
      <View style={[styles.block, styles.meta]} />
      <View style={[styles.block, styles.count]} />
    </View>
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
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  block: {
    borderRadius: radius.sm,
    backgroundColor: colors.backdrop,
  },
  pill: {
    width: 76,
    height: 20,
    borderRadius: radius.pill,
  },
  time: {
    width: 52,
    height: 14,
  },
  title: {
    marginTop: spacing.md,
    width: '78%',
    height: 18,
  },
  meta: {
    marginTop: spacing.sm,
    width: '52%',
    height: 14,
  },
  count: {
    marginTop: spacing.md,
    width: '38%',
    height: 22,
    borderRadius: radius.pill,
  },
});
