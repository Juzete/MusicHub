/**
 * Правила шага трима. Шаг уточнён с 5 с до 1 с (хвосты S1, 2026-12-08): 5 с — слишком грубо для
 * коротких видео. Нативный кламп (минимум 1000 мс, границы длительности) живёт в
 * `PlayerEngine.setTrim` и проверяется отдельно в Фазе 5.
 * Ожидаемые значения — `testdata/golden/trim-rules.json`.
 */

export const TRIM_STEP_MS = 1000;
export const MIN_TRIM_LENGTH_MS = 1000;
/** Точность перетаскивания маркеров waveform: 0,1 с. */
export const TRIM_HANDLE_STEP_MS = 100;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Позиция маркера начала: внутри [0, end − минимум] и на сетке 0,1 с. */
export function trimStartFromPosition(
  positionMs: number,
  endMs: number,
  durationMs: number,
  stepMs = TRIM_HANDLE_STEP_MS,
): number {
  const total = Math.max(0, durationMs);
  const minLength = Math.min(MIN_TRIM_LENGTH_MS, total);
  const maxStart = Math.max(0, Math.min(total, endMs) - minLength);
  const snapped = stepMs > 0 ? Math.round(positionMs / stepMs) * stepMs : positionMs;
  return clamp(snapped, 0, maxStart);
}

/** Позиция маркера конца: внутри [start + минимум, duration] и на сетке 0,1 с. */
export function trimEndFromPosition(
  positionMs: number,
  startMs: number,
  durationMs: number,
  stepMs = TRIM_HANDLE_STEP_MS,
): number {
  const total = Math.max(0, durationMs);
  const minLength = Math.min(MIN_TRIM_LENGTH_MS, total);
  const minEnd = Math.min(total, Math.max(0, startMs) + minLength);
  const snapped = stepMs > 0 ? Math.round(positionMs / stepMs) * stepMs : positionMs;
  return clamp(snapped, minEnd, total);
}

/** Доля ширины waveform → миллисекунды и обратно. */
export function ratioToMs(ratio: number, durationMs: number): number {
  return Math.round(clamp(ratio, 0, 1) * Math.max(0, durationMs));
}

export function msToRatio(ms: number, durationMs: number): number {
  if (durationMs <= 0) {
    return 0;
  }
  return clamp(ms / durationMs, 0, 1);
}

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
