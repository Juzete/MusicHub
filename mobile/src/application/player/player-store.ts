import type {Track} from '../../domain/album/types';
import type {CookieState} from '../../ports/import-port';
import type {EqState, PlayerState, TrimState} from '../../ports/player-port';

/**
 * Хранилище состояния приложения — единственный владелец доменных данных (ARCHITECTURE P1).
 * UI читает его через `useSyncExternalStore`, действия меняют через `set`.
 *
 * Пока живёт без внешней библиотеки: контракт намеренно минимальный, чтобы позже заменить
 * реализацию (zustand/redux) без изменения вызывающего кода.
 */

export const EMPTY_COOKIES: CookieState = {present: false, cookies: 0, hasTiktok: false};

export type PlayerStoreState = {
  status: string;
  album: Track[];
  player: PlayerState | null;
  busy: boolean;
  cookies: CookieState;
  editIndex: number | null;
  eq: EqState | null;
  trim: TrimState | null;
};

export type PlayerStore = {
  getState(): PlayerStoreState;
  subscribe(listener: () => void): () => void;
  set(patch: Partial<PlayerStoreState>): void;
};

export function createPlayerStore(): PlayerStore {
  let state: PlayerStoreState = {
    status: '',
    album: [],
    player: null,
    busy: false,
    cookies: EMPTY_COOKIES,
    editIndex: null,
    eq: null,
    trim: null,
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
