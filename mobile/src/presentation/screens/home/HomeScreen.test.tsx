import React from 'react';
import {screen} from '@testing-library/react-native';
import type {Album} from '../../../domain/album/types';
import type {PlayerStoreState} from '../../../application/player/player-store';
import {renderWithServices} from '../../test-utils/renderWithServices';
import {createTestServices} from '../../test-utils/services';
import {HomeScreen} from './HomeScreen';

const album1: Album = {id: 'album-1', title: 'Драйв', moodTag: 'бодро'};
const album2: Album = {id: 'album-2', title: 'Тишина'};

async function renderScreen(state?: Partial<PlayerStoreState>) {
  const {store, services} = createTestServices();
  if (state) {
    store.set(state);
  }
  await renderWithServices(
    <HomeScreen
      onOpenAlbum={() => {}}
      onCreateAlbum={() => {}}
      onAddTrack={() => {}}
      onSearch={() => {}}
      onOpenPlayer={() => {}}
    />,
    services,
  );
}

describe('HomeScreen', () => {
  it('пустой список альбомов показывает подсказку', async () => {
    await renderScreen();

    expect(screen.getByText(/Нет альбомов/)).toBeTruthy();
  });

  it('показывает плитки альбомов с названием и числом треков', async () => {
    await renderScreen({
      albums: [album1, album2],
      albumCounts: {'album-1': 3, 'album-2': 0},
    });

    expect(screen.getByText('Драйв')).toBeTruthy();
    expect(screen.getByText('Тишина')).toBeTruthy();
    expect(screen.getByText(/3 тр\./)).toBeTruthy();
  });

  it('не выводит служебный статус под заголовком', async () => {
    await renderScreen({status: 'Ошибка IMPORT_FAILED: boom'});

    expect(screen.queryByText(/Ошибка IMPORT_FAILED/)).toBeNull();
  });
});
