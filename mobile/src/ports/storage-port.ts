import type {Track} from '../domain/album/types';

/**
 * Порт хранилища альбома и быстрых ключей (ARCHITECTURE §8).
 *
 * Альбом — SQLite (op-sqlite), позиция/индекс — MMKV. Домен и UI не знают о конкретной реализации;
 * composition root подставляет репозиторий.
 */
export interface StoragePort {
  loadAlbum(): Promise<Track[]>;
  saveAlbum(tracks: Track[]): Promise<void>;
  loadIndex(): number;
  saveIndex(index: number): void;
  loadPosition(): number;
  savePosition(positionMs: number): void;
}
