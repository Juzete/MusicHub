/**
 * Доменная модель трека и альбома (ADR-0009).
 *
 * Библиотека треков + альбомы-плейлисты: трек — глобальная сущность, альбом ссылается на треки по
 * `path`. Играющий натив получает только playback-поля; `coverPath`/`coverColor`/`source`/
 * `createdAtMs` живут на JS-стороне и не пересекают мост JS↔Kotlin.
 */

export type Track = {
  path: string;
  title: string;
  durationMs: number;
  eqPreset: string;
  eqLow: number;
  eqLowMid: number;
  eqMid: number;
  eqHigh: number;
  trimStartMs?: number;
  trimEndMs?: number;
  coverPath?: string;
  coverColor?: string;
  source?: 'audio-file' | 'video';
  /** Исходная ссылка импорта — идентичность для защиты от повторного добавления. */
  sourceUrl?: string;
  createdAtMs?: number;
};

export type Album = {
  id: string;
  title: string;
  moodTag?: string;
  coverPath?: string;
  coverColor?: string;
  createdAtMs?: number;
};

export const newTrack = (path: string, title: string, durationMs: number): Track => ({
  path,
  title,
  durationMs,
  eqPreset: 'flat',
  eqLow: 0,
  eqLowMid: 0,
  eqMid: 0,
  eqHigh: 0,
  trimStartMs: 0,
  trimEndMs: 0,
});

export const newAlbum = (id: string, title: string, moodTag?: string): Album => ({
  id,
  title,
  moodTag,
});
