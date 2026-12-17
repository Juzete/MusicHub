import type {CookiePort} from '../../ports/cookie-port';
import type {CookieState, ExtractResult, ImportPort, ResolvedLink} from '../../ports/import-port';
import type {SharePort} from '../../ports/share-port';
import type {Track} from '../../domain/album/types';
import {createPlayerStore} from '../player/player-store';
import type {PlaybackUseCases} from '../player/use-cases';
import {createImportUseCases} from './import-use-cases';

const extract: ExtractResult = {
  outputPath: '/audio/a.m4a',
  mime: 'audio/mp4a-latm',
  sourceDurationMs: 15000,
  outputDurationMs: 15000,
  bytes: 1000,
  samples: 10,
  coverPath: '/covers/a.jpg',
  coverColor: '#123456',
  source: 'video',
};

const link: ResolvedLink = {
  path: '/audio/b.m4a',
  fileName: 'b.m4a',
  title: 'B',
  bytes: 2000,
  durationMs: 20000,
};

const cookies: CookieState = {present: true, cookies: 3, hasTiktok: true};

const knownTrack: Track = {
  path: '/audio/known.m4a',
  title: 'tiktok-123',
  durationMs: 1000,
  eqPreset: 'flat',
  eqLow: 0,
  eqLowMid: 0,
  eqMid: 0,
  eqHigh: 0,
  trimStartMs: 0,
  trimEndMs: 0,
  sourceUrl: 'https://www.tiktok.com/@u/video/123',
};

function fakeImport(overrides: Partial<ImportPort> = {}): ImportPort {
  return {
    audioAvailable: true,
    linkAvailable: true,
    captureAvailable: true,
    extractAudio: jest.fn(async () => extract),
    resolveLink: jest.fn(async () => link),
    setCookies: jest.fn(async () => cookies),
    getCookieStatus: jest.fn(async () => cookies),
    clearCookies: jest.fn(async () => {}),
    capture: jest.fn(async () => 'https://cdn/v.mp4'),
    download: jest.fn(async () => ({fileName: 'v.mp4', bytes: 1024 * 1024})),
    cancelImport: jest.fn(async () => {}),
    onProgress: jest.fn(() => () => {}),
    ...overrides,
  };
}

function fakeShare(overrides: Partial<SharePort> = {}): SharePort {
  return {
    available: true,
    consume: jest.fn(async () => null),
    readClipboard: jest.fn(async () => 'https://example.com'),
    onPendingShare: jest.fn(() => () => {}),
    ...overrides,
  };
}

function fakeCookie(overrides: Partial<CookiePort> = {}): CookiePort {
  return {
    available: true,
    harvest: jest.fn(async () => ({cookies: 2, domain: '.tiktok.com', hasSession: true})),
    clearWebCookies: jest.fn(async () => {}),
    ...overrides,
  };
}

function setup() {
  const store = createPlayerStore();
  const playbook = {addTrack: jest.fn(async () => 'added')} as unknown as PlaybackUseCases;
  const importPort = fakeImport();
  const sharePort = fakeShare();
  const cookiePort = fakeCookie();
  const useCases = createImportUseCases({
    store,
    playback: playbook,
    importPort,
    sharePort,
    cookiePort,
  });
  return {store, playbook, importPort, sharePort, cookiePort, useCases};
}

