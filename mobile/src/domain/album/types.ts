/**
 * Доменная модель трека.
 *
 * Фаза 0: точная копия текущего поведения `mobile/App.tsx` (тип `AlbumTrack` и фабрика
 * `newTrack`). Фаза 1 подключит модуль в `App.tsx` вместо инлайн-версии — до этого код
 * в `App.tsx` не меняется.
 *
 * Источник ожидаемых значений: `mobile/App.tsx:138-148`.
 */

export type Track = {
  path: string;
  title: string;
  durationMs: number;
  eqPreset: string;
  eqLow: number;
  eqMid: number;
  eqHigh: number;
  trimStartMs?: number;
  trimEndMs?: number;
};

export const newTrack = (path: string, title: string, durationMs: number): Track => ({
  path,
  title,
  durationMs,
  eqPreset: 'flat',
  eqLow: 0,
  eqMid: 0,
  eqHigh: 0,
  trimStartMs: 0,
  trimEndMs: 0,
});
