/**
 * Правила шага трима. Шаг уточнён с 5 с до 1 с (хвосты S1, 2026-12-08): 5 с — слишком грубо для
 * коротких видео. Нативный кламп (минимум 1000 мс, границы длительности) живёт в
 * `PlayerEngine.setTrim` и проверяется отдельно в Фазе 5.
 * Ожидаемые значения — `testdata/golden/trim-rules.json`.
 */

export const TRIM_STEP_MS = 1000;
export const MIN_TRIM_LENGTH_MS = 1000;

export function trimStepStartMinus(startMs: number): number {
  return Math.max(0, startMs - TRIM_STEP_MS);
}

export function trimStepStartPlus(startMs: number, endMs: number): number {
  return Math.min(endMs - MIN_TRIM_LENGTH_MS, startMs + TRIM_STEP_MS);
}

export function trimStepEndMinus(startMs: number, endMs: number): number {
  return Math.max(startMs + MIN_TRIM_LENGTH_MS, endMs - TRIM_STEP_MS);
}

export function trimStepEndPlus(endMs: number, durationMs: number): number {
  return Math.min(durationMs, endMs + TRIM_STEP_MS);
}

export function trimReset(durationMs: number): {startMs: number; endMs: number} {
  return {startMs: 0, endMs: durationMs};
}
