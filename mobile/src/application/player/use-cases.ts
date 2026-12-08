import {resolveAlbumTracks} from '../../domain/album/queue';
import {moveTrack as reorderTracks} from '../../domain/album/reorder';
import {newAlbum, type Album, type Track} from '../../domain/album/types';
import {toAppError} from '../../ports/errors';
import type {EqPatch, PlayerPort, TrimPatch} from '../../ports/player-port';
import type {StoragePort} from '../../ports/storage-port';
import type {PlayerStore} from './player-store';

export type PlaybackUseCases = ReturnType<typeof createPlayerUseCases>;

const DEFAULT_ALBUM_TITLE = 'Мой альбом';

/**
 * Сценарии библиотеки/альбомов и воспроизведения (ADR-0009). Единственный владелец очереди на
 * JS-стороне — нативный движок; `queue` в store — его проекция, а треки/альбомы/позиция
 * сохраняются в SQLite + MMKV через порт.
 */
export function createPlayerUseCases({
  port,
  store,
  storage,
}: {
  port: PlayerPort;
  store: PlayerStore;
  storage: StoragePort;
}) {
  const {getState, set} = store;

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

  /** Открывает альбом: резолвит очередь по библиотеке и отдаёт её нативному движку. */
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
    // Read the saved position BEFORE `setQueue`: the queue event reports index/position 0, and the
    // `attach` subscription would otherwise persist those zeros over the real stored value
    // (ARCHITECTURE §8.1).
    const index = storage.loadIndex(albumId);
    const position = storage.loadPosition(albumId);
    set({currentAlbumId: albumId, queue, editIndex: null, eq: null, trim: null});
    if (!port.available) {
      return;
    }
    try {
      set({player: await port.setQueue(queue)});
      if (index > 0 || position > 0) {
        set({player: await port.restoreAt(index, position)});
      }
    } catch (error) {
      set({status: `Альбом не восстановился: ${toAppError(error).message}`});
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
      await openAlbum(await ensureDefaultAlbum());
      return;
    }
    const current = storage.loadCurrentAlbumId();
    const albumId = current && albums.some(album => album.id === current) ? current : albums[0].id;
    await openAlbum(albumId);
  };

  const addTrack = async (track: Track) => {
    const tracks = [...getState().tracks, track];
    set({tracks});
    await persistTracks(tracks);

    const albumId = getState().currentAlbumId ?? (await ensureDefaultAlbum());
    let orderedPaths: string[] = [];
    try {
      orderedPaths = await storage.loadAlbumTracks(albumId);
    } catch {
      orderedPaths = [];
    }
    orderedPaths = [...orderedPaths, track.path];
    await storage.saveAlbumTracks(albumId, orderedPaths);
    set({albumCounts: {...getState().albumCounts, [albumId]: orderedPaths.length}});

    // The album's cover defaults to the first covered track (ADR-0010).
    const storedAlbum = getState().albums.find(item => item.id === albumId);
    if (storedAlbum && !storedAlbum.coverPath && track.coverPath) {
      const updated = {...storedAlbum, coverPath: track.coverPath, coverColor: track.coverColor};
      set({albums: getState().albums.map(item => (item.id === albumId ? updated : item))});
      await persistAlbum(updated);
    }

    const queue = resolveAlbumTracks(getState().tracks, orderedPaths);
    set({queue});
    if (port.available) {
      try {
        set({player: await port.syncQueue(queue)});
      } catch (error) {
        set({status: `Не синхронизировалось: ${toAppError(error).message}`});
      }
    }
  };

  /** Открывает альбом, содержащий трек, и играет с нужного индекса. Возвращает id альбома. */
  const playTrack = async (path: string): Promise<string | null> => {
    let albumId: string | null = null;
    try {
      albumId = await storage.findTrackAlbum(path);
    } catch {
      albumId = null;
    }
    if (!albumId) {
      set({status: 'Трек не найден ни в одном альбоме'});
      return null;
    }
    await openAlbum(albumId);
    if (port.available) {
      const index = getState().queue.findIndex(track => track.path === path);
      if (index >= 0) {
        try {
          set({player: await port.restoreAt(index, 0)});
          set({player: await port.play()});
        } catch (error) {
          set({status: `Не играет: ${toAppError(error).message}`});
        }
      }
    }
    return albumId;
  };

  const playAlbum = async () => {
    if (!port.available) {
      return;
    }
    if (getState().queue.length === 0) {
      set({status: 'Альбом пуст'});
      return;
    }
    try {
      set({player: await port.play()});
    } catch (error) {
      set({status: `Не играет: ${toAppError(error).message}`});
    }
  };

  const toggle = async () => {
    if (!port.available) {
      return;
    }
    if (getState().queue.length === 0) {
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

  const removeTrack = async (index: number) => {
    const {queue, currentAlbumId} = getState();
    if (currentAlbumId === null) {
      return;
    }
    const nextQueue = queue.filter((_, i) => i !== index);
    set({
      queue: nextQueue,
      albumCounts: {...getState().albumCounts, [currentAlbumId]: nextQueue.length},
      editIndex: null,
      status: 'Трек удалён из альбома',
    });
    await storage.saveAlbumTracks(
      currentAlbumId,
      nextQueue.map(track => track.path),
    );
    if (!port.available) {
      return;
    }
    try {
      set({player: await port.removeTrack(index)});
    } catch (error) {
      set({status: `Не удалилось: ${toAppError(error).message}`});
    }
  };

  const openTrackEditor = (index: number) => {
    set({editIndex: index});
    port
      .getEq(index)
      .then(eq => {
        if (getState().editIndex === index) {
          set({eq});
        }
      })
      .catch(() => {
        if (getState().editIndex === index) {
          set({eq: null});
        }
      });
    port
      .getTrim(index)
      .then(trim => {
        if (getState().editIndex === index) {
          set({trim});
        }
      })
      .catch(() => {
        if (getState().editIndex === index) {
          set({trim: null});
        }
      });
  };

  const closeTrackEditor = () => set({editIndex: null, eq: null, trim: null});

  const applyEq = async (options: EqPatch) => {
    const {editIndex, queue, tracks} = getState();
    if (!port.available || editIndex === null) {
      return;
    }
    try {
      const eq = await port.setEq(editIndex, options);
      set({eq});
      const edited = queue[editIndex];
      const patch = {eqPreset: eq.preset, eqLow: eq.low, eqMid: eq.mid, eqHigh: eq.high};
      const nextQueue = queue.map((track, i) => (i === editIndex ? {...track, ...patch} : track));
      const nextTracks = tracks.map(track =>
        track.path === edited.path ? {...track, ...patch} : track,
      );
      set({queue: nextQueue, tracks: nextTracks});
      await persistTracks(nextTracks);
    } catch (error) {
      set({status: `Эквалайзер не применился: ${toAppError(error).message}`});
    }
  };

  const applyTrim = async (patch: TrimPatch) => {
    const {editIndex, queue, tracks} = getState();
    if (!port.available || editIndex === null) {
      return;
    }
    try {
      const trim = await port.setTrim(editIndex, patch);
      set({trim});
      const edited = queue[editIndex];
      const trimPatch = {trimStartMs: trim.startMs, trimEndMs: trim.endMs};
      const nextQueue = queue.map((track, i) =>
        i === editIndex ? {...track, ...trimPatch} : track,
      );
      const nextTracks = tracks.map(track =>
        track.path === edited.path ? {...track, ...trimPatch} : track,
      );
      set({queue: nextQueue, tracks: nextTracks});
      await persistTracks(nextTracks);
    } catch (error) {
      set({status: `Трим не применился: ${toAppError(error).message}`});
    }
  };

  /** Переставляет треки в открытом альбоме; нативная очередь двигается тем же правилом. */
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
    if (!port.available) {
      return;
    }
    try {
      set({player: await port.move(from, to)});
    } catch (error) {
      set({status: `Не переставилось: ${toAppError(error).message}`});
    }
  };

  /** Подписка на состояние натива; заодно сохраняет индекс и позицию в MMKV по текущему альбому. */
  const attach = () =>
    port.subscribe(state => {
      set({player: state});
      const albumId = getState().currentAlbumId;
      if (albumId) {
        storage.saveIndex(albumId, state.index);
        storage.savePosition(albumId, state.positionMs);
      }
    });

  return {
    addTrack,
    restore,
    createAlbum,
    openAlbum,
    playTrack,
    playAlbum,
    toggle,
    next,
    previous,
    seek,
    removeTrack,
    moveTrack,
    openTrackEditor,
    closeTrackEditor,
    applyEq,
    applyTrim,
    attach,
  };
}
