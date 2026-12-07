import type {Track} from '../../domain/album/types';
import type {
  EqPatch,
  EqState,
  PlayerPort,
  PlayerState,
  TrimPatch,
  TrimState,
} from '../../ports/player-port';
import type {StoragePort} from '../../ports/storage-port';
import {createPlayerStore} from './player-store';
import {createPlayerUseCases} from './use-cases';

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

const playerState: PlayerState = {
  index: 0,
  title: 'A',
  isPlaying: false,
  positionMs: 0,
  queueSize: 1,
};

const eq: EqState = {
  index: 0,
  isCurrent: true,
  available: true,
  bands: 3,
  preset: 'flat',
  low: 0,
  mid: 0,
  high: 0,
};

const trim: TrimState = {
  index: 0,
  startMs: 0,
  endMs: 15000,
  durationMs: 15000,
  effectiveMs: 15000,
  isCurrent: true,
};

function fakePort(overrides: Partial<PlayerPort> = {}): PlayerPort {
  const base: PlayerPort = {
    available: true,
    setQueue: jest.fn(async () => playerState),
    syncQueue: jest.fn(async () => playerState),
    removeTrack: jest.fn(async () => playerState),
    restore: jest.fn(async () => null),
    play: jest.fn(async () => playerState),
    pause: jest.fn(async () => playerState),
    next: jest.fn(async () => playerState),
    move: jest.fn(async () => playerState),
    getState: jest.fn(async () => playerState),
    getEq: jest.fn(async () => eq),
    setEq: jest.fn(async (_index: number, options: EqPatch) => ({
      ...eq,
      preset: options.preset ?? 'custom',
      ...options,
    })),
    getTrim: jest.fn(async () => trim),
    setTrim: jest.fn(async (_index: number, options: TrimPatch) => ({...trim, ...options})),
    restoreAt: jest.fn(async () => playerState),
    subscribe: jest.fn((_listener: (state: PlayerState) => void) => () => {}),
  };
  return {...base, ...overrides};
}

function fakeStorage(album: Track[] = [], initialIndex = 0, initialPosition = 0): StoragePort {
  let index = initialIndex;
  let position = initialPosition;
  return {
    loadAlbum: async () => album,
    saveAlbum: async () => {},
    loadIndex: () => index,
    saveIndex: value => {
      index = value;
    },
    loadPosition: () => position,
    savePosition: value => {
      position = value;
    },
  };
}

describe('createPlayerStore', () => {
  it('уведомляет подписчиков только при реальном изменении', () => {
    const store = createPlayerStore();
    const listener = jest.fn();
    store.subscribe(listener);

    store.set({status: 'a'});
    store.set({status: 'a'});
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.getState().status).toBe('a');
  });

  it('отписка снимает подписчика', () => {
    const store = createPlayerStore();
    const listener = jest.fn();
    const off = store.subscribe(listener);
    off();
    store.set({status: 'b'});
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('createPlayerUseCases', () => {
  it('addTrack обновляет альбом и синхронизирует нативную очередь', async () => {
    const store = createPlayerStore();
    const port = fakePort();
    const useCases = createPlayerUseCases({port, store, storage: fakeStorage()});

    await useCases.addTrack(track);

    expect(store.getState().album).toEqual([track]);
    expect(port.syncQueue).toHaveBeenCalledWith([track]);
  });

  it('removeTrack фильтрует альбом и закрывает редактор', async () => {
    const store = createPlayerStore();
    store.set({album: [track, {...track, path: '/b', title: 'B'}], editIndex: 0});
    const useCases = createPlayerUseCases({port: fakePort(), store, storage: fakeStorage()});

    await useCases.removeTrack(0);

    expect(store.getState().album).toEqual([{...track, path: '/b', title: 'B'}]);
    expect(store.getState().editIndex).toBeNull();
  });

  it('applyEq обновляет и eq, и трек в альбоме', async () => {
    const store = createPlayerStore();
    store.set({album: [track], editIndex: 0});
    const useCases = createPlayerUseCases({port: fakePort(), store, storage: fakeStorage()});

    await useCases.applyEq({preset: 'bass'});

    expect(store.getState().eq?.preset).toBe('bass');
    expect(store.getState().album[0].eqPreset).toBe('bass');
  });

  it('applyTrim обновляет окно трима и трек', async () => {
    const store = createPlayerStore();
    store.set({album: [track], editIndex: 0});
    const useCases = createPlayerUseCases({port: fakePort(), store, storage: fakeStorage()});

    await useCases.applyTrim({startMs: 5000, endMs: 10000});

    expect(store.getState().trim).toMatchObject({startMs: 5000, endMs: 10000});
    expect(store.getState().album[0]).toMatchObject({trimStartMs: 5000, trimEndMs: 10000});
  });

  it('restore загружает альбом из storage и отдаёт его в порт', async () => {
    const store = createPlayerStore();
    const port = fakePort();
    const useCases = createPlayerUseCases({
      port,
      store,
      storage: fakeStorage([track]),
    });

    await useCases.restore();

    expect(store.getState().album).toEqual([track]);
    expect(port.setQueue).toHaveBeenCalledWith([track]);
  });

  it('restore восстанавливает сохранённую позицию через restoreAt', async () => {
    const store = createPlayerStore();
    const port = fakePort();
    const useCases = createPlayerUseCases({
      port,
      store,
      storage: fakeStorage([track], 1, 2465),
    });

    await useCases.restore();

    expect(port.restoreAt).toHaveBeenCalledWith(1, 2465);
  });

  it('playAlbum на пустом альбоме не вызывает порт', async () => {
    const store = createPlayerStore();
    const port = fakePort();
    const useCases = createPlayerUseCases({port, store, storage: fakeStorage()});

    await useCases.playAlbum();

    expect(port.play).not.toHaveBeenCalled();
    expect(store.getState().status).toBe('Альбом пуст');
  });

  it('attach подписывается на порт и обновляет player', () => {
    const store = createPlayerStore();
    let emit: (state: PlayerState) => void = () => {};
    const port = fakePort({
      subscribe: jest.fn((listener: (state: PlayerState) => void) => {
        emit = listener;
        return () => {};
      }),
    });
    const useCases = createPlayerUseCases({port, store, storage: fakeStorage()});

    const off = useCases.attach();
    emit({...playerState, isPlaying: true});

    expect(store.getState().player?.isPlaying).toBe(true);
    off();
  });
});
