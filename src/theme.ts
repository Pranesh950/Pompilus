import type { Category } from './types';

/**
 * The whole palette. White canvas, near-black text, Snapchat yellow for primary
 * actions, and one colour per event category. No gradients, no extra tints.
 */
export const colors = {
  accent: '#FFFC00',
  /** Black ink on yellow: never white text on the accent. */
  onAccent: '#111111',
  bg: '#FFFFFF',
  /** Timeline canvas, also used for quiet fills. */
  backdrop: '#F6F6F4',
  surface: '#FFFFFF',
  surfaceAlt: '#F6F6F4',
  text: '#111111',
  muted: '#6B6B6B',
  border: '#E8E8E6',
  danger: '#FF3B30',
  dangerSoft: '#FFFFFF',
  success: '#111111',
  successSoft: '#F6F6F4',
};

/** Pills and card edges only — never a full background. */
export const categoryColors: Record<Category, string> = {
  Sports: '#FF4D00',
  School: '#2E6BFF',
  Club: '#7C3AED',
};

export const shadow = {
  shadowColor: '#000000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.06,
  shadowRadius: 8,
  elevation: 2,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 12,
  md: 16,
  lg: 16,
  pill: 999,
};
