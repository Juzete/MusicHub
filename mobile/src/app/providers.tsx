import React, {
  createContext,
  useCallback,
  useContext,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import type {ImportUseCases} from '../application/import/import-use-cases';
import type {NoticeCenter, NoticeState} from '../application/notices/notice-center';
import type {PlayerStore, PlayerStoreState} from '../application/player/player-store';
import type {PlaybackUseCases} from '../application/player/use-cases';

/**
 * Контекст сервисов: UI получает стор и сценарии, а не конкретный composition root.
 * Селекторная подписка не даёт тику позиции перерисовывать весь экран.
 */

export type AppServices = {
  store: PlayerStore;
  playback: PlaybackUseCases;
  importer: ImportUseCases;
  notices: NoticeCenter;
};

const AppServicesContext = createContext<AppServices | null>(null);

export function AppServicesProvider({
  services,
  children,
}: {
  services: AppServices;
  children: ReactNode;
}) {
  return <AppServicesContext.Provider value={services}>{children}</AppServicesContext.Provider>;
}

export function useAppServices(): AppServices {
  const services = useContext(AppServicesContext);
  if (!services) {
    throw new Error('AppServicesProvider отсутствует в дереве');
  }
  return services;
}

export function useAppState(): PlayerStoreState {
  const {store} = useAppServices();
  return useSyncExternalStore(store.subscribe, store.getState, store.getState);
}

/**
 * Подписка на выбранный кусок состояния. Возвращаемое значение сохраняет идентичность, пока
 * `equal` считает его прежним, — иначе React ушёл бы в бесконечную перерисовку на объектах.
 */
export function useAppSelector<T>(
  selector: (state: PlayerStoreState) => T,
  equal: (a: T, b: T) => boolean = Object.is,
): T {
  const {store} = useAppServices();
  const selectorRef = useRef(selector);
  selectorRef.current = selector;
  const equalRef = useRef(equal);
  equalRef.current = equal;
  const cache = useRef<{has: boolean; value: T}>({has: false, value: undefined as T});

  const getSnapshot = useCallback(() => {
    const next = selectorRef.current(store.getState());
    const previous = cache.current;
    if (previous.has && equalRef.current(previous.value, next)) {
      return previous.value;
    }
    cache.current = {has: true, value: next};
    return next;
  }, [store]);

  return useSyncExternalStore(store.subscribe, getSnapshot, getSnapshot);
}

export const shallowEqual = <T extends Record<string, unknown>>(a: T, b: T): boolean => {
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) {
    return false;
  }
  return keys.every(key => Object.is(a[key], b[key]));
};

export function useNotices(): NoticeState {
  const {notices} = useAppServices();
  return useSyncExternalStore(notices.subscribe, notices.getState, notices.getState);
}
