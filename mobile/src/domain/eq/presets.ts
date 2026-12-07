/**
 * Пресеты эквалайзера и кламп.
 *
 * Значения пресетов — из `PlayerEngine.kt:58-63` (нативный источник правды);
 * кламп −12..+12 и шаг 3 дБ — из `mobile/App.tsx:717-718` и `PlayerEngine.setEq`.
 *
 * Фаза 0: характеризация. Ожидаемые значения — `testdata/golden/eq-presets.json`.
 */

export type EqPreset = 'flat' | 'bass' | 'vocal' | 'treble';

export type EqValues = {
  preset: string;
  low: number;
  mid: number;
  high: number;
};

export const EQ_PRESETS: Record<EqPreset, EqValues> = {
  flat: {preset: 'flat', low: 0, mid: 0, high: 0},
  bass: {preset: 'bass', low: 9, mid: 0, high: 1},
  vocal: {preset: 'vocal', low: -2, mid: 7, high: 2},
  treble: {preset: 'treble', low: -1, mid: 1, high: 8},
};

export const EQ_MIN_DB = -12;
export const EQ_MAX_DB = 12;
export const EQ_STEP_DB = 3;

export function clampEq(value: number): number {
  return Math.min(EQ_MAX_DB, Math.max(EQ_MIN_DB, value));
}

/** Шаг ползунка полосы: `clampEq(base ± 3)` — как в обработчиках `Stepper`. */
export function eqStep(base: number, delta: number): number {
  return clampEq(base + delta);
}
