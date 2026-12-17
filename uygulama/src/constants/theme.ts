/* Vizeli renkleri: sitenin (vizeli.online) açık ve koyu temasından alındı. */

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#1e1530',
    background: '#f7f5fb',
    backgroundElement: '#ffffff',
    backgroundSelected: '#efe9fa',
    textSecondary: '#655c7a',
    line: '#e8e3f0',
    brand: '#6a35c9',
    brandText: '#ffffff',
    sun: '#ffc93c',
    navy: '#2a1850',
    ok: '#13794b',
    bad: '#b3362d',
    acik: '#16a34a',
    bekleme: '#d97706',
    gorulen: '#2a4c86',
  },
  dark: {
    text: '#ffffff',
    background: '#221a3a',
    backgroundElement: '#2f2650',
    backgroundSelected: '#3d3266',
    textSecondary: '#d6cdee',
    line: '#4b3f7a',
    brand: '#c4a8ff',
    brandText: '#1e1530',
    sun: '#ffc93c',
    navy: '#2a1850',
    ok: '#69d49c',
    bad: '#ff9a92',
    acik: '#34d399',
    bekleme: '#fbbf24',
    gorulen: '#93c5fd',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: { sans: 'system-ui', serif: 'ui-serif', rounded: 'ui-rounded', mono: 'ui-monospace' },
  default: { sans: 'normal', serif: 'serif', rounded: 'normal', mono: 'monospace' },
  web: { sans: 'var(--font-display)', serif: 'var(--font-serif)', rounded: 'var(--font-rounded)', mono: 'var(--font-mono)' },
});

export const Spacing = { half: 2, one: 4, two: 8, three: 16, four: 24, five: 32, six: 64 } as const;

export const MaxContentWidth = 720;
