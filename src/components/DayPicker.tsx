import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { shortDayParts } from '../lib/date';
import { colors, radius, spacing } from '../theme';

interface DayPickerProps {
  days: string[];
  selected: string | null;
  onSelect: (date: string | null) => void;
}

export function DayPicker({ days, selected, onSelect }: DayPickerProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.content}
      style={styles.scroll}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: selected === null }}
        onPress={() => onSelect(null)}
        style={[styles.chip, selected === null ? styles.chipActive : null]}
      >
        <Text style={[styles.weekLabel, selected === null ? styles.labelActive : null]}>This week</Text>
      </Pressable>

      {days.map((day) => {
        const parts = shortDayParts(day);
        const active = selected === day;
        return (
          <Pressable
            key={day}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(day)}
            style={[styles.chip, active ? styles.chipActive : null]}
          >
            <Text style={[styles.weekday, active ? styles.labelActive : null]}>{parts.weekday}</Text>
            <Text style={[styles.dayNumber, active ? styles.labelActive : null]}>{parts.day}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 0,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  chip: {
    minWidth: 56,
    minHeight: 52,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: colors.text,
    borderColor: colors.text,
  },
  weekday: {
    fontSize: 11,
    color: colors.muted,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  dayNumber: {
    fontSize: 16,
    color: colors.text,
    fontWeight: '800',
  },
  weekLabel: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.text,
  },
  labelActive: {
    color: '#FFFFFF',
  },
});
