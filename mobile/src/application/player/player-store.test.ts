import type {Album, Track} from '../../domain/album/types';
import type {AlbumCoverPort} from '../../ports/album-cover-port';
import type {
  EqPatch,
  EqState,
  PlayerPort,
  PlayerState,
  TrimPatch,
  TrimState,
} from '../../ports/player-port';
import type {StoragePort} from '../../ports/storage-port';
import type {WaveformPort} from '../../ports/waveform-port';
import {createPlayerStore} from './player-store';
import {createPlayerUseCases} from './use-cases';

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
};

const album: Album = {id: 'album-1', title: 'Мой альбом'};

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
  bands: 4,
  preset: 'flat',
  low: 0,
  lowMid: 0,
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
    previous: jest.fn(async () => playerState),
    seek: jest.fn(async (_positionMs: number) => playerState),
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
    playAt: jest.fn(async (_index: number, _positionMs: number) => playerState),
    previewAt: jest.fn(async (_index: number, _positionMs: number) => playerState),
    endPreview: jest.fn(async () => playerState),
    subscribe: jest.fn((_listener: (state: PlayerState) => void) => () => {}),
  };
  return {...base, ...overrides};
}

function fakeStorage(overrides: Partial<StoragePort> = {}): StoragePort {
  const base: StoragePort = {
    loadTracks: async () => [],
    saveTracks: async () => {},
    loadAlbums: async () => [],
    saveAlbum: async () => {},
    deleteAlbum: async () => {},
    loadAlbumTracks: async () => [],
    saveAlbumTracks: async () => {},
    loadAlbumCounts: async () => ({}),
    findTrackAlbum: async () => null,
    loadCurrentAlbumId: () => null,
    saveCurrentAlbumId: () => {},
    loadIndex: () => 0,
    saveIndex: () => {},
    loadPosition: () => 0,
    savePosition: () => {},
  };
  return {...base, ...overrides};
}

function fakeWaveform(overrides: Partial<WaveformPort> = {}): WaveformPort {
  return {
    available: true,
    peaks: jest.fn(async () => [0.1, 0.5, 1]),
    ...overrides,
  };
}

