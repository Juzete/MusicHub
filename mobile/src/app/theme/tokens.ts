/**
 * Дизайн-токены (ARCHITECTURE P8): цвета как роли, а не hex-литералы в JSX.
 * Значения взяты из текущего визуального слоя без изменения внешнего вида.
 */

export const colors = {
  background: '#0B0B0C',
  surface: '#111114',
  surfaceRaised: '#1B1B1F',
  control: '#232329',
  primary: '#2E7D5B',
  accent: '#8FE3BC',
  currentRow: '#16241D',
  border: '#232329',
  danger: '#3A1F22',
  textPrimary: '#F2F2F2',
  textSecondary: '#9A9AA2',
  textMuted: '#8A8A92',
  textPlaceholder: '#6C6C74',
} as const;

export const typography = {
  title: 26,
  heading: 20,
  body: 16,
  label: 14,
  caption: 13,
  tiny: 12,
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
} as const;
