import type {Track} from './types';

/**
 * Показывает, что реально будет играть, а не длину файла, если задан трим.
 *
 * Фаза 0: точная копия `mobile/App.tsx:151-160`. Поведение не меняется.
 * Ожидаемые значения зафиксированы в `testdata/golden/duration.json`.
 */
export function durationLabel(track: Track): string {
  const start = track.trimStartMs ?? 0;
  const end = track.trimEndMs ?? 0;
  const trimmed = start > 0 || (end > 0 && end < track.durationMs);
  const total = end > 0 ? end : track.durationMs;
  const effective = Math.max(0, total - start);
  return trimmed
    ? `${(effective / 1000).toFixed(1)} с из ${(track.durationMs / 1000).toFixed(1)}`
    : `${(effective / 1000).toFixed(1)} с`;
}

/** Фаза 0: копия `mobile/App.tsx:162`. */
export const seconds = (ms: number) => (ms / 1000).toFixed(1);
