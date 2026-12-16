/**
 * Пресеты эквалайзера и кламп.
 *
 * Значения пресетов — из `PlayerEngine.kt` (нативный источник правды); после расширения до
 * четырёх полос старые low/mid/high сохранены, добавлена полоса lowMid (250 Гц).
 * Ожидаемые значения — `testdata/golden/eq-presets.json`.
 */

import type {EqBandValues} from './bands';

export type EqPreset = 'flat' | 'bass' | 'vocal' | 'treble';

export type EqValues = EqBandValues & {preset: string};

export const EQ_PRESETS: Record<EqPreset, EqValues> = {
  flat: {preset: 'flat', low: 0, lowMid: 0, mid: 0, high: 0},
  bass: {preset: 'bass', low: 9, lowMid: 6, mid: 0, high: 1},
  vocal: {preset: 'vocal', low: -2, lowMid: 2, mid: 7, high: 2},
  treble: {preset: 'treble', low: -1, lowMid: 0, mid: 1, high: 8},
};

export const EQ_MIN_DB = -12;
export const EQ_MAX_DB = 12;
export const EQ_STEP_DB = 1;

export function clampEq(value: number): number {
  return Math.min(EQ_MAX_DB, Math.max(EQ_MIN_DB, value));
}

/** Шаг ползунка полосы: `clampEq(base ± 1)`; контракт с UI и нативом. */
export function eqStep(base: number, delta: number): number {
  return clampEq(base + delta);
}
