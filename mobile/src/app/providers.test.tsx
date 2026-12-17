import React from 'react';
import {act, render, waitFor} from '@testing-library/react-native';
import {Text} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {AppServicesProvider, useAppSelector} from './providers';
import {createTestServices} from '../presentation/test-utils/services';
import {safeAreaMetrics} from '../presentation/test-utils/renderWithServices';
import type {Album} from '../domain/album/types';
import type {PlayerState} from '../ports/player-port';

const album: Album = {id: 'a', title: 'Альбом'};
const player: PlayerState = {
  index: 0,
  title: 'Трек',
  isPlaying: true,
  positionMs: 0,
  queueSize: 1,
};

describe('useAppSelector', () => {
  it('тик позиции не перерисовывает подписчика, который его не читает', async () => {
    const {store, services} = createTestServices();
    store.set({albums: [album]});
    let renders = 0;
    function AlbumsOnly() {
      renders += 1;
      const albums = useAppSelector(state => state.albums);
      return <Text>{albums.map(item => item.title).join(',')}</Text>;
    }

    await render(
      <SafeAreaProvider initialMetrics={safeAreaMetrics}>
        <AppServicesProvider services={services}>
          <AlbumsOnly />
        </AppServicesProvider>
      </SafeAreaProvider>,
    );
    const before = renders;

    await act(async () => {
      store.set({player});
      store.set({player: {...player, positionMs: 1500}});
    });

    await waitFor(() => expect(store.getState().player?.positionMs).toBe(1500));
    expect(renders).toBe(before);
  });
});
