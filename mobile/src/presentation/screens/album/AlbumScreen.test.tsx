import React from 'react';
import {fireEvent, screen, waitFor} from '@testing-library/react-native';
import type {Album, Track} from '../../../domain/album/types';
import type {PlayerStoreState} from '../../../application/player/player-store';
import {renderWithServices} from '../../test-utils/renderWithServices';
import {createTestServices} from '../../test-utils/services';
import {AlbumScreen} from './AlbumScreen';

const album: Album = {id: 'album-1', title: 'Мой альбом', moodTag: 'фокус'};

const track1: Track = {
  path: '/a.m4a',
  title: 'Title 1',
  durationMs: 15000,
  eqPreset: 'flat',
  eqLow: 0,
  eqMid: 0,
  eqHigh: 0,
  trimStartMs: 0,
  trimEndMs: 0,
};

const track2: Track = {...track1, path: '/b.m4a', title: 'Title 2'};

async function renderScreen(state?: Partial<PlayerStoreState>) {
  const {store, services} = createTestServices();
  store.set({albums: [album]});
  if (state) {
    store.set(state);
  }
  await renderWithServices(
    <AlbumScreen
      albumId="album-1"
      onBack={() => {}}
      onAdd={() => {}}
      onSearch={() => {}}
      onOpenPlayer={() => {}}
      onPlayAlbum={() => {}}
      onPlayTrack={() => {}}
      onOpenTrack={() => {}}
    />,
    services,
  );
}

describe('AlbumScreen', () => {
  it('показывает название альбома', async () => {
    await renderScreen();

    expect(screen.getByText('Мой альбом')).toBeTruthy();
  });

  it('пустой альбом показывает подсказку', async () => {
    await renderScreen();

    expect(screen.getByText(/Альбом пуст/)).toBeTruthy();
  });

  it('альбом с треками показывает названия', async () => {
    await renderScreen({queue: [track1, track2]});

    expect(screen.getByText('Title 1')).toBeTruthy();
    expect(screen.getByText('Title 2')).toBeTruthy();
  });

  it('ошибка импорта видна как статус', async () => {
    await renderScreen({status: 'Ошибка IMPORT_FAILED: boom'});

    expect(screen.getByText(/Ошибка IMPORT_FAILED/)).toBeTruthy();
  });

  it('long-press выбирает трек и показывает действия', async () => {
    await renderScreen({queue: [track1, track2]});

    fireEvent(screen.getByRole('button', {name: 'Title 1'}), 'longPress');

    await waitFor(() => expect(screen.getByText(/Выбрано: 1/)).toBeTruthy());
    expect(screen.getByRole('button', {name: 'Удалить'})).toBeTruthy();
  });
});
