import React, {createContext, useContext, useSyncExternalStore, type ReactNode} from 'react';
import type {ImportUseCases} from '../application/import/import-use-cases';
import type {PlayerStore, PlayerStoreState} from '../application/player/player-store';
import type {PlaybackUseCases} from '../application/player/use-cases';

/**
 * Провайдер сервисов приложения: presentation получает store и use-case'ы из контекста,
 * а не импортирует конкретный composition root. Это делает экраны тестируемыми с фейками.
 */

export type AppServices = {
  store: PlayerStore;
  playback: PlaybackUseCases;
  importer: ImportUseCases;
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
