import React from 'react';
import {fireEvent, screen, waitFor} from '@testing-library/react-native';
import type {Album, Track} from '../../../domain/album/types';
import type {PlayerStoreState} from '../../../application/player/player-store';
import type {PlaybackUseCases} from '../../../application/player/use-cases';
import {renderWithServices} from '../../test-utils/renderWithServices';
import {createTestServices} from '../../test-utils/services';
import {SearchScreen} from './SearchScreen';

const track: Track = {
  path: '/a.m4a',
  title: 'Title',
  durationMs: 15000,
  eqPreset: 'flat',
  eqLow: 0,
  eqLowMid: 0,
  eqMid: 0,
  eqHigh: 0,
  trimStartMs: 0,
  trimEndMs: 0,
  source: 'video',
};

const album: Album = {id: 'album-1', title: 'Драйв'};

const onPlayTrack = jest.fn();

async function renderScreen(
  state?: Partial<PlayerStoreState>,
  playbackOverrides: Partial<PlaybackUseCases> = {},
) {
  const {store, services} = createTestServices();
  if (state) {
    store.set(state);
  }
  services.playback = {...services.playback, ...playbackOverrides};
  await renderWithServices(
    <SearchScreen
      onBack={() => {}}
      onOpenAlbum={() => {}}
      onPlayTrack={onPlayTrack}
      onOpenPlayer={() => {}}
    />,
    services,
  );
  return {store, services};
}

beforeEach(() => {
  onPlayTrack.mockReset();
});

describe('SearchScreen', () => {
  it('пустой запрос показывает недавно добавленные', async () => {
    await renderScreen({tracks: [track]});

    expect(screen.getByText(/Недавно добавленные/)).toBeTruthy();
    expect(screen.getByText('Title')).toBeTruthy();
  });

  it('по запросу находит альбом', async () => {
    await renderScreen({tracks: [track], albums: [album], albumCounts: {'album-1': 1}});

    fireEvent.changeText(screen.getByLabelText('Поиск'), 'Драйв');

    await waitFor(() => expect(screen.getByText('Драйв')).toBeTruthy());
    expect(screen.getByText(/1 тр\./)).toBeTruthy();
  });

  it('без совпадений показывает сообщение', async () => {
    await renderScreen({tracks: [track]});

    fireEvent.changeText(screen.getByLabelText('Поиск'), 'zzz');

    await waitFor(() => expect(screen.getByText(/Ничего не нашлось/)).toBeTruthy());
  });

  it('тап по треку играет его, а не добавляет в альбом', async () => {
    await renderScreen({tracks: [track]});

    fireEvent.press(screen.getByText('Title'));

    expect(onPlayTrack).toHaveBeenCalledWith('/a.m4a');
  });

  it('long-press открывает шторку, «Выбрать ещё» включает выбор, «В альбом» открывает пикер', async () => {
    const add = jest.fn(async () => {});
    await renderScreen(
      {tracks: [track], albums: [album], albumCounts: {'album-1': 1}},
      {addTracksToAlbum: add},
    );

    fireEvent(screen.getByRole('button', {name: 'Title'}), 'longPress');
    await waitFor(() => expect(screen.getByRole('button', {name: 'Выбрать ещё'})).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', {name: 'Выбрать ещё'}));
    await waitFor(() => expect(screen.getByText('Выбрано: 1')).toBeTruthy());

    fireEvent.press(screen.getByRole('button', {name: 'В альбом'}));
    await waitFor(() => expect(screen.getByText(/Выберите альбом/)).toBeTruthy());
    fireEvent.press(screen.getByText('Драйв'));

    await waitFor(() => expect(add).toHaveBeenCalledWith(['/a.m4a'], 'album-1'));
  });

  it('long-press и «Переименовать» меняют название трека', async () => {
    const renameTrack = jest.fn(async () => true);
    await renderScreen({tracks: [track]}, {renameTrack});

    await fireEvent(screen.getByRole('button', {name: 'Title'}), 'longPress');
    await waitFor(() => expect(screen.getByRole('button', {name: 'Переименовать'})).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', {name: 'Переименовать'}));
    await waitFor(() => expect(screen.getByText('Переименовать трек')).toBeTruthy());

    await fireEvent.changeText(screen.getByLabelText('Название трека'), '  Новое  ');
    await fireEvent.press(screen.getByRole('button', {name: 'Сохранить'}));

    await waitFor(() => expect(renameTrack).toHaveBeenCalledWith('/a.m4a', 'Новое'));
  });

  it('long-press и «Удалить…» подтверждают удаление с устройства', async () => {
    const remove = jest.fn(async () => {});
    await renderScreen({tracks: [track]}, {deleteLibraryTracks: remove});

    fireEvent(screen.getByRole('button', {name: 'Title'}), 'longPress');
    await waitFor(() => expect(screen.getByRole('button', {name: 'Удалить…'})).toBeTruthy());
    fireEvent.press(screen.getByRole('button', {name: 'Удалить…'}));

    await waitFor(() => expect(screen.getByText('Удалить с устройства')).toBeTruthy());
    fireEvent.press(screen.getByRole('button', {name: 'Удалить с устройства'}));

    await waitFor(() => expect(remove).toHaveBeenCalledWith(['/a.m4a']));
  });
});
