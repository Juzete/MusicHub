import type {Album, Track} from '../../domain/album/types';
import type {CookieState} from '../../ports/import-port';
import type {EqState, PlayerState, TrimState} from '../../ports/player-port';

/**
 * Хранилище состояния приложения — единственный владелец доменных данных (ARCHITECTURE P1).
 * UI читает его через `useSyncExternalStore`, действия меняют через `set`.
 *
 * `tracks` — библиотека треков; `albums` — альбомы; `queue` — упорядоченные треки открытого альбома
 * (проекция нативной очереди). Пока живёт без внешней библиотеки: контракт намеренно минимальный.
 */

export const EMPTY_COOKIES: CookieState = {present: false, cookies: 0, hasTiktok: false};

export type WaveformState = {
  path: string;
  peaks: number[];
  loading: boolean;
  error: boolean;
};

/** Общий share ещё не импортирован: сначала пользователь выбирает альбом назначения. */
export type PendingShareImport =
  | {kind: 'file'; fileName: string; title: string}
  | {kind: 'link'; value: string};

export type PlayerStoreState = {
  status: string;
  tracks: Track[];
  albums: Album[];
  albumCounts: Record<string, number>;
  currentAlbumId: string | null;
  /** Альбом, который сейчас загружен в нативный плеер (может отличаться от просматриваемого). */
  playingAlbumId: string | null;
  /** Треки, реально загруженные в нативный плеер (альбом или одиночный трек). */
  playingTracks: Track[];
  queue: Track[];
  player: PlayerState | null;
  busy: boolean;
  /** 0..1 во время длинного импорта; `null` — прогресс не идёт. */
  importProgress: number | null;
  /** Фаза импорта: `download`, `extract`; `null` — импорт не идёт. */
  importPhase: string | null;
  cookies: CookieState;
  editIndex: number | null;
  eq: EqState | null;
  trim: TrimState | null;
  /** Пики трека для waveform в редакторе; грузятся асинхронно при открытии. */
  waveform: WaveformState | null;
  /** Индекс трека, который сейчас слушается в preview-режиме редактора. */
  previewIndex: number | null;
  /** Payload из «Поделиться», ждущий выбора альбома. */
  pendingShareImport: PendingShareImport | null;
};

export type PlayerStore = {
  getState(): PlayerStoreState;
  subscribe(listener: () => void): () => void;
  set(patch: Partial<PlayerStoreState>): void;
};

export function createPlayerStore(): PlayerStore {
  let state: PlayerStoreState = {
    status: '',
    tracks: [],
    albums: [],
    albumCounts: {},
    currentAlbumId: null,
    playingAlbumId: null,
    playingTracks: [],
    queue: [],
    player: null,
    busy: false,
    importProgress: null,
    importPhase: null,
    cookies: EMPTY_COOKIES,
    editIndex: null,
    eq: null,
    trim: null,
    waveform: null,
    previewIndex: null,
    pendingShareImport: null,
  };

  const listeners = new Set<() => void>();

  const getState = () => state;

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  const set = (patch: Partial<PlayerStoreState>) => {
    let changed = false;
    for (const key of Object.keys(patch) as (keyof PlayerStoreState)[]) {
      if (!Object.is(state[key], patch[key])) {
        changed = true;
        break;
      }
    }
    if (!changed) {
      return;
    }
    state = {...state, ...patch};
    listeners.forEach(listener => listener());
  };

  return {getState, subscribe, set};
}
