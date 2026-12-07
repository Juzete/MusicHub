import type {Track} from '../../domain/album/types';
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
  eqMid: 0,
  eqHigh: 0,
  trimStartMs: 0,
  trimEndMs: 0,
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
  const values = new Map<string, number>();
  const kv: KeyValueStore = {
    getNumber: key => values.get(key),
    set: (key, value) => {
      values.set(key, value);
    },
  };
  return {kv, values};
}

describe('createAlbumRepository', () => {
  it('loadAlbum maps sqlite rows to tracks', async () => {
    const {db} = fakeDb([
      {
        position: 0,
        path: '/a.m4a',
        title: 'A',
        duration_ms: 15000,
        eq_preset: 'bass',
        eq_low: 9,
        eq_mid: 0,
        eq_high: 1,
        trim_start_ms: 1000,
        trim_end_ms: 9000,
      },
    ]);
    const repository = createAlbumRepository(db, fakeKv().kv);

    await expect(repository.loadAlbum()).resolves.toEqual([
      {
        path: '/a.m4a',
        title: 'A',
        durationMs: 15000,
        eqPreset: 'bass',
        eqLow: 9,
        eqMid: 0,
        eqHigh: 1,
        trimStartMs: 1000,
        trimEndMs: 9000,
      },
    ]);
  });

  it('saveAlbum replaces the whole table in one batch', async () => {
    const {db, batches} = fakeDb();
    const repository = createAlbumRepository(db, fakeKv().kv);

    await repository.saveAlbum([track]);

    const commands = batches[0];
    expect(commands[0]).toEqual(['DELETE FROM tracks']);
    expect(commands).toHaveLength(2);
    expect(commands[1]).toEqual([
      expect.stringContaining('INSERT INTO tracks'),
      [0, '/a.m4a', 'A', 15000, 'flat', 0, 0, 0, 0, 0],
    ]);
  });

  it('index and position live in the key-value store', () => {
    const {kv, values} = fakeKv();
    const repository = createAlbumRepository(fakeDb().db, kv);

    repository.saveIndex(2);
    repository.savePosition(4880);

    expect(repository.loadIndex()).toBe(2);
    expect(repository.loadPosition()).toBe(4880);
    expect(values.get('index')).toBe(2);
    expect(values.get('position')).toBe(4880);
  });

  it('missing keys fall back to zero', () => {
    const repository = createAlbumRepository(fakeDb().db, fakeKv().kv);

    expect(repository.loadIndex()).toBe(0);
    expect(repository.loadPosition()).toBe(0);
  });
});
