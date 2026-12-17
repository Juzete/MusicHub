/**
 * Дизайн-токены (ARCHITECTURE P8): цвета как роли, а не hex-литералы в JSX.
 *
 * Значения — решение продукта, а не снятые с чужого приложения константы. Роли сгруппированы по
 * назначению: поверхности, текст, действия, обратная связь, размеры и движение. Альбом задаёт
 * только атмосферу через `albumTint`: акценты и читаемость от него не зависят.
 */

export const colors = {
  /** Глубокий графит — фон приложения. */
  background: '#0B0C0E',
  /** Основная поверхность: списки, поля, карточки. */
  surface: '#131417',
  /** Приподнятая поверхность: шторки, уведомления, выбранные элементы. */
  surfaceRaised: '#1B1D21',
  /** Элемент управления на поверхности. */
  control: '#24272C',
  /** Полупрозрачный слой для «стеклянных» поверхностей без blur. */
  surfaceGlass: 'rgba(24, 26, 30, 0.92)',
  border: 'rgba(255, 255, 255, 0.08)',
  hairline: 'rgba(255, 255, 255, 0.08)',
  scrim: 'rgba(4, 5, 7, 0.68)',
  /** Заливка основных действий. Тёмный текст на ней — `onAccent`. */
  accent: '#9FE3C0',
  onAccent: '#062217',
  /** Насыщенный зелёный для второстепенных залитых элементов. */
  primary: '#2E7D5B',
  /** Мягкая подложка текущей строки / выбранного состояния. */
  currentRow: 'rgba(159, 227, 192, 0.10)',
  success: '#9FE3C0',
  warning: '#F2C879',
  danger: '#FF8F8F',
  dangerSurface: '#35191B',
  dangerMuted: 'rgba(255, 143, 143, 0.12)',
  textPrimary: '#F4F2EC',
  textSecondary: '#A4A6AD',
  textMuted: '#7C7F87',
  textPlaceholder: '#5F6269',
} as const;

/** Шкала с межстрочными интервалами: одна роль — один размер и одна высота строки. */
export const type = {
  display: {fontSize: 28, lineHeight: 32, fontWeight: '700' as const, letterSpacing: -0.4},
  title: {fontSize: 22, lineHeight: 28, fontWeight: '700' as const, letterSpacing: -0.2},
  heading: {fontSize: 18, lineHeight: 24, fontWeight: '600' as const},
  body: {fontSize: 16, lineHeight: 22, fontWeight: '400' as const},
  bodyStrong: {fontSize: 16, lineHeight: 22, fontWeight: '600' as const},
  label: {fontSize: 14, lineHeight: 20, fontWeight: '500' as const},
  labelStrong: {fontSize: 14, lineHeight: 20, fontWeight: '600' as const},
  caption: {fontSize: 12, lineHeight: 16, fontWeight: '400' as const},
  micro: {fontSize: 11, lineHeight: 14, fontWeight: '500' as const},
} as const;

/** Числовые роли оставлены для совместимости со старыми компонентами до их перевода на `type`. */
export const typography = {
  title: type.display.fontSize,
  heading: type.title.fontSize,
  body: type.body.fontSize,
  label: type.label.fontSize,
  caption: type.caption.fontSize,
  tiny: type.micro.fontSize,
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  sheet: 28,
  pill: 999,
} as const;

/** Постоянные размеры оболочки. Меняются только вместе с дизайном, не с содержимым. */
export const sizes = {
  touch: 48,
  iconButton: 44,
  icon: 24,
  header: 56,
  row: 64,
  miniPlayer: 72,
  transport: 72,
  transportSmall: 44,
  sheetHandle: 24,
  slider: 176,
  coverSm: 48,
  coverMd: 64,
} as const;

export const motion = {
  press: 120,
  fast: 180,
  enter: 240,
  sheet: 280,
  spring: {stiffness: 260, damping: 28, mass: 1},
  easing: {enter: [0.2, 0, 0, 1] as const, exit: [0.4, 0, 1, 1] as const},
} as const;
