import {isCustomAlbumCover} from '../../domain/album/cover';
import {resolveAlbumTracks} from '../../domain/album/queue';
import {moveTrack as reorderTracks} from '../../domain/album/reorder';
import {newAlbum, type Album, type Track} from '../../domain/album/types';
import {EQ_PRESETS, clampEq, type EqPreset} from '../../domain/eq/presets';
import {MIN_TRIM_LENGTH_MS} from '../../domain/trim/rules';
import type {AlbumCoverPort} from '../../ports/album-cover-port';
import {toAppError} from '../../ports/errors';
import type {FilesPort} from '../../ports/files-port';
import type {EqPatch, EqState, PlayerPort, TrimPatch, TrimState} from '../../ports/player-port';
import type {StoragePort} from '../../ports/storage-port';
import type {WaveformPort} from '../../ports/waveform-port';
import type {PlayerStore} from './player-store';

export type PlaybackUseCases = ReturnType<typeof createPlayerUseCases>;

const DEFAULT_ALBUM_TITLE = 'Мой альбом';

/**
 * Сценарии библиотеки/альбомов и воспроизведения (ADR-0009, ADR-0014).
 *
 * Просмотр альбома и воспроизведение разделены: `openAlbum` только читает треки для UI и не трогает
 * нативный плеер, поэтому переход между альбомами не обрывает текущий трек. Звук меняют лишь явные
 * действия — `playAlbum`, `playTrackAt`, `playTrack`.
 */
