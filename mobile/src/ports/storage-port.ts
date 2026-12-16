import type {Album, Track} from '../domain/album/types';

/**
 * Порт хранилища библиотеки и альбомов (ARCHITECTURE §8, ADR-0009).
 *
 * Треки и альбомы — SQLite (op-sqlite); позиция/индекс/текущий альбом — MMKV, по одному ключу на
 * альбом. Домен и UI не знают о реализации; composition root подставляет репозиторий.
 */
export interface StoragePort {
  // Библиотека треков — глобальные сущности.
  loadTracks(): Promise<Track[]>;
  saveTracks(tracks: Track[]): Promise<void>;

  // Альбомы и их упорядоченные ссылки на треки.
  loadAlbums(): Promise<Album[]>;
  saveAlbum(album: Album): Promise<void>;
  /** Удаляет альбом и его членство; треки библиотеки и их файлы остаются. */
  deleteAlbum(albumId: string): Promise<void>;
  loadAlbumTracks(albumId: string): Promise<string[]>;
  saveAlbumTracks(albumId: string, orderedPaths: string[]): Promise<void>;
  loadAlbumCounts(): Promise<Record<string, number>>;
  findTrackAlbum(trackPath: string): Promise<string | null>;

  // Текущий альбом и позиция воспроизведения per-album.
  loadCurrentAlbumId(): string | null;
  saveCurrentAlbumId(albumId: string): void;
  loadIndex(albumId: string): number;
  saveIndex(albumId: string, index: number): void;
  loadPosition(albumId: string): number;
  savePosition(albumId: string, positionMs: number): void;
}
