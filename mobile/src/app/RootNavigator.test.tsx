import React from 'react';
import {fireEvent, screen, waitFor} from '@testing-library/react-native';
import type {ImportUseCases} from '../application/import/import-use-cases';
import {createNoticeCenter} from '../application/notices/notice-center';
import {createPlayerStore} from '../application/player/player-store';
import type {PlaybackUseCases} from '../application/player/use-cases';
import {renderWithServices} from '../presentation/test-utils/renderWithServices';
import type {AppServices} from './providers';
import {RootNavigator} from './RootNavigator';

function buildServices() {
  const store = createPlayerStore();
  const playback = {
    addTrack: jest.fn(),
    addLibraryTrackToAlbum: jest.fn(async () => null),
    addTracksToAlbum: jest.fn(),
    deleteLibraryTracks: jest.fn(),
    restore: jest.fn(async () => {}),
    createAlbum: jest.fn(),
    openAlbum: jest.fn(),
    playTrack: jest.fn(async () => null),
    playTrackAt: jest.fn(),
    playAlbum: jest.fn(),
    toggle: jest.fn(),
    next: jest.fn(),
    previous: jest.fn(),
    seek: jest.fn(),
    removeTrack: jest.fn(),
    removeTracks: jest.fn(),
    moveTrack: jest.fn(),
    openTrackEditor: jest.fn(),
    closeTrackEditor: jest.fn(),
    previewTrackAt: jest.fn(),
    applyEq: jest.fn(),
    applyTrim: jest.fn(),
    attach: jest.fn(() => () => {}),
  } as unknown as PlaybackUseCases;
  const importer = {
    extractAndAdd: jest.fn(),
    resolveLink: jest.fn(),
    cancelImport: jest.fn(async () => {}),
    attach: jest.fn(() => () => {}),
    consumeShare: jest.fn(async () => {}),
    completeShareImport: jest.fn(async () => {}),
    cancelShareImport: jest.fn(),
    loadCookieStatus: jest.fn(async () => {}),
    readClipboard: jest.fn(),
    collectCookies: jest.fn(),
    clearCookies: jest.fn(),
    onPendingShare: jest.fn(() => () => {}),
  } as unknown as ImportUseCases;
  const notices = createNoticeCenter();
  const services: AppServices = {store, playback, importer, notices};
  return {services, playback, importer};
}

describe('RootNavigator bootstrap', () => {
  it('восстанавливает альбом, подписывается и забирает pending share', async () => {
    const {services, playback, importer} = buildServices();

    await renderWithServices(<RootNavigator />, services);

    await waitFor(() => expect(playback.restore).toHaveBeenCalledTimes(1));
    expect(playback.attach).toHaveBeenCalledTimes(1);
    expect(importer.loadCookieStatus).toHaveBeenCalledTimes(1);
    expect(importer.consumeShare).toHaveBeenCalled();
  });

  it('показывает выбор альбома для пришедшего share', async () => {
    const {services, importer} = buildServices();
    services.store.set({
      albums: [{id: 'album-1', title: 'Драйв'}],
      albumCounts: {'album-1': 2},
      pendingShareImport: {kind: 'file', fileName: 'in.mp4', title: 'Title'},
    });

    await renderWithServices(<RootNavigator />, services);

    expect(screen.getByText('Куда добавить трек?')).toBeTruthy();
    expect(screen.getByText(/будет добавлен только в выбранный альбом/)).toBeTruthy();
    await fireEvent.press(screen.getAllByText('Драйв').at(-1)!);

    expect(importer.completeShareImport).toHaveBeenCalledWith('album-1');
  });

  it('закрытие выбора альбома отменяет отложенный share', async () => {
    const {services, importer} = buildServices();
    services.store.set({
      albums: [{id: 'album-1', title: 'Драйв'}],
      albumCounts: {'album-1': 2},
      pendingShareImport: {kind: 'link', value: 'https://youtube.com/x'},
    });

    await renderWithServices(<RootNavigator />, services);
    await fireEvent.press(screen.getByRole('button', {name: 'Готово'}));

    expect(importer.cancelShareImport).toHaveBeenCalled();
  });
});
