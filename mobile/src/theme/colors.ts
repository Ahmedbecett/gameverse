/* GameVerse mobile design tokens — mirror the web palette. */

export const colors = {
  bg: '#070b18',
  surface: '#0f1629',
  surfaceAlt: '#151d33',
  border: '#1e293b',
  primary: '#22d3ee',
  primaryDim: '#0e7490',
  accent: '#a855f7',
  success: '#34d399',
  danger: '#f43f5e',
  warning: '#f59e0b',
  gold: '#fde047',
  text: '#e2e8f0',
  textDim: '#94a3b8',
  textFaint: '#64748b'
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 16,
  pill: 999
} as const;

export const type = {
  title: { fontSize: 26, fontWeight: '800' as const, color: colors.text },
  h2: { fontSize: 20, fontWeight: '700' as const, color: colors.text },
  body: { fontSize: 15, color: colors.text },
  dim: { fontSize: 13, color: colors.textDim },
  score: { fontSize: 22, fontWeight: '800' as const, color: colors.gold }
};
