import type {Scalar} from '@op-engineering/op-sqlite';
import type {Album, Track} from '../../domain/album/types';
import type {StoragePort} from '../../ports/storage-port';

/**
 * SQLite + MMKV repository behind `StoragePort` (ADR-0009).
 *
 * Три таблицы: `tracks` (библиотека), `albums`, `album_tracks` (упорядоченное членство). Быстрые
 * ключи MMKV — `index:<albumId>`, `position:<albumId>`, `currentAlbumId`. БД и KV внедряются,
 * поэтому репозиторий тестируется фейками без нативных зависимостей.
 */

export type SqlValue = Scalar;

export type AlbumDatabase = {
  execute(sql: string, params?: SqlValue[]): Promise<{rows: Array<Record<string, SqlValue>>}>;
  executeBatch(commands: Array<[string] | [string, SqlValue[]]>): Promise<unknown>;
};

export type KeyValueStore = {
  getNumber(key: string): number | undefined;
  getString(key: string): string | undefined;
  set(key: string, value: number | string): void;
};

const CREATE_TRACKS = `
CREATE TABLE IF NOT EXISTS tracks (
  path TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  duration_ms INTEGER NOT NULL,
  eq_preset TEXT NOT NULL,
  eq_low INTEGER NOT NULL,
  eq_low_mid INTEGER NOT NULL,
  eq_mid INTEGER NOT NULL,
  eq_high INTEGER NOT NULL,
  trim_start_ms INTEGER NOT NULL,
  trim_end_ms INTEGER NOT NULL,
  cover_path TEXT,
  cover_color TEXT,
  source TEXT,
  source_url TEXT,
  created_at_ms INTEGER NOT NULL DEFAULT 0
)
`;

const CREATE_ALBUMS = `
CREATE TABLE IF NOT EXISTS albums (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  mood_tag TEXT,
  cover_path TEXT,
  cover_color TEXT,
  created_at_ms INTEGER NOT NULL DEFAULT 0
)
`;

const CREATE_ALBUM_TRACKS = `
CREATE TABLE IF NOT EXISTS album_tracks (
  album_id TEXT NOT NULL,
  track_path TEXT NOT NULL,
  position INTEGER NOT NULL,
  PRIMARY KEY (album_id, track_path)
)
`;

const INSERT_TRACK = `
INSERT OR REPLACE INTO tracks
  (path, title, duration_ms, eq_preset, eq_low, eq_low_mid, eq_mid, eq_high, trim_start_ms,
   trim_end_ms, cover_path, cover_color, source, source_url, created_at_ms)
VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`;

const UPSERT_ALBUM = `
INSERT OR REPLACE INTO albums (id, title, mood_tag, cover_path, cover_color, created_at_ms)
VALUES (?, ?, ?, ?, ?, ?)
`;

type TrackRow = {
  path: string;
  title: string;
  duration_ms: number;
  eq_preset: string;
  eq_low: number;
  eq_low_mid: number;
  eq_mid: number;
  eq_high: number;
  trim_start_ms: number;
  trim_end_ms: number;
  cover_path: string | null;
  cover_color: string | null;
  source: string | null;
  source_url: string | null;
  created_at_ms: number;
};

type AlbumRow = {
  id: string;
  title: string;
  mood_tag: string | null;
  cover_path: string | null;
  cover_color: string | null;
  created_at_ms: number;
};

function sourceOf(value: string | null): Track['source'] {
  return value === 'audio-file' || value === 'video' ? value : undefined;
}

function toTrack(row: TrackRow): Track {
  return {
    path: row.path,
    title: row.title,
    durationMs: row.duration_ms,
    eqPreset: row.eq_preset,
    eqLow: row.eq_low,
    eqLowMid: row.eq_low_mid,
    eqMid: row.eq_mid,
    eqHigh: row.eq_high,
    trimStartMs: row.trim_start_ms,
    trimEndMs: row.trim_end_ms,
    coverPath: row.cover_path ?? undefined,
    coverColor: row.cover_color ?? undefined,
    source: sourceOf(row.source),
    sourceUrl: row.source_url ?? undefined,
    createdAtMs: row.created_at_ms,
  };
}

function toAlbum(row: AlbumRow): Album {
  return {
    id: row.id,
    title: row.title,
    moodTag: row.mood_tag ?? undefined,
    coverPath: row.cover_path ?? undefined,
    coverColor: row.cover_color ?? undefined,
    createdAtMs: row.created_at_ms,
  };
}

