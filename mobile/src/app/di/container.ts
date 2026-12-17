import {open} from '@op-engineering/op-sqlite';
import {createMMKV} from 'react-native-mmkv';
import {createImportUseCases} from '../../application/import/import-use-cases';
import {createNoticeCenter} from '../../application/notices/notice-center';
import {createPlayerStore} from '../../application/player/player-store';
import {createPlayerUseCases} from '../../application/player/use-cases';
import {
  albumCoverPort,
  cookiePort,
  filesPort,
  importPort,
  playerPort,
  sharePort,
  waveformPort,
} from '../../infrastructure/native';
import {createAlbumRepository} from '../../infrastructure/storage/album-repository';
import type {AppServices} from '../providers';

/**
 * Composition root приложения (ARCHITECTURE P7): единственное место, где конкретные
 * адаптеры и хранилище связываются с use-case'ами. UI получает готовые сценарии и store.
 */

export const playerStore = createPlayerStore();

/** Album metadata — SQLite (op-sqlite); index/position — MMKV (ARCHITECTURE §8).
 *  Clean start (ADR-0009): a fresh database/MMKV namespace, so an in-place upgrade from the old
 *  flat-schema version cannot read or write with mismatched columns. */
const storage = createAlbumRepository(
  open({name: 'musichub-v2.db'}),
  createMMKV({id: 'musichub-v2'}),
);

export const playback = createPlayerUseCases({
  port: playerPort,
  store: playerStore,
  storage,
  files: filesPort,
  albumCover: albumCoverPort,
  waveform: waveformPort,
});

export const importer = createImportUseCases({
  store: playerStore,
  playback,
  importPort,
  sharePort,
  cookiePort,
});

export const notices = createNoticeCenter();

export const services: AppServices = {
  store: playerStore,
  playback,
  importer,
  notices,
};
