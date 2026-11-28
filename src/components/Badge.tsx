import { StyleSheet, Text, View } from 'react-native';

import { categoryColors, colors, radius } from '../theme';
import type { Category } from '../types';

type Tone = 'neutral' | 'food' | 'going';

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  return (
    <View style={[styles.base, toneStyles[tone]]}>
      <Text style={[styles.label, labelStyles[tone]]}>{label}</Text>
    </View>
  );
}

/** Sports / School / Club: coloured pill with white caps text. */
export function CategoryPill({ category }: { category: Category }) {
  return (
    <View style={[styles.base, { backgroundColor: categoryColors[category] }]}>
      <Text style={[styles.label, styles.onCategory]}>{category}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  label: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  onCategory: {
    color: '#FFFFFF',
  },
});

const toneStyles = StyleSheet.create({
  neutral: { backgroundColor: colors.backdrop },
  food: { backgroundColor: colors.text },
  going: { backgroundColor: colors.accent },
});

const labelStyles = StyleSheet.create({
  neutral: { color: colors.muted },
  food: { color: '#FFFFFF' },
  going: { color: colors.onAccent },
});
