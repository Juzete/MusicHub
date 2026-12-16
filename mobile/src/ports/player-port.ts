import type {Track} from '../domain/album/types';

/**
 * Порт плеера: единственное определение DTO на границе JS↔Kotlin (ARCHITECTURE P9).
 * Реализация — `infrastructure/native/player-adapter.ts`; фейк в тестах — любой объект этой формы.
 */

export type PlayerState = {
  index: number;
  title: string;
  isPlaying: boolean;
  positionMs: number;
  queueSize: number;
  trimStartMs?: number;
  trimEndMs?: number;
  effectiveDurationMs?: number;
};

export type EqState = {
  index: number;
  isCurrent: boolean;
  available: boolean;
  bands: number;
  preset: string;
  low: number;
  lowMid: number;
  mid: number;
  high: number;
};

export type TrimState = {
  index: number;
  startMs: number;
  endMs: number;
  durationMs: number;
  effectiveMs: number;
  isCurrent: boolean;
};

export type EqPatch = {
  preset?: string;
  low?: number;
  lowMid?: number;
  mid?: number;
  high?: number;
};
export type TrimPatch = {startMs?: number; endMs?: number};

/** `null` — восстанавливать нечего. */
export type Restored = {state: PlayerState; queue: Track[]} | null;

export interface PlayerPort {
  readonly available: boolean;
  setQueue(tracks: Track[]): Promise<PlayerState>;
  syncQueue(tracks: Track[]): Promise<PlayerState>;
  removeTrack(index: number): Promise<PlayerState>;
  /** `null`, если нативного модуля нет. */
  restore(): Promise<Restored>;
  play(): Promise<PlayerState>;
  pause(): Promise<PlayerState>;
  next(): Promise<PlayerState>;
  previous(): Promise<PlayerState>;
  seek(positionMs: number): Promise<PlayerState>;
  move(from: number, to: number): Promise<PlayerState>;
  /** `null`, если нативного модуля нет. */
  getState(): Promise<PlayerState | null>;
  getEq(index: number): Promise<EqState>;
  setEq(index: number, options: EqPatch): Promise<EqState>;
  getTrim(index: number): Promise<TrimState>;
  setTrim(index: number, options: TrimPatch): Promise<TrimState>;
  /** Selecting index/position after the album was loaded from storage. */
  restoreAt(index: number, positionMs: number): Promise<PlayerState>;
  /** Selects a queue entry and starts it once prepared (tap on a track). */
  playAt(index: number, positionMs: number): Promise<PlayerState>;
  /**
   * Входит в режим прослушивания редактора: трек можно слушать с любой точки и за пределами
   * текущего окна трима, окончание трима не переключает трек.
   */
  previewAt(index: number, positionMs: number): Promise<PlayerState>;
  /** Выходит из preview-режима и возвращает обычные правила трима. */
  endPreview(): Promise<PlayerState>;
  /**
   * Подписка на изменения состояния. До Фазы 5 адаптер опрашивает `getState()` внутри себя;
   * после — переключится на события натива без изменения этого контракта.
   * Возвращает функцию отписки.
   */
  subscribe(listener: (state: PlayerState) => void): () => void;
}