function fakeAlbumCover(overrides: Partial<AlbumCoverPort> = {}): AlbumCoverPort {
  return {
    available: true,
    pick: jest.fn(async () => ({
      path: '/covers/album-cover-album-1-2.jpg',
      color: '#112233',
    })),
    ...overrides,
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
  it('openAlbum загружает треки, но не трогает нативный плеер', async () => {
    const store = createPlayerStore();
    store.set({tracks: [track], albums: [album]});
    const port = fakePort();
    const useCases = createPlayerUseCases({
      port,
      store,
      storage: fakeStorage({loadAlbumTracks: async () => [track.path]}),
    });

    await useCases.openAlbum('album-1');

    expect(store.getState().currentAlbumId).toBe('album-1');
    expect(store.getState().queue).toEqual([track]);
    expect(port.setQueue).not.toHaveBeenCalled();
  });

  it('addTrack синхронизирует очередь, если просматриваемый альбом играет', async () => {
    const store = createPlayerStore();
    store.set({albums: [album], currentAlbumId: 'album-1', playingAlbumId: 'album-1'});
    const port = fakePort();
    const useCases = createPlayerUseCases({port, store, storage: fakeStorage()});

    await useCases.addTrack(track);

    expect(store.getState().queue).toEqual([track]);
    expect(store.getState().albumCounts['album-1']).toBe(1);
    expect(port.syncQueue).toHaveBeenCalledWith([track]);
  });

  it('addTrack без воспроизведения не трогает нативную очередь', async () => {
    const store = createPlayerStore();
    store.set({albums: [album], currentAlbumId: 'album-1'});
    const port = fakePort();
    const useCases = createPlayerUseCases({port, store, storage: fakeStorage()});

    await useCases.addTrack(track);

    expect(store.getState().queue).toEqual([track]);
    expect(port.syncQueue).not.toHaveBeenCalled();
  });

  it('addTrack не дублирует трек с тем же путём', async () => {
    const store = createPlayerStore();
    store.set({tracks: [track], albums: [album], currentAlbumId: 'album-1', queue: [track]});
    const saveAlbumTracks = jest.fn(async () => {});
    const useCases = createPlayerUseCases({
      port: fakePort(),
      store,
      storage: fakeStorage({
        loadAlbumTracks: async () => ['/a.m4a'],
        saveAlbumTracks,
      }),
    });

    await expect(useCases.addTrack(track)).resolves.toBe('duplicate');

    expect(store.getState().tracks).toEqual([track]);
    expect(store.getState().queue).toEqual([track]);
    expect(saveAlbumTracks).not.toHaveBeenCalled();
  });

  it('addTrack с выбранным альбомом не меняет открытую очередь', async () => {
    const store = createPlayerStore();
    const other: Album = {id: 'album-2', title: 'Второй'};
    store.set({
      albums: [album, other],
      albumCounts: {'album-1': 0, 'album-2': 0},
      currentAlbumId: 'album-1',
    });
    const port = fakePort();
    const saveAlbumTracks = jest.fn(async () => {});
    const useCases = createPlayerUseCases({
      port,
      store,
      storage: fakeStorage({saveAlbumTracks}),
    });

    await useCases.addTrack(track, 'album-2');

    expect(saveAlbumTracks).toHaveBeenCalledWith('album-2', ['/a.m4a']);
    expect(store.getState().tracks).toEqual([track]);
    expect(store.getState().albumCounts['album-2']).toBe(1);
    expect(store.getState().currentAlbumId).toBe('album-1');
    expect(store.getState().queue).toEqual([]);
    expect(port.syncQueue).not.toHaveBeenCalled();
  });

  it('addTrack в другой играющий альбом синхронизирует его, не меняя просмотр', async () => {
    const store = createPlayerStore();
    const other: Album = {id: 'album-2', title: 'Второй'};
    store.set({
      albums: [album, other],
      currentAlbumId: 'album-1',
      playingAlbumId: 'album-2',
      queue: [],
    });
    const port = fakePort();
    const useCases = createPlayerUseCases({port, store, storage: fakeStorage()});

    await useCases.addTrack(track, 'album-2');

    expect(port.syncQueue).toHaveBeenCalledWith([track]);
    expect(store.getState().playingTracks).toEqual([track]);
    expect(store.getState().queue).toEqual([]);
    expect(store.getState().currentAlbumId).toBe('album-1');
  });

  it('renameTrack обновляет библиотеку, очередь, плеер и синхронизирует натив', async () => {
    const store = createPlayerStore();
    const second: Track = {...track, path: '/b.m4a', title: 'B'};
    const playerAtSecond: PlayerState = {...playerState, index: 1, title: 'B'};
    store.set({
      tracks: [track, second],
      albums: [album],
      currentAlbumId: 'album-1',
      playingAlbumId: 'album-1',
      queue: [track, second],
      playingTracks: [track, second],
      player: playerAtSecond,
    });
    const saveTracks = jest.fn(async (_tracks: Track[]) => {});
    const syncQueue = jest.fn(async (tracks: Track[]) => ({
      ...playerAtSecond,
      title: tracks[1].title,
    }));
    const port = fakePort({syncQueue});
    const useCases = createPlayerUseCases({
      port,
      store,
      storage: fakeStorage({saveTracks}),
    });

    await expect(useCases.renameTrack('/b.m4a', '  Новое имя  ')).resolves.toBe(true);

    expect(store.getState().tracks[1].title).toBe('Новое имя');
    expect(store.getState().queue[1].title).toBe('Новое имя');
    expect(store.getState().playingTracks[1].title).toBe('Новое имя');
    expect(store.getState().player?.title).toBe('Новое имя');
    expect(store.getState().status).toBe('Переименовано: Новое имя');
    expect(saveTracks).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({path: '/b.m4a', title: 'Новое имя'})]),
    );
    expect(syncQueue).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({path: '/b.m4a', title: 'Новое имя'})]),
    );
  });

  it('renameTrack без воспроизведения не трогает нативную очередь', async () => {
    const store = createPlayerStore();
    store.set({
      tracks: [track],
      albums: [album],
      currentAlbumId: 'album-1',
      queue: [track],
      playingTracks: [],
    });
    const port = fakePort();
    const useCases = createPlayerUseCases({port, store, storage: fakeStorage()});

    await expect(useCases.renameTrack('/a.m4a', 'Новое имя')).resolves.toBe(true);

    expect(store.getState().tracks[0].title).toBe('Новое имя');
    expect(store.getState().queue[0].title).toBe('Новое имя');
    expect(port.syncQueue).not.toHaveBeenCalled();
  });

  it('renameTrack разрешает одинаковые названия у разных треков', async () => {
    const store = createPlayerStore();
    const second: Track = {...track, path: '/b.m4a', title: 'B'};
    store.set({tracks: [track, second]});
    const useCases = createPlayerUseCases({
      port: fakePort(),
      store,
      storage: fakeStorage(),
    });

    await useCases.renameTrack('/a.m4a', 'B');

    expect(store.getState().tracks.map(item => item.title)).toEqual(['B', 'B']);
    expect(store.getState().tracks.map(item => item.path)).toEqual(['/a.m4a', '/b.m4a']);
  });

  it('renameTrack не принимает пустое название и неизвестный путь', async () => {
    const store = createPlayerStore();
    store.set({tracks: [track]});
    const saveTracks = jest.fn(async () => {});
    const useCases = createPlayerUseCases({
      port: fakePort(),
      store,
      storage: fakeStorage({saveTracks}),
    });

    await expect(useCases.renameTrack('/a.m4a', '   ')).resolves.toBe(false);
    await expect(useCases.renameTrack('/missing.m4a', 'Имя')).resolves.toBe(false);
    expect(store.getState().tracks[0].title).toBe('A');
    expect(saveTracks).not.toHaveBeenCalled();
  });

  it('createAlbum добавляет альбом, делает его текущим и открывает пустым', async () => {
    const store = createPlayerStore();
    const port = fakePort();
    const useCases = createPlayerUseCases({port, store, storage: fakeStorage()});

    await useCases.createAlbum('Драйв', 'бодро');

    expect(store.getState().albums).toHaveLength(1);
    expect(store.getState().albums[0]).toMatchObject({title: 'Драйв', moodTag: 'бодро'});
    expect(store.getState().currentAlbumId).toBe(store.getState().albums[0].id);
    expect(store.getState().queue).toEqual([]);
    expect(port.setQueue).not.toHaveBeenCalled();
  });

  it('renameAlbum меняет название и сохраняет альбом', async () => {
    const store = createPlayerStore();
    store.set({albums: [album]});
    const saveAlbum = jest.fn(async (_album: Album) => {});
    const useCases = createPlayerUseCases({
      port: fakePort(),
      store,
      storage: fakeStorage({saveAlbum}),
    });

    await expect(useCases.renameAlbum('album-1', '  Новое имя  ')).resolves.toBe(true);

    expect(store.getState().albums[0].title).toBe('Новое имя');
    expect(store.getState().status).toBe('Альбом переименован: Новое имя');
    expect(saveAlbum).toHaveBeenCalledWith(
      expect.objectContaining({id: 'album-1', title: 'Новое имя'}),
    );
  });

  it('renameAlbum отклоняет пустое название и неизвестный альбом', async () => {
    const store = createPlayerStore();
    store.set({albums: [album]});
    const saveAlbum = jest.fn(async () => {});
    const useCases = createPlayerUseCases({
      port: fakePort(),
      store,
      storage: fakeStorage({saveAlbum}),
    });

    await expect(useCases.renameAlbum('album-1', '   ')).resolves.toBe(false);
    await expect(useCases.renameAlbum('missing', 'Имя')).resolves.toBe(false);
    expect(store.getState().albums[0].title).toBe('Мой альбом');
    expect(saveAlbum).not.toHaveBeenCalled();
  });

  it('changeAlbumCover сохраняет выбранную обложку и убирает старый файл', async () => {
    const store = createPlayerStore();
    store.set({
      albums: [
        {
          ...album,
          coverPath: '/covers/album-cover-album-1-1.jpg',
          coverColor: '#000000',
        },
      ],
    });
    const saveAlbum = jest.fn(async (_album: Album) => {});
    const files = {delete: jest.fn(async (_paths: string[]) => {})};
    const useCases = createPlayerUseCases({
      port: fakePort(),
      store,
      storage: fakeStorage({saveAlbum}),
      files,
      albumCover: fakeAlbumCover(),
    });

    await expect(useCases.changeAlbumCover('album-1')).resolves.toBe(true);

    expect(store.getState().albums[0].coverPath).toBe('/covers/album-cover-album-1-2.jpg');
    expect(store.getState().albums[0].coverColor).toBe('#112233');
    expect(store.getState().status).toBe('Обложка обновлена');
    expect(saveAlbum).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'album-1',
        coverPath: '/covers/album-cover-album-1-2.jpg',
        coverColor: '#112233',
      }),
    );
    expect(files.delete).toHaveBeenCalledWith(['/covers/album-cover-album-1-1.jpg']);
  });

  it('changeAlbumCover при отмене выбора ничего не меняет', async () => {
    const store = createPlayerStore();
    store.set({albums: [album]});
    const saveAlbum = jest.fn(async () => {});
    const useCases = createPlayerUseCases({
      port: fakePort(),
      store,
      storage: fakeStorage({saveAlbum}),
      albumCover: fakeAlbumCover({pick: jest.fn(async () => null)}),
    });

    await expect(useCases.changeAlbumCover('album-1')).resolves.toBe(false);
    expect(store.getState().albums[0]).toEqual(album);
    expect(saveAlbum).not.toHaveBeenCalled();
  });

  it('deleteAlbum убирает альбом, его членство и собственную обложку, не трогая треки', async () => {
    const store = createPlayerStore();
    const other: Album = {id: 'album-2', title: 'Другой'};
    store.set({
      tracks: [track],
      albums: [{...album, coverPath: '/covers/album-cover-album-1-7.jpg'}, other],
      albumCounts: {'album-1': 1, 'album-2': 0},
      currentAlbumId: 'album-1',
      playingAlbumId: 'album-1',
      queue: [track],
      playingTracks: [track],
    });
    const deleteAlbum = jest.fn(async (_albumId: string) => {});
    const files = {delete: jest.fn(async (_paths: string[]) => {})};
    const port = fakePort();
    const useCases = createPlayerUseCases({
      port,
      store,
      storage: fakeStorage({
        deleteAlbum,
        loadAlbumTracks: async albumId => (albumId === 'album-2' ? [track.path] : []),
      }),
      files,
    });

    await expect(useCases.deleteAlbum('album-1')).resolves.toBe(true);

    expect(deleteAlbum).toHaveBeenCalledWith('album-1');
    expect(store.getState().albums).toEqual([other]);
    expect(store.getState().albumCounts).toEqual({'album-2': 0});
    expect(store.getState().tracks).toEqual([track]);
    expect(store.getState().currentAlbumId).toBe('album-2');
    expect(store.getState().queue).toEqual([track]);
    expect(store.getState().playingAlbumId).toBeNull();
    expect(store.getState().playingTracks).toEqual([]);
    expect(port.setQueue).toHaveBeenCalledWith([]);
    expect(files.delete).toHaveBeenCalledWith(['/covers/album-cover-album-1-7.jpg']);
  });

  it('deleteAlbum последнего альбома оставляет пустое состояние', async () => {
    const store = createPlayerStore();
    store.set({
      albums: [album],
      albumCounts: {'album-1': 1},
      currentAlbumId: 'album-1',
      queue: [track],
    });
    const useCases = createPlayerUseCases({
      port: fakePort(),
      store,
      storage: fakeStorage({
        deleteAlbum: async () => {},
        loadAlbumTracks: async () => [track.path],
      }),
    });

    await useCases.deleteAlbum('album-1');

    expect(store.getState().albums).toEqual([]);
    expect(store.getState().currentAlbumId).toBeNull();
    expect(store.getState().queue).toEqual([]);
  });

  it('restore без альбомов не создаёт альбом сам', async () => {
    const store = createPlayerStore();
    const port = fakePort();
    const useCases = createPlayerUseCases({
      port,
      store,
      storage: fakeStorage({
        loadAlbums: async () => [],
        loadTracks: async () => [track],
      }),
    });

    await useCases.restore();

    expect(store.getState().albums).toEqual([]);
    expect(store.getState().tracks).toEqual([track]);
    expect(store.getState().currentAlbumId).toBeNull();
    expect(port.setQueue).toHaveBeenCalledWith([]);
  });

  it('playAlbum грузит просматриваемый альбом в плеер и играет', async () => {
    const store = createPlayerStore();
    store.set({albums: [album], currentAlbumId: 'album-1', queue: [track]});
    const port = fakePort();
    const useCases = createPlayerUseCases({port, store, storage: fakeStorage()});

    await useCases.playAlbum();

    expect(store.getState().playingAlbumId).toBe('album-1');
    expect(port.setQueue).toHaveBeenCalledWith([track]);
    expect(port.playAt).toHaveBeenCalledWith(0, 0);
  });

  it('playAlbum на пустом альбоме не вызывает порт', async () => {
    const store = createPlayerStore();
    store.set({albums: [album], currentAlbumId: 'album-1', queue: []});
    const port = fakePort();
    const useCases = createPlayerUseCases({port, store, storage: fakeStorage()});

    await useCases.playAlbum();

    expect(port.play).not.toHaveBeenCalled();
    expect(store.getState().status).toBe('Альбом пуст');
  });

  it('playTrackAt из другого альбома грузит очередь и играет с индекса', async () => {
    const store = createPlayerStore();
    const second: Track = {...track, path: '/b.m4a', title: 'B'};
    store.set({
      tracks: [track, second],
      albums: [album],
      currentAlbumId: 'album-1',
      queue: [track, second],
    });
    const port = fakePort();
    const useCases = createPlayerUseCases({port, store, storage: fakeStorage()});

    await useCases.playTrackAt(1);

    expect(store.getState().playingAlbumId).toBe('album-1');
    expect(port.setQueue).toHaveBeenCalledWith([track, second]);
    expect(port.playAt).toHaveBeenCalledWith(1, 0);
  });

  it('restore загружает библиотеку и альбомы и открывает текущий альбом', async () => {
    const store = createPlayerStore();
    const port = fakePort();
    const useCases = createPlayerUseCases({
      port,
      store,
      storage: fakeStorage({
        loadAlbums: async () => [album],
        loadTracks: async () => [track],
        loadAlbumTracks: async () => [track.path],
        loadCurrentAlbumId: () => 'album-1',
      }),
    });

    await useCases.restore();

    expect(store.getState().albums).toEqual([album]);
    expect(store.getState().tracks).toEqual([track]);
    expect(store.getState().queue).toEqual([track]);
    expect(store.getState().playingAlbumId).toBe('album-1');
    expect(port.setQueue).toHaveBeenCalledWith([track]);
  });

  it('restore восстанавливает сохранённую позицию через restoreAt', async () => {
    const store = createPlayerStore();
    const port = fakePort();
    const useCases = createPlayerUseCases({
      port,
      store,
      storage: fakeStorage({
        loadAlbums: async () => [album],
        loadTracks: async () => [track],
        loadAlbumTracks: async () => [track.path],
        loadCurrentAlbumId: () => 'album-1',
        loadIndex: () => 1,
        loadPosition: () => 2465,
      }),
    });

    await useCases.restore();

    expect(port.restoreAt).toHaveBeenCalledWith(1, 2465);
  });

  it('позиция читается до setQueue и не затирается событием', async () => {
    const store = createPlayerStore();
    let savedIndex = 1;
    let savedPosition = 2465;
    let emit: (state: PlayerState) => void = () => {};
    const port = fakePort({
      setQueue: jest.fn(async () => {
        // The native emits a state with index/position 0 right after replacing the queue.
        emit({...playerState, index: 0, positionMs: 0});
        return playerState;
      }),
      subscribe: jest.fn((listener: (state: PlayerState) => void) => {
        emit = listener;
        return () => {};
      }),
    });
    const storage = fakeStorage({
      loadAlbums: async () => [album],
      loadTracks: async () => [track],
      loadAlbumTracks: async () => [track.path],
      loadCurrentAlbumId: () => 'album-1',
      loadIndex: () => savedIndex,
      saveIndex: (_albumId: string, value: number) => {
        savedIndex = value;
      },
      loadPosition: () => savedPosition,
      savePosition: (_albumId: string, value: number) => {
        savedPosition = value;
      },
    });
    const useCases = createPlayerUseCases({port, store, storage});

    const off = useCases.attach();
    await useCases.restore();

    expect(port.restoreAt).toHaveBeenCalledWith(1, 2465);
    off();
  });

  it('removeTrack убирает трек из альбома и синхронизирует нативную очередь', async () => {
    const store = createPlayerStore();
    const second: Track = {...track, path: '/b.m4a', title: 'B'};
    store.set({
      tracks: [track, second],
      albums: [album],
      currentAlbumId: 'album-1',
      playingAlbumId: 'album-1',
      queue: [track, second],
      editIndex: 0,
    });
    const port = fakePort();
    const useCases = createPlayerUseCases({port, store, storage: fakeStorage()});

    await useCases.removeTrack(0);

    expect(store.getState().queue).toEqual([second]);
    expect(store.getState().tracks).toEqual([track, second]);
    expect(store.getState().editIndex).toBeNull();
    expect(port.removeTrack).toHaveBeenCalledWith(0);
  });

  it('removeTracks удаляет несколько треков, не трогая библиотеку', async () => {
    const store = createPlayerStore();
    const b: Track = {...track, path: '/b.m4a', title: 'B'};
    const c: Track = {...track, path: '/c.m4a', title: 'C'};
    store.set({
      tracks: [track, b, c],
      albums: [album],
      currentAlbumId: 'album-1',
      playingAlbumId: 'album-1',
      queue: [track, b, c],
    });
    const port = fakePort();
    const useCases = createPlayerUseCases({port, store, storage: fakeStorage()});

    await useCases.removeTracks([0, 2]);

    expect(store.getState().queue).toEqual([b]);
    expect(store.getState().tracks).toEqual([track, b, c]);
    expect(port.removeTrack).toHaveBeenCalledTimes(2);
  });

  it('moveTrack переставляет очередь и двигает нативную очередь, если альбом играет', async () => {
    const store = createPlayerStore();
    const a = track;
    const b: Track = {...track, path: '/b.m4a', title: 'B'};
    const c: Track = {...track, path: '/c.m4a', title: 'C'};
    store.set({
      tracks: [a, b, c],
      albums: [album],
      currentAlbumId: 'album-1',
      playingAlbumId: 'album-1',
      queue: [a, b, c],
    });
    const port = fakePort();
    const saveAlbumTracks = jest.fn(async (_albumId: string, _paths: string[]) => {});
    const useCases = createPlayerUseCases({port, store, storage: fakeStorage({saveAlbumTracks})});

    await useCases.moveTrack(0, 2);

    expect(store.getState().queue.map(item => item.path)).toEqual(['/b.m4a', '/c.m4a', '/a.m4a']);
    expect(saveAlbumTracks).toHaveBeenCalledWith('album-1', ['/b.m4a', '/c.m4a', '/a.m4a']);
    expect(port.move).toHaveBeenCalledWith(0, 2);
  });

  it('openTrackEditor читает EQ и трим из Track, не вызывая натив', () => {
    const store = createPlayerStore();
    store.set({
      tracks: [track],
      albums: [album],
      currentAlbumId: 'album-1',
      playingAlbumId: 'album-1',
      queue: [track],
      player: playerState,
    });
    const port = fakePort();
    const useCases = createPlayerUseCases({port, store, storage: fakeStorage()});

    useCases.openTrackEditor(0);

    expect(store.getState().eq?.preset).toBe('flat');
    expect(store.getState().trim?.endMs).toBe(15000);
    expect(port.getEq).not.toHaveBeenCalled();
    expect(port.getTrim).not.toHaveBeenCalled();
  });

  it('applyEq обновляет трек и в очереди, и в библиотеке по path', async () => {
    const store = createPlayerStore();
    store.set({
      tracks: [track],
      albums: [album],
      currentAlbumId: 'album-1',
      queue: [track],
      editIndex: 0,
    });
    const useCases = createPlayerUseCases({port: fakePort(), store, storage: fakeStorage()});

    await useCases.applyEq({preset: 'bass'});

    expect(store.getState().eq?.preset).toBe('bass');
    expect(store.getState().queue[0].eqPreset).toBe('bass');
    expect(store.getState().tracks[0].eqPreset).toBe('bass');
  });

  it('applyEq поддерживает lowMid и откладывает запись до фиксации', async () => {
    const store = createPlayerStore();
    store.set({
      tracks: [track],
      albums: [album],
      currentAlbumId: 'album-1',
      playingAlbumId: 'album-1',
      queue: [track],
      playingTracks: [track],
      player: {...playerState, index: 0},
      editIndex: 0,
    });
    const saveTracks = jest.fn(async (_tracks: Track[]) => {});
    const port = fakePort();
    const useCases = createPlayerUseCases({
      port,
      store,
      storage: fakeStorage({saveTracks}),
    });

    await useCases.applyEq({lowMid: 5}, {commit: false});

    expect(store.getState().eq?.lowMid).toBe(5);
    expect(store.getState().queue[0].eqLowMid).toBe(5);
    expect(store.getState().tracks[0].eqLowMid).toBe(5);
    expect(store.getState().playingTracks[0].eqLowMid).toBe(5);
    expect(saveTracks).not.toHaveBeenCalled();
    expect(port.setEq).toHaveBeenCalledWith(0, {low: 0, lowMid: 5, mid: 0, high: 0});

    await useCases.applyEq({lowMid: 5});

    expect(saveTracks).toHaveBeenCalledWith(
      expect.arrayContaining([expect.objectContaining({path: '/a.m4a', eqLowMid: 5})]),
    );
  });

  it('openTrackEditor загружает waveform и кэширует его', async () => {
    const store = createPlayerStore();
    store.set({queue: [track], tracks: [track]});
    const waveform = fakeWaveform();
    const useCases = createPlayerUseCases({
      port: fakePort(),
      store,
      storage: fakeStorage(),
      waveform,
    });

    useCases.openTrackEditor(0);
    expect(store.getState().waveform?.loading).toBe(true);
    await Promise.resolve();
    await Promise.resolve();
    expect(store.getState().waveform).toEqual({
      path: '/a.m4a',
      peaks: [0.1, 0.5, 1],
      loading: false,
      error: false,
    });

    useCases.openTrackEditor(0);
    expect(waveform.peaks).toHaveBeenCalledTimes(1);
    expect(store.getState().waveform?.peaks).toEqual([0.1, 0.5, 1]);
  });

  it('previewTrackAt загружает альбом в плеер и включает preview', async () => {
    const store = createPlayerStore();
    store.set({
      tracks: [track],
      albums: [album],
      currentAlbumId: 'album-1',
      queue: [track],
    });
    const port = fakePort();
    const useCases = createPlayerUseCases({port, store, storage: fakeStorage()});

    await useCases.previewTrackAt(0, 4000);

    expect(port.setQueue).toHaveBeenCalledWith([track]);
    expect(port.previewAt).toHaveBeenCalledWith(0, 4000);
    expect(store.getState().previewIndex).toBe(0);
    expect(store.getState().playingAlbumId).toBe('album-1');
  });

  it('closeTrackEditor завершает preview и очищает waveform', async () => {
    const store = createPlayerStore();
    store.set({
      queue: [track],
      editIndex: 0,
      previewIndex: 0,
      waveform: {path: track.path, peaks: [0.5], loading: false, error: false},
    });
    const port = fakePort();
    const useCases = createPlayerUseCases({port, store, storage: fakeStorage()});

    await useCases.closeTrackEditor();

    expect(port.endPreview).toHaveBeenCalled();
    expect(store.getState().editIndex).toBeNull();
    expect(store.getState().previewIndex).toBeNull();
    expect(store.getState().waveform).toBeNull();
  });

  it('applyTrim обновляет окно трима в очереди и библиотеке', async () => {
    const store = createPlayerStore();
    store.set({
      tracks: [track],
      albums: [album],
      currentAlbumId: 'album-1',
      queue: [track],
      editIndex: 0,
    });
    const useCases = createPlayerUseCases({port: fakePort(), store, storage: fakeStorage()});

    await useCases.applyTrim({startMs: 5000, endMs: 10000});

    expect(store.getState().trim).toMatchObject({startMs: 5000, endMs: 10000});
    expect(store.getState().queue[0]).toMatchObject({trimStartMs: 5000, trimEndMs: 10000});
    expect(store.getState().tracks[0]).toMatchObject({trimStartMs: 5000, trimEndMs: 10000});
  });

  it('playTrack находит альбом и играет трек из его очереди', async () => {
    const store = createPlayerStore();
    const port = fakePort();
    const second: Track = {...track, path: '/b.m4a', title: 'B'};
    store.set({tracks: [track, second], albums: [album]});
    const storage = fakeStorage({
      findTrackAlbum: async () => 'album-1',
      loadAlbumTracks: async () => ['/a.m4a', '/b.m4a'],
    });
    const useCases = createPlayerUseCases({port, store, storage});

    const albumId = await useCases.playTrack('/b.m4a');

    expect(albumId).toBe('album-1');
    expect(port.setQueue).toHaveBeenCalledWith([track, second]);
    expect(port.playAt).toHaveBeenCalledWith(1, 0);
    expect(store.getState().playingAlbumId).toBe('album-1');
    expect(store.getState().playingTracks).toEqual([track, second]);
  });

  it('playTrack для трека без альбома играет его одиночной очередью', async () => {
    const store = createPlayerStore();
    const port = fakePort();
    const storage = fakeStorage({
      findTrackAlbum: async () => null,
      loadAlbumTracks: async () => [],
    });
    store.set({tracks: [track], albums: [album], currentAlbumId: 'album-1'});
    const useCases = createPlayerUseCases({port, store, storage});

    const albumId = await useCases.playTrack('/a.m4a');

    expect(albumId).toBeNull();
    expect(port.setQueue).toHaveBeenCalledWith([track]);
    expect(port.playAt).toHaveBeenCalledWith(0, 0);
    expect(store.getState().playingAlbumId).toBeNull();
    expect(store.getState().playingTracks).toEqual([track]);
    expect(store.getState().queue).toEqual([]);
    expect(store.getState().currentAlbumId).toBe('album-1');
  });

  it('addLibraryTrackToAlbum добавляет существующий трек в просматриваемый альбом', async () => {
    const store = createPlayerStore();
    store.set({tracks: [track], albums: [album], currentAlbumId: 'album-1'});
    const port = fakePort();
    const useCases = createPlayerUseCases({
      port,
      store,
      storage: fakeStorage({loadAlbumTracks: async () => []}),
    });

    const albumId = await useCases.addLibraryTrackToAlbum('/a.m4a');

    expect(albumId).toBe('album-1');
    expect(store.getState().queue).toEqual([track]);
    expect(store.getState().albumCounts['album-1']).toBe(1);
    expect(store.getState().status).toBe('Добавлено в «Мой альбом»');
  });

  it('addTracksToAlbum добавляет выбранные треки в выбранный альбом', async () => {
    const store = createPlayerStore();
    const second: Track = {...track, path: '/b.m4a', title: 'B'};
    const other: Album = {id: 'album-2', title: 'Второй'};
    store.set({tracks: [track, second], albums: [album, other], currentAlbumId: 'album-1'});
    const save = jest.fn(async () => {});
    const useCases = createPlayerUseCases({
      port: fakePort(),
      store,
      storage: fakeStorage({loadAlbumTracks: async () => [], saveAlbumTracks: save}),
    });

    await useCases.addTracksToAlbum(['/a.m4a', '/b.m4a'], 'album-2');

    expect(save).toHaveBeenCalledWith('album-2', ['/a.m4a', '/b.m4a']);
    expect(store.getState().albumCounts['album-2']).toBe(2);
  });

  it('deleteLibraryTracks убирает треки из библиотеки и всех альбомов', async () => {
    const store = createPlayerStore();
    const second: Track = {...track, path: '/b.m4a', title: 'B'};
    store.set({
      tracks: [track, second],
      albums: [album],
      currentAlbumId: 'album-1',
      queue: [track, second],
    });
    const saveTracks = jest.fn(async () => {});
    const saveAlbumTracks = jest.fn(async () => {});
    const files = {delete: jest.fn(async () => {})};
    const useCases = createPlayerUseCases({
      port: fakePort(),
      store,
      storage: fakeStorage({
        loadAlbumTracks: async () => ['/a.m4a', '/b.m4a'],
        saveAlbumTracks,
        saveTracks,
      }),
      files,
    });

    await useCases.deleteLibraryTracks(['/a.m4a']);

    expect(store.getState().tracks).toEqual([second]);
    expect(store.getState().queue).toEqual([second]);
    expect(store.getState().albumCounts['album-1']).toBe(1);
    expect(saveTracks).toHaveBeenCalledWith([second]);
    expect(saveAlbumTracks).toHaveBeenCalledWith('album-1', ['/b.m4a']);
    expect(files.delete).toHaveBeenCalledWith(['/a.m4a']);
  });

  it('playTrack без альбома отдаёт null и статус', async () => {
    const store = createPlayerStore();
    const useCases = createPlayerUseCases({
      port: fakePort(),
      store,
      storage: fakeStorage(),
    });

    await expect(useCases.playTrack('/x')).resolves.toBeNull();
    expect(store.getState().status).toBe('Файл не найден в библиотеке');
  });

  it('seek и previous делегируют в порт', async () => {
    const store = createPlayerStore();
    const port = fakePort();
    const useCases = createPlayerUseCases({port, store, storage: fakeStorage()});

    await useCases.seek(5000);
    expect(port.seek).toHaveBeenCalledWith(5000);

    await useCases.previous();
    expect(port.previous).toHaveBeenCalled();
  });

  it('attach подписывается на порт и сохраняет позицию по играющему альбому', () => {
    const store = createPlayerStore();
    store.set({albums: [album], currentAlbumId: 'album-1', playingAlbumId: 'album-1'});
    let emit: (state: PlayerState) => void = () => {};
    const port = fakePort({
      subscribe: jest.fn((listener: (state: PlayerState) => void) => {
        emit = listener;
        return () => {};
      }),
    });
    const storage = fakeStorage({saveIndex: jest.fn(), savePosition: jest.fn()});
    const useCases = createPlayerUseCases({port, store, storage});

    const off = useCases.attach();
    emit({...playerState, isPlaying: true, index: 3, positionMs: 7000});

    expect(store.getState().player?.isPlaying).toBe(true);
    expect(storage.saveIndex).toHaveBeenCalledWith('album-1', 3);
    expect(storage.savePosition).toHaveBeenCalledWith('album-1', 7000);
    off();
  });
});
