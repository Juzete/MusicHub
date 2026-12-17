import type {ImportUseCases} from '../../application/import/import-use-cases';
import {createNoticeCenter} from '../../application/notices/notice-center';
import {createPlayerStore, type PlayerStore} from '../../application/player/player-store';
import type {PlaybackUseCases} from '../../application/player/use-cases';
import type {AppServices} from '../../app/providers';

/**
 * Фейковые сервисы для RNTL-тестов экранов: состояние задаётся напрямую в store,
 * действия — безопасные no-op (экраны проверяются на отрисовку состояний).
 */

const playback: PlaybackUseCases = {
  addTrack: async () => 'added',
  renameTrack: async () => true,
  addLibraryTrackToAlbum: async () => null,
  addTracksToAlbum: async () => {},
  deleteLibraryTracks: async () => {},
  restore: async () => {},
  createAlbum: async () => 'album-test',
  renameAlbum: async () => true,
  changeAlbumCover: async () => true,
  deleteAlbum: async () => true,
  openAlbum: async () => {},
  playTrack: async () => null,
  playTrackAt: async () => {},
  playAlbum: async () => {},
  toggle: async () => {},
  next: async () => {},
  previous: async () => {},
  seek: async () => {},
  removeTrack: async () => {},
  removeTracks: async () => {},
  moveTrack: async () => {},
  openTrackEditor: () => {},
  closeTrackEditor: async () => {},
  previewTrackAt: async () => {},
  applyEq: async () => {},
  applyTrim: async () => {},
  attach: () => () => {},
};

const importer: ImportUseCases = {
  extractAndAdd: async () => {},
  resolveLink: async () => {},
  cancelImport: async () => {},
  attach: () => () => {},
  consumeShare: async () => {},
  completeShareImport: async () => {},
  cancelShareImport: () => {},
  loadCookieStatus: async () => {},
  readClipboard: async () => null,
  collectCookies: async () => {},
  clearCookies: async () => {},
  onPendingShare: () => () => {},
};

export function createTestServices(): {store: PlayerStore; services: AppServices} {
  const store = createPlayerStore();
  return {store, services: {store, playback, importer, notices: createNoticeCenter()}};
}
