import type {Scalar} from '@op-engineering/op-sqlite';
import type {Track} from '../../domain/album/types';
import type {StoragePort} from '../../ports/storage-port';

/**
 * SQLite + MMKV repository behind `StoragePort`.
 *
 * The database and the key-value store are injected so the repository itself has no native imports
 * and is unit-testable with fakes; the composition root passes the real op-sqlite/MMKV instances.
 */

export type SqlValue = Scalar;

export type AlbumDatabase = {
  execute(sql: string, params?: SqlValue[]): Promise<{rows: Array<Record<string, SqlValue>>}>;
  executeBatch(commands: Array<[string] | [string, SqlValue[]]>): Promise<unknown>;
};

export type KeyValueStore = {
  getNumber(key: string): number | undefined;
  set(key: string, value: number): void;
};

const CREATE_TRACKS = `
CREATE TABLE IF NOT EXISTS tracks (
  position INTEGER PRIMARY KEY,
  path TEXT NOT NULL,
  title TEXT NOT NULL,
  duration_ms INTEGER NOT NULL,
  eq_preset TEXT NOT NULL,
  eq_low INTEGER NOT NULL,
  eq_mid INTEGER NOT NULL,
  eq_high INTEGER NOT NULL,
  trim_start_ms INTEGER NOT NULL,
  trim_end_ms INTEGER NOT NULL
)
`;

const INSERT_TRACK = `
INSERT INTO tracks
  (position, path, title, duration_ms, eq_preset, eq_low, eq_mid, eq_high, trim_start_ms, trim_end_ms)
VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`;

type TrackRow = {
  path: string;
  title: string;
  duration_ms: number;
  eq_preset: string;
  eq_low: number;
  eq_mid: number;
  eq_high: number;
  trim_start_ms: number;
  trim_end_ms: number;
};

function toTrack(row: TrackRow): Track {
  return {
    path: row.path,
    title: row.title,
    durationMs: row.duration_ms,
    eqPreset: row.eq_preset,
    eqLow: row.eq_low,
    eqMid: row.eq_mid,
    eqHigh: row.eq_high,
    trimStartMs: row.trim_start_ms,
    trimEndMs: row.trim_end_ms,
  };
}

export function createAlbumRepository(db: AlbumDatabase, kv: KeyValueStore): StoragePort {
  let schema: Promise<unknown> | null = null;

  const ensureSchema = () => {
    schema = schema ?? db.execute(CREATE_TRACKS);
    return schema;
  };

  return {
    async loadAlbum() {
      await ensureSchema();
      const result = await db.execute('SELECT * FROM tracks ORDER BY position ASC');
      return result.rows.map(row => toTrack(row as unknown as TrackRow));
    },

    async saveAlbum(tracks) {
      await ensureSchema();
      const commands: Array<[string] | [string, SqlValue[]]> = [['DELETE FROM tracks']];
      tracks.forEach((track, position) => {
        commands.push([
          INSERT_TRACK,
          [
            position,
            track.path,
            track.title,
            track.durationMs,
            track.eqPreset,
            track.eqLow,
            track.eqMid,
            track.eqHigh,
            track.trimStartMs ?? 0,
            track.trimEndMs ?? 0,
          ],
        ]);
      });
      await db.executeBatch(commands);
    },

    loadIndex: () => kv.getNumber('index') ?? 0,
    saveIndex: index => kv.set('index', index),
    loadPosition: () => kv.getNumber('position') ?? 0,
    savePosition: positionMs => kv.set('position', positionMs),
  };
}
