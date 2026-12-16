import type {Album, Track} from '../../domain/album/types';
import {
  createAlbumRepository,
  type AlbumDatabase,
  type KeyValueStore,
  type SqlValue,
} from './album-repository';

const track: Track = {
  path: '/a.m4a',
  title: 'A',
  durationMs: 15000,
  eqPreset: 'flat',
  eqLow: 0,
  eqLowMid: 0,
  eqMid: 0,
  eqHigh: 0,
  trimStartMs: 0,
  trimEndMs: 0,
  source: 'video',
  sourceUrl: 'https://example.com/v/42',
  createdAtMs: 42,
};

function fakeDb(rows: Array<Record<string, SqlValue>> = []) {
  const executed: Array<{sql: string; params?: SqlValue[]}> = [];
  const batches: Array<Array<[string] | [string, SqlValue[]]>> = [];
  const db: AlbumDatabase = {
    execute: jest.fn(async (sql: string, params?: SqlValue[]) => {
      executed.push({sql, params});
      return {rows};
    }),
    executeBatch: jest.fn(async (commands: Array<[string] | [string, SqlValue[]]>) => {
      batches.push(commands);
      return {};
    }),
  };
  return {db, executed, batches};
}

function fakeKv() {
  const values = new Map<string, number | string>();
  const kv: KeyValueStore = {
    getNumber: key =>
      typeof values.get(key) === 'number' ? (values.get(key) as number) : undefined,
    getString: key =>
      typeof values.get(key) === 'string' ? (values.get(key) as string) : undefined,
    set: (key, value) => {
      values.set(key, value);
    },
  };
  return {kv, values};
}

