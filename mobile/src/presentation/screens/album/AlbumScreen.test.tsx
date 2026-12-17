import React from 'react';
import {fireEvent, screen, waitFor} from '@testing-library/react-native';
import type {Album, Track} from '../../../domain/album/types';
import type {PlayerStoreState} from '../../../application/player/player-store';
import type {PlaybackUseCases} from '../../../application/player/use-cases';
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
  eqLowMid: 0,
  eqMid: 0,
  eqHigh: 0,
  trimStartMs: 0,
  trimEndMs: 0,
};

const track2: Track = {...track1, path: '/b.m4a', title: 'Title 2'};

async function renderScreen(
  state?: Partial<PlayerStoreState>,
  playbackOverrides: Partial<PlaybackUseCases> = {},
  onBack: () => void = () => {},
) {
  const {store, services} = createTestServices();
  store.set({albums: [album]});
  if (state) {
    store.set(state);
  }
  services.playback = {...services.playback, ...playbackOverrides};
  await renderWithServices(
    <AlbumScreen
      albumId="album-1"
      onBack={onBack}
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

    expect(screen.getAllByText('Мой альбом').length).toBeGreaterThan(0);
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

  it('не выводит служебный статус под шапкой', async () => {
    await renderScreen({status: 'Ошибка IMPORT_FAILED: boom'});

    expect(screen.queryByText(/Ошибка IMPORT_FAILED/)).toBeNull();
  });

  it('long-press открывает шторку действий и не двигает список', async () => {
    await renderScreen({queue: [track1, track2]});

    fireEvent(screen.getByRole('button', {name: 'Title 1'}), 'longPress');

    await waitFor(() => expect(screen.getByRole('button', {name: 'Настроить трек'})).toBeTruthy());
    expect(screen.getByRole('button', {name: 'Переименовать'})).toBeTruthy();
    expect(screen.queryByText(/Выбрано: 1/)).toBeNull();
  });

  it('«Выбрать ещё» включает выбор в том же слоте шапки', async () => {
    await renderScreen({queue: [track1, track2]});

    fireEvent(screen.getByRole('button', {name: 'Title 1'}), 'longPress');
    await waitFor(() => expect(screen.getByRole('button', {name: 'Выбрать ещё'})).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', {name: 'Выбрать ещё'}));

    await waitFor(() => expect(screen.getByText('Выбрано: 1')).toBeTruthy());
    expect(screen.getByRole('button', {name: 'Настроить'})).toBeTruthy();
    expect(screen.getByRole('button', {name: 'Удалить'})).toBeTruthy();
  });

  it('переименовывает трек внутри шторки действий', async () => {
    const renameTrack = jest.fn(async () => true);
    await renderScreen({tracks: [track1], queue: [track1, track2]}, {renameTrack});

    await fireEvent(screen.getByRole('button', {name: 'Title 1'}), 'longPress');
    await waitFor(() => expect(screen.getByRole('button', {name: 'Переименовать'})).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', {name: 'Переименовать'}));
    await waitFor(() => expect(screen.getByText('Переименовать трек')).toBeTruthy());

    await fireEvent.changeText(screen.getByLabelText('Название трека'), '  Новое  ');
    await fireEvent.press(screen.getByRole('button', {name: 'Сохранить'}));

    await waitFor(() => expect(renameTrack).toHaveBeenCalledWith('/a.m4a', 'Новое'));
  });

  it('подтверждение удаления предлагает «из альбома» и «с устройства»', async () => {
    const removeTracks = jest.fn(async () => {});
    const deleteLibraryTracks = jest.fn(async () => {});
    await renderScreen({queue: [track1, track2]}, {removeTracks, deleteLibraryTracks});

    fireEvent(screen.getByRole('button', {name: 'Title 1'}), 'longPress');
    await waitFor(() => expect(screen.getByRole('button', {name: 'Удалить…'})).toBeTruthy());
    fireEvent.press(screen.getByRole('button', {name: 'Удалить…'}));

    await waitFor(() => expect(screen.getByText('Убрать из альбома')).toBeTruthy());
    fireEvent.press(screen.getByText('Убрать из альбома'));

    await waitFor(() => expect(removeTracks).toHaveBeenCalledWith([0]));
    expect(deleteLibraryTracks).not.toHaveBeenCalled();
  });

  it('меню альбома показывает переименование, обложку и удаление', async () => {
    await renderScreen();

    await fireEvent.press(screen.getByRole('button', {name: 'Действия с альбомом'}));

    await waitFor(() => expect(screen.getByRole('button', {name: 'Переименовать'})).toBeTruthy());
    expect(screen.getByRole('button', {name: 'Изменить обложку'})).toBeTruthy();
    expect(screen.getByRole('button', {name: 'Удалить альбом'})).toBeTruthy();
  });

  it('переименовывает альбом из меню', async () => {
    const renameAlbum = jest.fn(async () => true);
    await renderScreen({albums: [album]}, {renameAlbum});

    await fireEvent.press(screen.getByRole('button', {name: 'Действия с альбомом'}));
    await waitFor(() => expect(screen.getByRole('button', {name: 'Переименовать'})).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', {name: 'Переименовать'}));
    await waitFor(() => expect(screen.getByText('Переименовать альбом')).toBeTruthy());

    await fireEvent.changeText(screen.getByLabelText('Название альбома'), 'Новое имя');
    await fireEvent.press(screen.getByRole('button', {name: 'Сохранить'}));

    await waitFor(() => expect(renameAlbum).toHaveBeenCalledWith('album-1', 'Новое имя'));
  });

  it('меняет обложку альбома из меню', async () => {
    const changeAlbumCover = jest.fn(async () => true);
    await renderScreen({albums: [album]}, {changeAlbumCover});

    await fireEvent.press(screen.getByRole('button', {name: 'Действия с альбомом'}));
    await waitFor(() =>
      expect(screen.getByRole('button', {name: 'Изменить обложку'})).toBeTruthy(),
    );
    await fireEvent.press(screen.getByRole('button', {name: 'Изменить обложку'}));

    await waitFor(() => expect(changeAlbumCover).toHaveBeenCalledWith('album-1'));
  });

  it('удаляет альбом после подтверждения и возвращает на главную', async () => {
    const deleteAlbum = jest.fn(async () => true);
    const onBack = jest.fn();
    await renderScreen({albums: [album]}, {deleteAlbum}, onBack);

    await fireEvent.press(screen.getByRole('button', {name: 'Действия с альбомом'}));
    await waitFor(() => expect(screen.getByRole('button', {name: 'Удалить альбом'})).toBeTruthy());
    await fireEvent.press(screen.getByRole('button', {name: 'Удалить альбом'}));
    await waitFor(() => expect(screen.getByText('Удалить альбом?')).toBeTruthy());
    expect(screen.getByText(/Треки останутся в библиотеке/)).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', {name: 'Удалить альбом'}));

    await waitFor(() => expect(deleteAlbum).toHaveBeenCalledWith('album-1'));
    await waitFor(() => expect(onBack).toHaveBeenCalled());
  });

  it('«Удалить с устройства» удаляет треки из библиотеки', async () => {
    const deleteLibraryTracks = jest.fn(async () => {});
    await renderScreen({queue: [track1, track2]}, {deleteLibraryTracks});

    fireEvent(screen.getByRole('button', {name: 'Title 1'}), 'longPress');
    await waitFor(() => expect(screen.getByRole('button', {name: 'Удалить…'})).toBeTruthy());
    fireEvent.press(screen.getByRole('button', {name: 'Удалить…'}));

    await waitFor(() => expect(screen.getByText('Удалить с устройства')).toBeTruthy());
    fireEvent.press(screen.getByText('Удалить с устройства'));

    await waitFor(() => expect(deleteLibraryTracks).toHaveBeenCalledWith(['/a.m4a']));
  });
});
