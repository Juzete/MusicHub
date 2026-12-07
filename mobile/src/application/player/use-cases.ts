import type {Track} from '../../domain/album/types';
import {toAppError} from '../../ports/errors';
import type {EqPatch, PlayerPort, TrimPatch} from '../../ports/player-port';
import type {StoragePort} from '../../ports/storage-port';
import type {PlayerStore} from './player-store';

export type PlaybackUseCases = ReturnType<typeof createPlayerUseCases>;

/**
 * Сценарии воспроизведения и правки трека. Единственный владелец очереди на JS-стороне —
 * нативный движок; `album` в store — его проекция, а альбом и позиция сохраняются в storage
 * (SQLite + MMKV) через порт.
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

  const persistAlbum = async (album: Track[]) => {
    try {
      await storage.saveAlbum(album);
    } catch {
      // Persistence failure must not block playback: the native engine still holds the queue.
    }
  };

  const addTrack = async (track: Track) => {
    const next = [...getState().album, track];
    set({album: next});
    await persistAlbum(next);
    if (port.available) {
      await port.syncQueue(next);
    }
  };

  const restore = async () => {
    let stored: Track[] = [];
    try {
      stored = await storage.loadAlbum();
    } catch {
      stored = [];
    }

    if (stored.length > 0) {
      set({album: stored});
      if (!port.available) {
        return;
      }
      // Read the saved position BEFORE `setQueue`: the native queue emits a state event with
      // position 0, which the `attach` subscription would otherwise persist over the real value.
      const index = storage.loadIndex();
      const position = storage.loadPosition();
      try {
        set({player: await port.setQueue(stored)});
        if (index > 0 || position > 0) {
          set({player: await port.restoreAt(index, position)});
        }
      } catch (error) {
        set({status: `Альбом не восстановился: ${toAppError(error).message}`});
      }
      return;
    }

    // Migration fallback: the previous version kept the queue in native SharedPreferences.
    if (!port.available) {
      return;
    }
    try {
      const restored = await port.restore();
      if (restored && restored.queue.length > 0) {
        set({
          album: restored.queue,
          player: restored.state,
          status: `Продолжаем с «${restored.state.title}»`,
        });
        await persistAlbum(restored.queue);
        storage.saveIndex(restored.state.index);
        storage.savePosition(restored.state.positionMs);
      }
    } catch (error) {
      set({status: `Альбом не восстановился: ${toAppError(error).message}`});
    }
  };

  const playAlbum = async () => {
    if (!port.available) {
      return;
    }
    if (getState().album.length === 0) {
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
    if (getState().album.length === 0) {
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

  const removeTrack = async (index: number) => {
    if (!port.available) {
      return;
    }
    try {
      set({player: await port.removeTrack(index)});
      const album = getState().album.filter((_, i) => i !== index);
      set({album, editIndex: null, status: 'Трек удалён'});
      await persistAlbum(album);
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
    const {editIndex} = getState();
    if (!port.available || editIndex === null) {
      return;
    }
    try {
      const eq = await port.setEq(editIndex, options);
      set({eq});
      const album = getState().album.map((track, i) =>
        i === editIndex
          ? {
              ...track,
              eqPreset: eq.preset,
              eqLow: eq.low,
              eqMid: eq.mid,
              eqHigh: eq.high,
            }
          : track,
      );
      set({album});
      await persistAlbum(album);
    } catch (error) {
      set({status: `Эквалайзер не применился: ${toAppError(error).message}`});
    }
  };

  const applyTrim = async (patch: TrimPatch) => {
    const {editIndex} = getState();
    if (!port.available || editIndex === null) {
      return;
    }
    try {
      const trim = await port.setTrim(editIndex, patch);
      set({trim});
      const album = getState().album.map((track, i) =>
        i === editIndex ? {...track, trimStartMs: trim.startMs, trimEndMs: trim.endMs} : track,
      );
      set({album});
      await persistAlbum(album);
    } catch (error) {
      set({status: `Трим не применился: ${toAppError(error).message}`});
    }
  };

  /** Подписка на состояние натива; заодно сохраняет индекс и позицию в MMKV. */
  const attach = () =>
    port.subscribe(state => {
      set({player: state});
      storage.saveIndex(state.index);
      storage.savePosition(state.positionMs);
    });

  return {
    addTrack,
    restore,
    playAlbum,
    toggle,
    next,
    removeTrack,
    openTrackEditor,
    closeTrackEditor,
    applyEq,
    applyTrim,
    attach,
  };
}