export function createPlayerUseCases({
  port,
  store,
  storage,
  files,
  albumCover,
  waveform,
}: {
  port: PlayerPort;
  store: PlayerStore;
  storage: StoragePort;
  files?: FilesPort;
  albumCover?: AlbumCoverPort;
  waveform?: WaveformPort;
}) {
  const {getState, set} = store;

  /** Просматриваемый альбом совпадает с тем, что загружен в плеер. */
  const isPlayingViewedAlbum = () => {
    const {currentAlbumId, playingAlbumId} = getState();
    return currentAlbumId !== null && currentAlbumId === playingAlbumId;
  };

  const persistTracks = async (tracks: Track[]) => {
    try {
      await storage.saveTracks(tracks);
    } catch {
      // Persistence failure must not block playback: the native engine still holds the queue.
    }
  };

  const persistAlbum = async (album: Album) => {
    try {
      await storage.saveAlbum(album);
    } catch {
      // Same rule: album metadata failure must not block the user.
    }
  };

  /** Гарантирует, что есть текущий альбом: либо сохранённый, либо дефолтный «Мой альбом». */
  const ensureDefaultAlbum = async (): Promise<string> => {
    const {albums, currentAlbumId} = getState();
    if (currentAlbumId) {
      return currentAlbumId;
    }
    if (albums.length > 0) {
      set({currentAlbumId: albums[0].id});
      storage.saveCurrentAlbumId(albums[0].id);
      return albums[0].id;
    }
    const album: Album = {
      ...newAlbum(`album-${Date.now()}`, DEFAULT_ALBUM_TITLE),
      createdAtMs: Date.now(),
    };
    set({albums: [album], albumCounts: {[album.id]: 0}, currentAlbumId: album.id});
    storage.saveCurrentAlbumId(album.id);
    await persistAlbum(album);
    return album.id;
  };

  /** Открывает альбом для просмотра/правки. Нативный плеер не трогает. */
  const openAlbum = async (albumId: string) => {
    if (albumId === getState().currentAlbumId) {
      return;
    }
    storage.saveCurrentAlbumId(albumId);
    let orderedPaths: string[] = [];
    try {
      orderedPaths = await storage.loadAlbumTracks(albumId);
    } catch {
      orderedPaths = [];
    }
    const queue = resolveAlbumTracks(getState().tracks, orderedPaths);
    set({currentAlbumId: albumId, queue, editIndex: null, eq: null, trim: null});
  };

  const loadAlbumPaths = async (albumId: string): Promise<string[]> => {
    try {
      return await storage.loadAlbumTracks(albumId);
    } catch {
      return [];
    }
  };

  /** Загружает просматриваемый альбом в нативный плеер (пауза на сохранённой позиции). */
  const loadViewedAlbumIntoPlayer = async () => {
    const {currentAlbumId, queue} = getState();
    if (currentAlbumId === null || !port.available) {
      return;
    }
    // Read the saved position BEFORE `setQueue`: the queue event reports index/position 0 and the
    // `attach` subscription would otherwise persist zeros over the real stored value (§8.1).
    const index = storage.loadIndex(currentAlbumId);
    const position = storage.loadPosition(currentAlbumId);
    set({player: await port.setQueue(queue)});
    set({playingTracks: queue, playingAlbumId: currentAlbumId});
    if (index > 0 || position > 0) {
      set({player: await port.restoreAt(index, position)});
    }
  };

  const createAlbum = async (title: string, moodTag?: string): Promise<string> => {
    const album: Album = {
      ...newAlbum(`album-${Date.now()}`, title, moodTag),
      createdAtMs: Date.now(),
    };
    set({
      albums: [...getState().albums, album],
      albumCounts: {...getState().albumCounts, [album.id]: 0},
    });
    await persistAlbum(album);
    await openAlbum(album.id);
    return album.id;
  };

  /** Меняет название альбома; плитка и шапка читают тот же объект из store. */
  const renameAlbum = async (albumId: string, title: string): Promise<boolean> => {
    const nextTitle = title.trim();
    if (nextTitle.length === 0) {
      set({status: 'Название альбома не может быть пустым'});
      return false;
    }
    const album = getState().albums.find(item => item.id === albumId);
    if (!album) {
      set({status: 'Альбом не найден'});
      return false;
    }
    if (album.title === nextTitle) {
      return false;
    }
    const updated: Album = {...album, title: nextTitle};
    set({
      albums: getState().albums.map(item => (item.id === albumId ? updated : item)),
      status: `Альбом переименован: ${nextTitle}`,
    });
    await persistAlbum(updated);
    return true;
  };

  /** Выбирает пользовательскую обложку; старый собственный файл обложки убирается. */
  const changeAlbumCover = async (albumId: string): Promise<boolean> => {
    const album = getState().albums.find(item => item.id === albumId);
    if (!album) {
      set({status: 'Альбом не найден'});
      return false;
    }
    if (!albumCover?.available) {
      set({status: 'Выбор обложки недоступен на этом устройстве'});
      return false;
    }
    try {
      const picked = await albumCover.pick(albumId);
      if (!picked) {
        return false;
      }
      const current = getState().albums.find(item => item.id === albumId);
      if (!current) {
        await files?.delete([picked.path]);
        return false;
      }
      const previous =
        current.coverPath && isCustomAlbumCover(current.coverPath, albumId)
          ? current.coverPath
          : null;
      const updated: Album = {
        ...current,
        coverPath: picked.path,
        coverColor: picked.color ?? current.coverColor,
      };
      set({
        albums: getState().albums.map(item => (item.id === albumId ? updated : item)),
        status: 'Обложка обновлена',
      });
      await persistAlbum(updated);
      if (previous) {
        try {
          await files?.delete([previous]);
        } catch {
          // The new cover is already saved; a stale old file is harmless cleanup debt.
        }
      }
      return true;
    } catch (error) {
      set({status: `Обложка не изменилась: ${toAppError(error).message}`});
      return false;
    }
  };

  /**
   * Удаляет альбом и его порядок; треки и их файлы остаются в библиотеке. Если это был
   * открытый альбом, открывается следующий; если он играл — воспроизведение останавливается.
   */
  const deleteAlbum = async (albumId: string): Promise<boolean> => {
    const {albums, currentAlbumId, playingAlbumId} = getState();
    const album = albums.find(item => item.id === albumId);
    if (!album) {
      set({status: 'Альбом не найден'});
      return false;
    }
    try {
      await storage.deleteAlbum(albumId);
    } catch (error) {
      set({status: `Альбом не удалён: ${toAppError(error).message}`});
      return false;
    }

    const remaining = albums.filter(item => item.id !== albumId);
    const albumCounts = {...getState().albumCounts};
    delete albumCounts[albumId];
    set({
      albums: remaining,
      albumCounts,
      status: `Альбом удалён: ${album.title}`,
    });

    if (album.coverPath && isCustomAlbumCover(album.coverPath, albumId)) {
      try {
        await files?.delete([album.coverPath]);
      } catch {
        // The album is already gone from the library; the file is only cleanup debt.
      }
    }

    if (playingAlbumId === albumId) {
      set({playingAlbumId: null, playingTracks: []});
      if (port.available) {
        try {
          set({player: await port.setQueue([])});
        } catch (error) {
          set({status: `Альбом удалён, но плеер не остановился: ${toAppError(error).message}`});
        }
      } else {
        set({player: null});
      }
    }

    if (currentAlbumId === albumId) {
      const next = remaining[0] ?? null;
      if (next) {
        storage.saveCurrentAlbumId(next.id);
        const orderedPaths = await loadAlbumPaths(next.id);
        const queue = resolveAlbumTracks(getState().tracks, orderedPaths);
        set({currentAlbumId: next.id, queue, editIndex: null, eq: null, trim: null});
      } else {
        set({currentAlbumId: null, queue: [], editIndex: null, eq: null, trim: null});
      }
    }
    return true;
  };

  const restore = async () => {
    let albums: Album[] = [];
    let tracks: Track[] = [];
    let albumCounts: Record<string, number> = {};
    try {
      albums = await storage.loadAlbums();
      tracks = await storage.loadTracks();
      albumCounts = await storage.loadAlbumCounts();
    } catch {
      albums = [];
      tracks = [];
      albumCounts = {};
    }
    set({albums, tracks, albumCounts});
    if (albums.length === 0) {
      // The user may have deleted every album: do not resurrect a default one behind their back.
      // `ensureDefaultAlbum` still creates it on the next import, so tracks never become unreachable.
      set({
        currentAlbumId: null,
        queue: [],
        editIndex: null,
        eq: null,
        trim: null,
        playingAlbumId: null,
        playingTracks: [],
      });
      if (port.available) {
        try {
          set({player: await port.setQueue([])});
        } catch {
          set({player: null});
        }
      } else {
        set({player: null});
      }
      return;
    }
    const current = storage.loadCurrentAlbumId();
    const albumId = current && albums.some(album => album.id === current) ? current : albums[0].id;
    await openAlbum(albumId);
    await loadViewedAlbumIntoPlayer();
  };

  /**
   * Кладёт трек в библиотеку и в просматриваемый альбом. Одинаковый `path` не дублируется:
   * повторный импорт того же файла не перезаписывает EQ/трим и не создаёт второй строки.
   * Возвращает `duplicate`, если трек уже был и в библиотеке, и в этом альбоме.
   */
  const addTrack = async (track: Track, targetAlbumId?: string): Promise<'added' | 'duplicate'> => {
    const existing = getState().tracks.find(item => item.path === track.path);
    if (!existing) {
      const tracks = [...getState().tracks, track];
      set({tracks});
      await persistTracks(tracks);
    }

    const requestedAlbum =
      targetAlbumId && getState().albums.some(album => album.id === targetAlbumId)
        ? targetAlbumId
        : undefined;
    const albumId = requestedAlbum ?? getState().currentAlbumId ?? (await ensureDefaultAlbum());
    let orderedPaths = await loadAlbumPaths(albumId);
    const alreadyInAlbum = orderedPaths.includes(track.path);
    if (alreadyInAlbum) {
      return existing ? 'duplicate' : 'added';
    }
    orderedPaths = [...orderedPaths, track.path];
    await storage.saveAlbumTracks(albumId, orderedPaths);
    set({albumCounts: {...getState().albumCounts, [albumId]: orderedPaths.length}});

    // The album's cover defaults to the first covered track (ADR-0010).
    const storedTrack = existing ?? track;
    const storedAlbum = getState().albums.find(item => item.id === albumId);
    if (storedAlbum && !storedAlbum.coverPath && storedTrack.coverPath) {
      const updated = {
        ...storedAlbum,
        coverPath: storedTrack.coverPath,
        coverColor: storedTrack.coverColor,
      };
      set({albums: getState().albums.map(item => (item.id === albumId ? updated : item))});
      await persistAlbum(updated);
    }

    const albumTracks = resolveAlbumTracks(getState().tracks, orderedPaths);
    if (getState().currentAlbumId === albumId) {
      set({queue: albumTracks});
    }
    if (getState().playingAlbumId === albumId && port.available) {
      set({playingTracks: albumTracks});
      try {
        set({player: await port.syncQueue(albumTracks)});
      } catch (error) {
        set({status: `Не синхронизировалось: ${toAppError(error).message}`});
      }
    }
    return 'added';
  };

  /**
   * Переименовывает трек во всех проекциях: библиотека, открытый альбом, нативная очередь и
   * показываемое плеером название. EQ/трим и путь файла не меняются, дубль строки не создаётся.
   */
  const renameTrack = async (path: string, title: string): Promise<boolean> => {
    const nextTitle = title.trim();
    if (nextTitle.length === 0) {
      set({status: 'Название не может быть пустым'});
      return false;
    }
    const {tracks, queue, playingTracks, player} = getState();
    const track = tracks.find(item => item.path === path);
    if (!track) {
      set({status: 'Файл не найден в библиотеке'});
      return false;
    }
    if (track.title === nextTitle) {
      return false;
    }

    const withTitle = (items: Track[]) =>
      items.map(item => (item.path === path ? {...item, title: nextTitle} : item));
    const nextTracks = withTitle(tracks);
    const nextQueue = withTitle(queue);
    const nextPlaying = withTitle(playingTracks);
    const playingPath = player ? playingTracks[player.index]?.path : undefined;
    const nextPlayer = player && playingPath === path ? {...player, title: nextTitle} : player;

    set({
      tracks: nextTracks,
      queue: nextQueue,
      playingTracks: nextPlaying,
      player: nextPlayer,
      status: `Переименовано: ${nextTitle}`,
    });
    await persistTracks(nextTracks);
    if (port.available && playingTracks.some(item => item.path === path)) {
      try {
        set({player: await port.syncQueue(nextPlaying)});
      } catch (error) {
        set({status: `Переименовано, но плеер не синхронизировался: ${toAppError(error).message}`});
      }
    }
    return true;
  };

  /** Кладёт уже импортированный трек из библиотеки в просматриваемый альбом. */
  const addLibraryTrackToAlbum = async (path: string): Promise<string | null> => {
    const track = getState().tracks.find(item => item.path === path);
    if (!track) {
      set({status: 'Файл не найден в библиотеке'});
      return null;
    }
    const albumId = getState().currentAlbumId ?? (await ensureDefaultAlbum());
    let orderedPaths: string[] = [];
    try {
      orderedPaths = await storage.loadAlbumTracks(albumId);
    } catch {
      orderedPaths = [];
    }
    if (orderedPaths.includes(path)) {
      set({status: 'Этот трек уже в альбоме'});
      return albumId;
    }
    orderedPaths = [...orderedPaths, path];
    await storage.saveAlbumTracks(albumId, orderedPaths);
    set({albumCounts: {...getState().albumCounts, [albumId]: orderedPaths.length}});
    if (albumId === getState().currentAlbumId) {
      const queue = resolveAlbumTracks(getState().tracks, orderedPaths);
      set({queue});
      if (port.available && isPlayingViewedAlbum()) {
        set({playingTracks: queue});
        try {
          set({player: await port.syncQueue(queue)});
        } catch {
          // The placement is persisted in SQLite; native sync is best-effort.
        }
      }
    }
    const album = getState().albums.find(item => item.id === albumId);
    set({status: `Добавлено в «${album?.title ?? 'альбом'}»`});
    return albumId;
  };

  /** Добавляет набор треков библиотеки в конкретный альбом (выбор из пикера). */
  const addTracksToAlbum = async (paths: string[], albumId: string): Promise<void> => {
    const tracks = getState().tracks;
    let orderedPaths = await loadAlbumPaths(albumId);
    const existing = new Set(orderedPaths);
    const added = paths.filter(
      path => tracks.some(track => track.path === path) && !existing.has(path),
    );
    if (added.length === 0) {
      set({status: 'Треки уже в этом альбоме'});
      return;
    }
    orderedPaths = [...orderedPaths, ...added];
    await storage.saveAlbumTracks(albumId, orderedPaths);
    set({albumCounts: {...getState().albumCounts, [albumId]: orderedPaths.length}});
    const albumTracks = resolveAlbumTracks(tracks, orderedPaths);
    if (albumId === getState().currentAlbumId) {
      set({queue: albumTracks});
    }
    if (getState().playingAlbumId === albumId && port.available) {
      set({playingTracks: albumTracks});
      try {
        set({player: await port.syncQueue(albumTracks)});
      } catch {
        // Persisted in SQLite; native sync is best-effort.
      }
    }
    const album = getState().albums.find(item => item.id === albumId);
    set({status: `Добавлено в «${album?.title ?? 'альбом'}»: ${added.length}`});
  };

  /** Удаляет треки из библиотеки, из всех альбомов и с устройства. */
  const deleteLibraryTracks = async (paths: string[]): Promise<void> => {
    const remove = new Set(paths);
    if (remove.size === 0) {
      return;
    }
    const removed = getState().tracks.filter(track => remove.has(track.path));
    const tracks = getState().tracks.filter(track => !remove.has(track.path));
    set({tracks});
    await persistTracks(tracks);
    const filePaths = removed.flatMap(track =>
      track.coverPath ? [track.path, track.coverPath] : [track.path],
    );
    try {
      await files?.delete(filePaths);
    } catch {
      // A missing or partially deleted file must not keep the track in the library.
    }
    for (const album of getState().albums) {
      const orderedPaths = await loadAlbumPaths(album.id);
      const next = orderedPaths.filter(path => !remove.has(path));
      if (next.length === orderedPaths.length) {
        continue;
      }
      await storage.saveAlbumTracks(album.id, next);
      set({albumCounts: {...getState().albumCounts, [album.id]: next.length}});
      const albumTracks = resolveAlbumTracks(tracks, next);
      if (album.id === getState().currentAlbumId) {
        set({queue: albumTracks});
      }
      if (album.id === getState().playingAlbumId) {
        set({playingTracks: albumTracks});
        if (port.available) {
          try {
            set({player: await port.syncQueue(albumTracks)});
          } catch {
            // Persisted in SQLite; native sync is best-effort.
          }
        }
      }
    }
    // A loose track has no album entry to sync: clear it from the player explicitly.
    if (getState().playingAlbumId === null) {
      const playingTracks = getState().playingTracks;
      if (playingTracks.some(track => remove.has(track.path))) {
        const next = playingTracks.filter(track => !remove.has(track.path));
        set({playingTracks: next});
        if (port.available) {
          try {
            set({player: await port.syncQueue(next)});
          } catch {
            // Same rule: the library change is already persisted.
          }
        }
      }
    }
    set({status: remove.size > 1 ? 'Файлы удалены с устройства' : 'Файл удалён с устройства'});
  };

  /**
   * Играет трек из библиотеки (поиск). Альбомный трек звучит из своего альбома; трек, не входящий ни
   * в один альбом, играет как одиночная очередь — никакого неявного добавления в альбом.
   */
  const playTrack = async (path: string): Promise<string | null> => {
    const track = getState().tracks.find(item => item.path === path);
    if (!track) {
      set({status: 'Файл не найден в библиотеке'});
      return null;
    }
    if (!port.available) {
      return null;
    }
    let albumId: string | null = null;
    try {
      albumId = await storage.findTrackAlbum(path);
    } catch {
      albumId = null;
    }
    try {
      if (albumId) {
        let orderedPaths: string[] = [];
        try {
          orderedPaths = await storage.loadAlbumTracks(albumId);
        } catch {
          orderedPaths = [];
        }
        const albumTracks = resolveAlbumTracks(getState().tracks, orderedPaths);
        const index = albumTracks.findIndex(item => item.path === path);
        if (index < 0) {
          return null;
        }
        set({player: await port.setQueue(albumTracks)});
        set({playingAlbumId: albumId, playingTracks: albumTracks});
        set({player: await port.playAt(index, 0)});
        return albumId;
      }
      set({player: await port.setQueue([track])});
      set({playingAlbumId: null, playingTracks: [track]});
      set({player: await port.playAt(0, 0)});
      return null;
    } catch (error) {
      set({status: `Не играет: ${toAppError(error).message}`});
      return null;
    }
  };

  /** Явный запуск просматриваемого альбома с сохранённой позиции. */
  const playAlbum = async () => {
    const {currentAlbumId, queue, playingAlbumId} = getState();
    if (!port.available || currentAlbumId === null) {
      return;
    }
    if (queue.length === 0) {
      set({status: 'Альбом пуст'});
      return;
    }
    // Read the saved position before replacing the native queue: the queue event reports 0.
    const storedIndex = storage.loadIndex(currentAlbumId);
    const position = storage.loadPosition(currentAlbumId);
    const index = Math.max(0, Math.min(storedIndex, queue.length - 1));
    try {
      if (playingAlbumId !== currentAlbumId) {
        set({player: await port.setQueue(queue)});
        set({playingTracks: queue, playingAlbumId: currentAlbumId});
      }
      set({player: await port.playAt(index, position)});
    } catch (error) {
      set({status: `Не играет: ${toAppError(error).message}`});
    }
  };

  /** Играет трек по индексу просматриваемого альбома (тап по строке). */
  const playTrackAt = async (index: number) => {
    const {currentAlbumId, queue, playingAlbumId} = getState();
    if (!port.available || currentAlbumId === null || queue.length === 0) {
      return;
    }
    const target = Math.max(0, Math.min(index, queue.length - 1));
    try {
      if (playingAlbumId !== currentAlbumId) {
        set({player: await port.setQueue(queue)});
        set({playingTracks: queue, playingAlbumId: currentAlbumId});
      }
      set({player: await port.playAt(target, 0)});
    } catch (error) {
      set({status: `Не играет: ${toAppError(error).message}`});
    }
  };

  const toggle = async () => {
    if (!port.available) {
      return;
    }
    try {
      const next = getState().player?.isPlaying ? await port.pause() : await port.play();
      set({player: next});
    } catch (error) {
      set({status: `Ошибка плеера: ${toAppError(error).message}`});
    }
  };

  const next = async () => {
    if (!port.available) {
      return;
    }
    try {
      set({player: await port.next()});
    } catch (error) {
      set({status: `Ошибка плеера: ${toAppError(error).message}`});
    }
  };

  const previous = async () => {
    if (!port.available) {
      return;
    }
    try {
      set({player: await port.previous()});
    } catch (error) {
      set({status: `Ошибка плеера: ${toAppError(error).message}`});
    }
  };

  const seek = async (positionMs: number) => {
    if (!port.available) {
      return;
    }
    try {
      set({player: await port.seek(positionMs)});
    } catch (error) {
      set({status: `Не перемоталось: ${toAppError(error).message}`});
    }
  };

  /** Удаляет несколько треков из просматриваемого альбома (мультивыбор). */
  const removeTracks = async (indices: number[]) => {
    const {queue, currentAlbumId, playingAlbumId} = getState();
    if (currentAlbumId === null || indices.length === 0) {
      return;
    }
    const remove = new Set(indices);
    const nextQueue = queue.filter((_, index) => !remove.has(index));
    if (port.available && playingAlbumId === currentAlbumId) {
      // Descending order keeps the remaining native indices valid.
      for (const index of [...indices].sort((a, b) => b - a)) {
        try {
          set({player: await port.removeTrack(index)});
        } catch {
          // The native queue may already be empty; the JS projection below stays authoritative.
        }
      }
      set({playingTracks: nextQueue});
    }
    set({
      queue: nextQueue,
      albumCounts: {...getState().albumCounts, [currentAlbumId]: nextQueue.length},
      editIndex: null,
      status: indices.length > 1 ? 'Треки удалены' : 'Трек удалён из альбома',
    });
    await storage.saveAlbumTracks(
      currentAlbumId,
      nextQueue.map(track => track.path),
    );
  };

  const removeTrack = (index: number) => removeTracks([index]);

  /** Переставляет треки в просматриваемом альбоме; нативную очередь двигает, если она его играет. */
  const moveTrack = async (from: number, to: number) => {
    const {queue, currentAlbumId} = getState();
    if (currentAlbumId === null) {
      return;
    }
    const nextQueue = reorderTracks(queue, from, to);
    if (nextQueue === queue) {
      return;
    }
    set({queue: nextQueue});
    await storage.saveAlbumTracks(
      currentAlbumId,
      nextQueue.map(track => track.path),
    );
    if (!port.available || !isPlayingViewedAlbum()) {
      return;
    }
    try {
      set({player: await port.move(from, to)});
      set({playingTracks: nextQueue});
    } catch (error) {
      set({status: `Не переставилось: ${toAppError(error).message}`});
    }
  };

  /** Редактор трека работает по Track из SQLite, поэтому не требует, чтобы альбом играл. */
  const WAVEFORM_BUCKETS = 160;
  const waveformCache = new Map<string, number[]>();
  let waveformRequest = 0;

  const loadWaveform = (path: string) => {
    const cached = waveformCache.get(path);
    if (cached) {
      set({waveform: {path, peaks: cached, loading: false, error: false}});
      return;
    }
    const request = ++waveformRequest;
    set({waveform: {path, peaks: [], loading: true, error: false}});
    if (!waveform?.available) {
      set({waveform: {path, peaks: [], loading: false, error: true}});
      return;
    }
    waveform
      .peaks(path, WAVEFORM_BUCKETS)
      .then(peaks => {
        if (request !== waveformRequest) {
          return;
        }
        const current = getState().waveform;
        if (!current || current.path !== path) {
          return;
        }
        if (peaks.length === 0) {
          set({waveform: {path, peaks: [], loading: false, error: true}});
          return;
        }
        waveformCache.set(path, peaks);
        if (waveformCache.size > 8) {
          const oldest = waveformCache.keys().next().value;
          if (oldest) {
            waveformCache.delete(oldest);
          }
        }
        set({waveform: {path, peaks, loading: false, error: false}});
      })
      .catch(() => {
        if (request !== waveformRequest) {
          return;
        }
        const current = getState().waveform;
        if (!current || current.path !== path) {
          return;
        }
        set({waveform: {path, peaks: [], loading: false, error: true}});
      });
  };

  const openTrackEditor = (index: number) => {
    const track = getState().queue[index];
    if (!track) {
      return;
    }
    const durationMs = track.durationMs;
    const startMs = track.trimStartMs ?? 0;
    const endMs = track.trimEndMs && track.trimEndMs > 0 ? track.trimEndMs : durationMs;
    const isCurrent = isPlayingViewedAlbum() && getState().player?.index === index;
    set({
      editIndex: index,
      eq: {
        index,
        isCurrent,
        available: true,
        bands: 4,
        preset: track.eqPreset,
        low: track.eqLow,
        lowMid: track.eqLowMid,
        mid: track.eqMid,
        high: track.eqHigh,
      },
      trim: {
        index,
        startMs,
        endMs,
        durationMs,
        effectiveMs: Math.max(0, endMs - startMs),
        isCurrent,
      },
      previewIndex: null,
    });
    loadWaveform(track.path);
  };

  const closeTrackEditor = async () => {
    waveformRequest += 1;
    const {previewIndex} = getState();
    set({
      editIndex: null,
      eq: null,
      trim: null,
      waveform: null,
      previewIndex: null,
    });
    if (previewIndex !== null && port.available) {
      try {
        set({player: await port.endPreview()});
      } catch {
        // The editor still closes; the native queue may already be gone.
      }
    }
  };

  /** Начинает прослушивание трека из редактора с произвольной позиции. */
  const previewTrackAt = async (index: number, positionMs: number) => {
    const {currentAlbumId, queue, playingAlbumId} = getState();
    if (!port.available || currentAlbumId === null || queue.length === 0) {
      return;
    }
    const target = Math.max(0, Math.min(index, queue.length - 1));
    try {
      if (playingAlbumId !== currentAlbumId) {
        set({
          player: await port.setQueue(queue),
          playingTracks: queue,
          playingAlbumId: currentAlbumId,
        });
      }
      set({
        player: await port.previewAt(target, Math.max(0, positionMs)),
        previewIndex: target,
      });
    } catch (error) {
      set({status: `Не прослушать: ${toAppError(error).message}`});
    }
  };

  const applyEq = async (patch: EqPatch, options: {commit?: boolean} = {}) => {
    const {editIndex, queue, tracks, playingTracks} = getState();
    if (editIndex === null) {
      return;
    }
    const track = queue[editIndex];
    if (!track) {
      return;
    }
    let preset = track.eqPreset;
    let low = track.eqLow;
    let lowMid = track.eqLowMid;
    let mid = track.eqMid;
    let high = track.eqHigh;
    if (patch.preset) {
      const values = EQ_PRESETS[patch.preset as EqPreset];
      if (values) {
        preset = values.preset;
        low = values.low;
        lowMid = values.lowMid;
        mid = values.mid;
        high = values.high;
      }
    }
    if (patch.low !== undefined) {
      low = clampEq(patch.low);
      preset = 'custom';
    }
    if (patch.lowMid !== undefined) {
      lowMid = clampEq(patch.lowMid);
      preset = 'custom';
    }
    if (patch.mid !== undefined) {
      mid = clampEq(patch.mid);
      preset = 'custom';
    }
    if (patch.high !== undefined) {
      high = clampEq(patch.high);
      preset = 'custom';
    }
    const eq: EqState = {
      index: editIndex,
      isCurrent: isPlayingViewedAlbum() && getState().player?.index === editIndex,
      available: true,
      bands: 4,
      preset,
      low,
      lowMid,
      mid,
      high,
    };
    const edited = {eqPreset: preset, eqLow: low, eqLowMid: lowMid, eqMid: mid, eqHigh: high};
    const nextQueue = queue.map((item, i) => (i === editIndex ? {...item, ...edited} : item));
    const nextTracks = tracks.map(item => (item.path === track.path ? {...item, ...edited} : item));
    const nextPlaying = playingTracks.map(item =>
      item.path === track.path ? {...item, ...edited} : item,
    );
    set({eq, queue: nextQueue, tracks: nextTracks, playingTracks: nextPlaying});
    if (options.commit !== false) {
      await persistTracks(nextTracks);
    }
    if (port.available && isPlayingViewedAlbum()) {
      try {
        if (patch.preset) {
          await port.setEq(editIndex, {preset});
        } else {
          await port.setEq(editIndex, {low, lowMid, mid, high});
        }
      } catch {
        // Audible application is best-effort; the Track stays the source of truth.
      }
    }
  };

  const applyTrim = async (patch: TrimPatch) => {
    const {editIndex, queue, tracks, playingTracks} = getState();
    if (editIndex === null) {
      return;
    }
    const track = queue[editIndex];
    if (!track) {
      return;
    }
    const durationMs = track.durationMs;
    const minLength = Math.min(MIN_TRIM_LENGTH_MS, durationMs);
    let startMs = Math.max(0, Math.min(durationMs, patch.startMs ?? track.trimStartMs ?? 0));
    let endMs =
      patch.endMs ?? (track.trimEndMs && track.trimEndMs > 0 ? track.trimEndMs : durationMs);
    if (endMs <= 0 || endMs > durationMs) {
      endMs = durationMs;
    }
    if (endMs - startMs < minLength) {
      if (patch.startMs !== undefined) {
        startMs = Math.max(0, endMs - minLength);
      } else {
        endMs = Math.min(durationMs, startMs + minLength);
      }
    }
    const trim: TrimState = {
      index: editIndex,
      startMs,
      endMs,
      durationMs,
      effectiveMs: Math.max(0, endMs - startMs),
      isCurrent: isPlayingViewedAlbum() && getState().player?.index === editIndex,
    };
    const edited = {trimStartMs: startMs, trimEndMs: endMs};
    const nextQueue = queue.map((item, i) => (i === editIndex ? {...item, ...edited} : item));
    const nextTracks = tracks.map(item => (item.path === track.path ? {...item, ...edited} : item));
    const nextPlaying = playingTracks.map(item =>
      item.path === track.path ? {...item, ...edited} : item,
    );
    set({
      trim,
      queue: nextQueue,
      tracks: nextTracks,
      playingTracks: nextPlaying,
    });
    await persistTracks(nextTracks);
    if (port.available && isPlayingViewedAlbum()) {
      try {
        await port.setTrim(editIndex, {startMs, endMs});
      } catch {
        // Best-effort audible application; the Track stays the source of truth.
      }
    }
  };

  /** Подписка на состояние натива; сохраняет индекс/позицию по альбому, который реально играет. */
  const attach = () =>
    port.subscribe(state => {
      set({player: state});
      const albumId = getState().playingAlbumId;
      if (albumId) {
        storage.saveIndex(albumId, state.index);
        storage.savePosition(albumId, state.positionMs);
      }
    });

  return {
    addTrack,
    renameTrack,
    addLibraryTrackToAlbum,
    addTracksToAlbum,
    deleteLibraryTracks,
    restore,
    createAlbum,
    renameAlbum,
    changeAlbumCover,
    deleteAlbum,
    openAlbum,
    playTrack,
    playTrackAt,
    playAlbum,
    toggle,
    next,
    previous,
    seek,
    removeTrack,
    removeTracks,
    moveTrack,
    openTrackEditor,
    closeTrackEditor,
    previewTrackAt,
    applyEq,
    applyTrim,
    attach,
  };
}