export function createAlbumRepository(db: AlbumDatabase, kv: KeyValueStore): StoragePort {
  let schema: Promise<unknown> | null = null;

  const ensureSchema = () => {
    schema =
      schema ??
      Promise.all([
        db.execute(CREATE_TRACKS),
        db.execute(CREATE_ALBUMS),
        db.execute(CREATE_ALBUM_TRACKS),
      ])
        .then(async () => {
          // Existing installs have the old `tracks` table: add the new column in place instead of
          // dropping the library. `CREATE TABLE IF NOT EXISTS` does not alter an existing table.
          const columns = await db.execute('PRAGMA table_info(tracks)');
          const names = new Set(columns.rows.map(row => String(row.name)));
          if (!names.has('source_url')) {
            await db.execute('ALTER TABLE tracks ADD COLUMN source_url TEXT');
          }
          if (!names.has('eq_low_mid')) {
            await db.execute('ALTER TABLE tracks ADD COLUMN eq_low_mid INTEGER NOT NULL DEFAULT 0');
            // 4-band model: old low controlled both ~60 and ~230 Hz. Custom tracks keep that low
            // value in the new 250 Hz band; known presets get their new preset value.
            await db.execute(`
              UPDATE tracks SET eq_low_mid = CASE eq_preset
                WHEN 'bass' THEN 6
                WHEN 'vocal' THEN 2
                WHEN 'flat' THEN 0
                WHEN 'treble' THEN 0
                ELSE eq_low
              END
            `);
          }
        })
        .then(() => undefined);
    return schema;
  };

  const indexKey = (albumId: string) => `index:${albumId}`;
  const positionKey = (albumId: string) => `position:${albumId}`;

  return {
    async loadTracks() {
      await ensureSchema();
      const result = await db.execute('SELECT * FROM tracks');
      return result.rows.map(row => toTrack(row as unknown as TrackRow));
    },

    async saveTracks(tracks) {
      await ensureSchema();
      const commands: Array<[string] | [string, SqlValue[]]> = [['DELETE FROM tracks']];
      tracks.forEach(track => {
        commands.push([
          INSERT_TRACK,
          [
            track.path,
            track.title,
            track.durationMs,
            track.eqPreset,
            track.eqLow,
            track.eqLowMid,
            track.eqMid,
            track.eqHigh,
            track.trimStartMs ?? 0,
            track.trimEndMs ?? 0,
            track.coverPath ?? null,
            track.coverColor ?? null,
            track.source ?? null,
            track.sourceUrl ?? null,
            track.createdAtMs ?? 0,
          ],
        ]);
      });
      await db.executeBatch(commands);
    },

    async loadAlbums() {
      await ensureSchema();
      const result = await db.execute('SELECT * FROM albums ORDER BY created_at_ms ASC');
      return result.rows.map(row => toAlbum(row as unknown as AlbumRow));
    },

    async saveAlbum(album) {
      await ensureSchema();
      await db.execute(UPSERT_ALBUM, [
        album.id,
        album.title,
        album.moodTag ?? null,
        album.coverPath ?? null,
        album.coverColor ?? null,
        album.createdAtMs ?? 0,
      ]);
    },

    async deleteAlbum(albumId) {
      await ensureSchema();
      await db.executeBatch([
        ['DELETE FROM album_tracks WHERE album_id = ?', [albumId]],
        ['DELETE FROM albums WHERE id = ?', [albumId]],
      ]);
    },

    async loadAlbumTracks(albumId) {
      await ensureSchema();
      const result = await db.execute(
        'SELECT track_path FROM album_tracks WHERE album_id = ? ORDER BY position ASC',
        [albumId],
      );
      return result.rows.map(row => String(row.track_path));
    },

    async saveAlbumTracks(albumId, orderedPaths) {
      await ensureSchema();
      const commands: Array<[string] | [string, SqlValue[]]> = [
        ['DELETE FROM album_tracks WHERE album_id = ?', [albumId]],
      ];
      orderedPaths.forEach((path, position) => {
        commands.push([
          'INSERT INTO album_tracks (album_id, track_path, position) VALUES (?, ?, ?)',
          [albumId, path, position],
        ]);
      });
      await db.executeBatch(commands);
    },

    async loadAlbumCounts() {
      await ensureSchema();
      const result = await db.execute(
        'SELECT album_id, COUNT(*) AS tracks FROM album_tracks GROUP BY album_id',
      );
      const counts: Record<string, number> = {};
      result.rows.forEach(row => {
        counts[String(row.album_id)] = Number(row.tracks);
      });
      return counts;
    },

    async findTrackAlbum(trackPath) {
      await ensureSchema();
      const result = await db.execute(
        'SELECT album_id FROM album_tracks WHERE track_path = ? LIMIT 1',
        [trackPath],
      );
      const row = result.rows[0];
      return row ? String(row.album_id) : null;
    },

    loadCurrentAlbumId: () => kv.getString('currentAlbumId') ?? null,
    saveCurrentAlbumId: albumId => kv.set('currentAlbumId', albumId),
    loadIndex: albumId => kv.getNumber(indexKey(albumId)) ?? 0,
    saveIndex: (albumId, index) => kv.set(indexKey(albumId), index),
    loadPosition: albumId => kv.getNumber(positionKey(albumId)) ?? 0,
    savePosition: (albumId, positionMs) => kv.set(positionKey(albumId), positionMs),
  };
}