describe('createImportUseCases', () => {
  it('extractAndAdd добавляет трек и сбрасывает busy', async () => {
    const {store, playbook, useCases} = setup();

    await useCases.extractAndAdd('in.mp4', 'Title');

    expect(playbook.addTrack).toHaveBeenCalledWith(
      expect.objectContaining({
        path: extract.outputPath,
        title: 'Title',
        coverPath: extract.coverPath,
        coverColor: extract.coverColor,
        source: 'video',
      }),
    );
    expect(store.getState().status).toBe('Добавлено: Title');
    expect(store.getState().busy).toBe(false);
  });

  it('аудиофайл без видео помечается как audio-file и без обложки', async () => {
    const {playbook, importPort, useCases} = setup();
    (importPort.extractAudio as jest.Mock).mockResolvedValueOnce({
      ...extract,
      coverPath: undefined,
      coverColor: undefined,
      source: 'audio-file',
    });

    await useCases.extractAndAdd('in.m4a', 'Sound');

    expect(playbook.addTrack).toHaveBeenCalledWith(expect.objectContaining({source: 'audio-file'}));
  });

  it('без модуля аудио не добавляет трек', async () => {
    const store = createPlayerStore();
    const addTrack = jest.fn(async () => {});
    const importPort = fakeImport({audioAvailable: false});
    const useCases = createImportUseCases({
      store,
      playback: {addTrack} as unknown as PlaybackUseCases,
      importPort,
      sharePort: fakeShare(),
      cookiePort: fakeCookie(),
    });

    await useCases.extractAndAdd('in.mp4', 'Title');

    expect(addTrack).not.toHaveBeenCalled();
    expect(store.getState().status).toBe('Модуль импорта не подключён');
  });

  it('TikTok-ссылка идёт через capture/download и запоминает источник', async () => {
    const {playbook, importPort, useCases} = setup();

    await useCases.resolveLink('https://www.tiktok.com/@u/video/123');

    expect(importPort.capture).toHaveBeenCalled();
    expect(importPort.download).toHaveBeenCalled();
    expect(importPort.extractAudio).toHaveBeenCalledWith('v.mp4');
    expect(playbook.addTrack).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'tiktok-123',
        sourceUrl: 'https://www.tiktok.com/@u/video/123',
      }),
    );
  });

  it('пользовательское название заменяет автоназвание TikTok', async () => {
    const {playbook, useCases} = setup();

    await useCases.resolveLink('https://www.tiktok.com/@u/video/123', '  Мой трек  ');

    expect(playbook.addTrack).toHaveBeenCalledWith(expect.objectContaining({title: 'Мой трек'}));
  });

  it('короткая TikTok-ссылка без id получает отдельное название по коду пути', async () => {
    const {playbook, useCases} = setup();

    await useCases.resolveLink('https://vm.tiktok.com/ZMabc/');

    expect(playbook.addTrack).toHaveBeenCalledWith(
      expect.objectContaining({title: 'tiktok-ZMabc'}),
    );
  });

  it('обычная ссылка идёт через yt-dlp-адаптер', async () => {
    const {playbook, importPort, useCases} = setup();

    await useCases.resolveLink('https://youtube.com/watch?v=abc');

    expect(importPort.resolveLink).toHaveBeenCalledWith('https://youtube.com/watch?v=abc');
    expect(playbook.addTrack).toHaveBeenCalledWith(
      expect.objectContaining({
        path: link.path,
        sourceUrl: 'https://youtube.com/watch?v=abc',
      }),
    );
  });

  it('пользовательское название заменяет название из yt-dlp', async () => {
    const {playbook, useCases} = setup();

    await useCases.resolveLink('https://youtube.com/watch?v=abc', 'Мой трек');

    expect(playbook.addTrack).toHaveBeenCalledWith(expect.objectContaining({title: 'Мой трек'}));
  });

  it('повторный TikTok-импорт не качает видео', async () => {
    const {store, playbook, importPort, useCases} = setup();
    store.set({tracks: [knownTrack]});

    await useCases.resolveLink('https://www.tiktok.com/@u/video/123');

    expect(importPort.capture).not.toHaveBeenCalled();
    expect(playbook.addTrack).not.toHaveBeenCalled();
    expect(store.getState().status).toBe('Уже есть: tiktok-123');
  });

  it('тот же TikTok-ролик с другим URL не импортируется повторно', async () => {
    const {store, playbook, importPort, useCases} = setup();
    store.set({tracks: [knownTrack]});

    await useCases.resolveLink('https://www.tiktok.com/@u/video/123?lang=ru');

    expect(importPort.capture).not.toHaveBeenCalled();
    expect(playbook.addTrack).not.toHaveBeenCalled();
  });

  it('обычная ссылка с тем же названием, но другим адресом добавляется', async () => {
    const {store, playbook, useCases} = setup();
    store.set({
      tracks: [
        {
          ...knownTrack,
          title: 'B',
          sourceUrl: 'https://youtube.com/watch?v=other',
        },
      ],
    });

    await useCases.resolveLink('https://youtube.com/watch?v=abc');

    expect(playbook.addTrack).toHaveBeenCalledWith(
      expect.objectContaining({title: 'B', sourceUrl: 'https://youtube.com/watch?v=abc'}),
    );
    expect(store.getState().status).toBe('Добавлено по ссылке: B');
  });

  it('повторная ссылка с тем же адресом не добавляется даже под другим названием', async () => {
    const {store, playbook, useCases} = setup();
    store.set({
      tracks: [
        {
          ...knownTrack,
          title: 'Старое название',
          sourceUrl: 'https://youtube.com/watch?v=abc',
        },
      ],
    });

    await useCases.resolveLink('https://youtube.com/watch?v=abc', 'Новое название');

    expect(playbook.addTrack).not.toHaveBeenCalled();
    expect(store.getState().status).toBe('Уже есть: Старое название');
  });

  it('другой TikTok-ролик с тем же названием добавляется', async () => {
    const {store, playbook, useCases} = setup();
    store.set({
      tracks: [
        {
          ...knownTrack,
          title: 'tiktok',
          sourceUrl: 'https://www.tiktok.com/@u/video/999',
        },
      ],
    });

    await useCases.resolveLink('https://vm.tiktok.com/ZMabc/', 'tiktok');

    expect(playbook.addTrack).toHaveBeenCalledWith(expect.objectContaining({title: 'tiktok'}));
    expect(store.getState().status).toContain('Добавлено из TikTok');
  });

  it('повторный файл сообщает «Уже есть»', async () => {
    const {store, playbook, useCases} = setup();
    (playbook.addTrack as jest.Mock).mockResolvedValueOnce('duplicate');

    await useCases.extractAndAdd('in.mp4', 'Title');

    expect(store.getState().status).toBe('Уже есть: Title');
  });

  it('share-файл с существующими альбомами ждёт выбора альбома', async () => {
    const {store, importPort, playbook} = setup();
    store.set({
      albums: [
        {id: 'album-1', title: 'Первый'},
        {id: 'album-2', title: 'Второй'},
      ],
    });
    const sharePort = fakeShare({
      consume: jest.fn(async () => ({
        kind: 'file' as const,
        fileName: 'in.mp4',
        title: 'Title',
        bytes: 1,
      })),
    });
    const useCases = createImportUseCases({
      store,
      playback: playbook,
      importPort,
      sharePort,
      cookiePort: fakeCookie(),
    });

    await useCases.consumeShare();

    expect(importPort.extractAudio).not.toHaveBeenCalled();
    expect(playbook.addTrack).not.toHaveBeenCalled();
    expect(store.getState().pendingShareImport).toEqual({
      kind: 'file',
      fileName: 'in.mp4',
      title: 'Title',
    });
    expect(store.getState().status).toBe('Выберите альбом для трека');
  });

  it('completeShareImport добавляет отложенный файл в выбранный альбом', async () => {
    const {store, importPort, playbook} = setup();
    store.set({
      albums: [
        {id: 'album-1', title: 'Первый'},
        {id: 'album-2', title: 'Второй'},
      ],
    });
    const sharePort = fakeShare({
      consume: jest.fn(async () => ({
        kind: 'file' as const,
        fileName: 'in.mp4',
        title: 'Title',
        bytes: 1,
      })),
    });
    const useCases = createImportUseCases({
      store,
      playback: playbook,
      importPort,
      sharePort,
      cookiePort: fakeCookie(),
    });

    await useCases.consumeShare();
    await useCases.completeShareImport('album-2');

    expect(importPort.extractAudio).toHaveBeenCalledWith('in.mp4');
    expect(playbook.addTrack).toHaveBeenCalledWith(
      expect.objectContaining({title: 'Title', path: extract.outputPath}),
      'album-2',
    );
    expect(store.getState().pendingShareImport).toBeNull();
  });

  it('share-ссылка тоже ждёт выбора альбома и импортируется в него', async () => {
    const {store, importPort, playbook} = setup();
    store.set({albums: [{id: 'album-2', title: 'Второй'}]});
    const sharePort = fakeShare({
      consume: jest.fn(async () => ({kind: 'link' as const, value: 'https://youtube.com/x'})),
    });
    const useCases = createImportUseCases({
      store,
      playback: playbook,
      importPort,
      sharePort,
      cookiePort: fakeCookie(),
    });

    await useCases.consumeShare();
    expect(store.getState().pendingShareImport).toEqual({
      kind: 'link',
      value: 'https://youtube.com/x',
    });
    expect(importPort.resolveLink).not.toHaveBeenCalled();

    await useCases.completeShareImport('album-2');

    expect(importPort.resolveLink).toHaveBeenCalledWith('https://youtube.com/x');
    expect(playbook.addTrack).toHaveBeenCalledWith(
      expect.objectContaining({title: 'B'}),
      'album-2',
    );
  });

  it('cancelShareImport сбрасывает ожидание и сообщает об отмене', async () => {
    const {store} = setup();
    store.set({pendingShareImport: {kind: 'file', fileName: 'in.mp4', title: 'Title'}});
    const useCases = createImportUseCases({
      store,
      playback: {addTrack: jest.fn()} as unknown as PlaybackUseCases,
      importPort: fakeImport(),
      sharePort: fakeShare(),
      cookiePort: fakeCookie(),
    });

    useCases.cancelShareImport();

    expect(store.getState().pendingShareImport).toBeNull();
    expect(store.getState().status).toBe('Импорт отменён');
  });

  it('без альбомов share импортируется сразу в созданный по умолчанию альбом', async () => {
    const {store, importPort, playbook} = setup();
    const sharePort = fakeShare({
      consume: jest.fn(async () => ({
        kind: 'file' as const,
        fileName: 'in.mp4',
        title: 'Title',
        bytes: 1,
      })),
    });
    const useCases = createImportUseCases({
      store,
      playback: playbook,
      importPort,
      sharePort,
      cookiePort: fakeCookie(),
    });

    await useCases.consumeShare();

    expect(playbook.addTrack).toHaveBeenCalledWith(expect.objectContaining({title: 'Title'}));
    expect(store.getState().pendingShareImport).toBeNull();
  });

  it('share с файлом cookies обновляет cookies', async () => {
    const {store, importPort} = setup();
    const sharePort = fakeShare({
      consume: jest.fn(async () => ({
        kind: 'file' as const,
        fileName: 'cookies.txt',
        title: 'cookies',
        bytes: 1,
      })),
    });
    const withShare = createImportUseCases({
      store,
      playback: {addTrack: jest.fn()} as unknown as PlaybackUseCases,
      importPort,
      sharePort,
      cookiePort: fakeCookie(),
    });

    await withShare.consumeShare();

    expect(importPort.setCookies).toHaveBeenCalledWith('cookies.txt');
    expect(store.getState().cookies).toEqual(cookies);
  });

  it('share-ссылка уходит в resolveLink', async () => {
    const {importPort, store} = setup();
    const sharePort = fakeShare({
      consume: jest.fn(async () => ({kind: 'link' as const, value: 'https://youtube.com/x'})),
    });
    const useCases = createImportUseCases({
      store,
      playback: {addTrack: jest.fn()} as unknown as PlaybackUseCases,
      importPort,
      sharePort,
      cookiePort: fakeCookie(),
    });

    await useCases.consumeShare();

    expect(importPort.resolveLink).toHaveBeenCalledWith('https://youtube.com/x');
  });

  it('readClipboard на пустом буфере возвращает null и статус', async () => {
    const {store, importPort} = setup();
    const useCases = createImportUseCases({
      store,
      playback: {addTrack: jest.fn()} as unknown as PlaybackUseCases,
      importPort,
      sharePort: fakeShare({readClipboard: jest.fn(async () => '   ')}),
      cookiePort: fakeCookie(),
    });

    await expect(useCases.readClipboard()).resolves.toBeNull();
    expect(store.getState().status).toBe('В буфере нет текста');
  });

  it('collectCookies обновляет cookies и статус', async () => {
    const {store, useCases} = setup();

    await useCases.collectCookies();

    expect(store.getState().cookies).toEqual(cookies);
    expect(store.getState().status).toContain('вход выполнен');
  });

  it('clearCookies сбрасывает cookies', async () => {
    const {store, useCases} = setup();
    store.set({cookies});

    await useCases.clearCookies();

    expect(store.getState().cookies).toEqual({
      present: false,
      cookies: 0,
      hasTiktok: false,
    });
    expect(store.getState().status).toBe('Cookies удалены');
  });

  it('cancelImport останавливает импорт через порт', async () => {
    const {importPort, store, useCases} = setup();

    await useCases.cancelImport();

    expect(importPort.cancelImport).toHaveBeenCalled();
    expect(store.getState().status).toBe('Отмена импорта…');
  });

  it('attach обновляет прогресс только во время импорта', async () => {
    const {importPort, store, useCases} = setup();
    const listener = jest.fn();
    (importPort.onProgress as jest.Mock).mockImplementationOnce(cb => {
      listener.mockImplementation(cb);
      return () => {};
    });

    const detach = useCases.attach();
    listener({phase: 'download', progress: 0.5});
    expect(store.getState().importProgress).toBeNull();

    store.set({busy: true});
    listener({phase: 'download', progress: 0.5});
    expect(store.getState().importProgress).toBe(0.5);
    expect(store.getState().importPhase).toBe('download');

    detach();
  });
});