describe('createAlbumRepository', () => {
  it('loadTracks maps sqlite rows to library tracks', async () => {
    const {db} = fakeDb([
      {
        path: '/a.m4a',
        title: 'A',
        duration_ms: 15000,
        eq_preset: 'bass',
        eq_low: 9,
        eq_low_mid: 6,
        eq_mid: 0,
        eq_high: 1,
        trim_start_ms: 1000,
        trim_end_ms: 9000,
        cover_path: null,
        cover_color: null,
        source: 'video',
        source_url: 'https://example.com/v/42',
        created_at_ms: 42,
      },
    ]);
    const repository = createAlbumRepository(db, fakeKv().kv);

    await expect(repository.loadTracks()).resolves.toEqual([
      {
        path: '/a.m4a',
        title: 'A',
        durationMs: 15000,
        eqPreset: 'bass',
        eqLow: 9,
        eqLowMid: 6,
        eqMid: 0,
        eqHigh: 1,
        trimStartMs: 1000,
        trimEndMs: 9000,
        source: 'video',
        sourceUrl: 'https://example.com/v/42',
        createdAtMs: 42,
      },
    ]);
  });

  it('saveTracks replaces the whole library in one batch', async () => {
    const {db, batches} = fakeDb();
    const repository = createAlbumRepository(db, fakeKv().kv);

    await repository.saveTracks([track]);

    const commands = batches[0];
    expect(commands[0]).toEqual(['DELETE FROM tracks']);
    expect(commands).toHaveLength(2);
    expect(commands[1]).toEqual([
      expect.stringContaining('INSERT OR REPLACE INTO tracks'),
      [
        '/a.m4a',
        'A',
        15000,
        'flat',
        0,
        0,
        0,
        0,
        0,
        0,
        null,
        null,
        'video',
        'https://example.com/v/42',
        42,
      ],
    ]);
  });

  it('добавляет колонку source_url в существующую таблицу tracks', async () => {
    const executed: string[] = [];
    const db: AlbumDatabase = {
      execute: jest.fn(async (sql: string) => {
        executed.push(sql);
        if (sql === 'PRAGMA table_info(tracks)') {
          return {rows: [{name: 'path'}, {name: 'title'}]};
        }
        return {rows: []};
      }),
      executeBatch: jest.fn(async () => ({})),
    };
    const repository = createAlbumRepository(db, fakeKv().kv);

    await repository.loadTracks();

    expect(executed).toContain('ALTER TABLE tracks ADD COLUMN source_url TEXT');
  });

  it('добавляет eq_low_mid и переносит старые значения для пресетов и custom', async () => {
    const executed: string[] = [];
    const db: AlbumDatabase = {
      execute: jest.fn(async (sql: string) => {
        executed.push(sql);
        if (sql === 'PRAGMA table_info(tracks)') {
          return {rows: [{name: 'path'}, {name: 'source_url'}]};
        }
        return {rows: []};
      }),
      executeBatch: jest.fn(async () => ({})),
    };
    const repository = createAlbumRepository(db, fakeKv().kv);

    await repository.loadTracks();

    expect(executed).toContain(
      'ALTER TABLE tracks ADD COLUMN eq_low_mid INTEGER NOT NULL DEFAULT 0',
    );
    expect(executed.some(sql => sql.includes('UPDATE tracks SET eq_low_mid'))).toBe(true);
  });

  it('не пытается добавить source_url, если колонка уже есть', async () => {
    const executed: string[] = [];
    const db: AlbumDatabase = {
      execute: jest.fn(async (sql: string) => {
        executed.push(sql);
        if (sql === 'PRAGMA table_info(tracks)') {
          return {rows: [{name: 'source_url'}]};
        }
        return {rows: []};
      }),
      executeBatch: jest.fn(async () => ({})),
    };
    const repository = createAlbumRepository(db, fakeKv().kv);

    await repository.loadTracks();

    expect(executed).not.toContain('ALTER TABLE tracks ADD COLUMN source_url TEXT');
  });

  it('loadAlbums maps sqlite rows to albums', async () => {
    const {db} = fakeDb([
      {
        id: 'album-1',
        title: 'Мой альбом',
        mood_tag: null,
        cover_path: null,
        cover_color: null,
        created_at_ms: 7,
      },
    ]);
    const repository = createAlbumRepository(db, fakeKv().kv);

    await expect(repository.loadAlbums()).resolves.toEqual([
      {id: 'album-1', title: 'Мой альбом', createdAtMs: 7},
    ]);
  });

  it('saveAlbum upserts album metadata', async () => {
    const {db, executed} = fakeDb();
    const repository = createAlbumRepository(db, fakeKv().kv);
    const album: Album = {id: 'album-1', title: 'Драйв', moodTag: 'бодро', createdAtMs: 7};

    await repository.saveAlbum(album);

    const upsert = executed.find(entry => entry.sql.includes('INSERT OR REPLACE INTO albums'));
    expect(upsert).toBeDefined();
    expect(upsert?.params).toEqual(['album-1', 'Драйв', 'бодро', null, null, 7]);
  });

  it('deleteAlbum removes membership and the album row in one batch', async () => {
    const {db, batches} = fakeDb();
    const repository = createAlbumRepository(db, fakeKv().kv);

    await repository.deleteAlbum('album-1');

    const commands = batches[0];
    expect(commands[0]).toEqual(['DELETE FROM album_tracks WHERE album_id = ?', ['album-1']]);
    expect(commands[1]).toEqual(['DELETE FROM albums WHERE id = ?', ['album-1']]);
  });

  it('loadAlbumTracks returns ordered paths', async () => {
    const {db} = fakeDb([{track_path: '/a.m4a'}, {track_path: '/b.m4a'}]);
    const repository = createAlbumRepository(db, fakeKv().kv);

    await expect(repository.loadAlbumTracks('album-1')).resolves.toEqual(['/a.m4a', '/b.m4a']);
  });

  it('loadAlbumCounts groups membership by album', async () => {
    const {db} = fakeDb([
      {album_id: 'album-1', tracks: 3},
      {album_id: 'album-2', tracks: 1},
    ]);
    const repository = createAlbumRepository(db, fakeKv().kv);

    await expect(repository.loadAlbumCounts()).resolves.toEqual({'album-1': 3, 'album-2': 1});
  });

  it('findTrackAlbum returns the album that holds a track', async () => {
    const {db} = fakeDb([{album_id: 'album-1'}]);
    const repository = createAlbumRepository(db, fakeKv().kv);

    await expect(repository.findTrackAlbum('/a.m4a')).resolves.toBe('album-1');
  });

  it('findTrackAlbum returns null for an orphan track', async () => {
    const {db} = fakeDb([]);
    const repository = createAlbumRepository(db, fakeKv().kv);

    await expect(repository.findTrackAlbum('/x')).resolves.toBeNull();
  });

  it('saveAlbumTracks replaces membership with positions', async () => {
    const {db, batches} = fakeDb();
    const repository = createAlbumRepository(db, fakeKv().kv);

    await repository.saveAlbumTracks('album-1', ['/a.m4a', '/b.m4a']);

    const commands = batches[0];
    expect(commands[0]).toEqual(['DELETE FROM album_tracks WHERE album_id = ?', ['album-1']]);
    expect(commands[1]).toEqual([
      'INSERT INTO album_tracks (album_id, track_path, position) VALUES (?, ?, ?)',
      ['album-1', '/a.m4a', 0],
    ]);
    expect(commands[2]).toEqual([
      'INSERT INTO album_tracks (album_id, track_path, position) VALUES (?, ?, ?)',
      ['album-1', '/b.m4a', 1],
    ]);
  });

  it('index/position/current album live in the key-value store, keyed by album', () => {
    const {kv, values} = fakeKv();
    const repository = createAlbumRepository(fakeDb().db, kv);

    repository.saveIndex('album-1', 2);
    repository.savePosition('album-1', 4880);
    repository.saveCurrentAlbumId('album-1');

    expect(repository.loadIndex('album-1')).toBe(2);
    expect(repository.loadPosition('album-1')).toBe(4880);
    expect(repository.loadCurrentAlbumId()).toBe('album-1');
    expect(values.get('index:album-1')).toBe(2);
    expect(values.get('position:album-1')).toBe(4880);
    expect(values.get('currentAlbumId')).toBe('album-1');
  });

  it('missing keys fall back to zero', () => {
    const repository = createAlbumRepository(fakeDb().db, fakeKv().kv);

    expect(repository.loadIndex('x')).toBe(0);
    expect(repository.loadPosition('x')).toBe(0);
    expect(repository.loadCurrentAlbumId()).toBeNull();
  });
});
