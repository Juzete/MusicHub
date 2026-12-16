import type {Track} from '../../domain/album/types';
import type {
  EqPatch,
  EqState,
  PlayerPort,
  PlayerState,
  Restored,
  TrimPatch,
  TrimState,
} from '../../ports/player-port';
import {nativeCall, toAppError} from '../errors';
import {decodeEqState, decodePlayerState, decodeTrack, decodeTrimState} from './contract';
import type {EventEmitterLike} from './events';

/** Форма нативного модуля `Player` в том виде, в каком её обещает `PlayerModule.kt`. */
export type PlayerNative = {
  setQueue(tracks: Track[]): Promise<PlayerState>;
  syncQueue(tracks: Track[]): Promise<PlayerState>;
  removeTrack(index: number): Promise<PlayerState>;
  restore(): Promise<Restored>;
  play(): Promise<PlayerState>;
  pause(): Promise<PlayerState>;
  next(): Promise<PlayerState>;
  previous(): Promise<PlayerState>;
  seek(positionMs: number): Promise<PlayerState>;
  move(from: number, to: number): Promise<PlayerState>;
  getState(): Promise<PlayerState>;
  getEq(index: number): Promise<EqState>;
  setEq(index: number, options: EqPatch): Promise<EqState>;
  getTrim(index: number): Promise<TrimState>;
  setTrim(index: number, options: TrimPatch): Promise<TrimState>;
  restoreAt(index: number, positionMs: number): Promise<PlayerState>;
  playAt(index: number, positionMs: number): Promise<PlayerState>;
  previewAt(index: number, positionMs: number): Promise<PlayerState>;
  endPreview(): Promise<PlayerState>;
};

export function createPlayerAdapter(
  native: PlayerNative | undefined,
  events: EventEmitterLike,
): PlayerPort {
  const requireNative = (): PlayerNative => {
    if (!native) {
      throw toAppError({
        code: 'PLAYER_UNAVAILABLE',
        message: 'Модуль Player недоступен',
      });
    }
    return native;
  };

  const call = <T>(run: (module: PlayerNative) => Promise<T>) =>
    nativeCall('PLAYER_FAILED', () => run(requireNative()));

  return {
    available: native != null,
    setQueue: tracks => call(module => module.setQueue(tracks)).then(decodePlayerState),
    syncQueue: tracks => call(module => module.syncQueue(tracks)).then(decodePlayerState),
    removeTrack: index => call(module => module.removeTrack(index)).then(decodePlayerState),
    restore: () =>
      native
        ? call(module => module.restore()).then(payload =>
            payload
              ? {
                  state: decodePlayerState(payload.state),
                  queue: payload.queue.map(decodeTrack),
                }
              : null,
          )
        : Promise.resolve(null),
    play: () => call(module => module.play()).then(decodePlayerState),
    pause: () => call(module => module.pause()).then(decodePlayerState),
    next: () => call(module => module.next()).then(decodePlayerState),
    previous: () => call(module => module.previous()).then(decodePlayerState),
    seek: positionMs => call(module => module.seek(positionMs)).then(decodePlayerState),
    move: (from, to) => call(module => module.move(from, to)).then(decodePlayerState),
    getState: () =>
      native ? call(module => module.getState()).then(decodePlayerState) : Promise.resolve(null),
    getEq: index => call(module => module.getEq(index)).then(decodeEqState),
    setEq: (index, options) => call(module => module.setEq(index, options)).then(decodeEqState),
    getTrim: index => call(module => module.getTrim(index)).then(decodeTrimState),
    setTrim: (index, options) =>
      call(module => module.setTrim(index, options)).then(decodeTrimState),
    restoreAt: (index, positionMs) =>
      call(module => module.restoreAt(index, positionMs)).then(decodePlayerState),
    playAt: (index, positionMs) =>
      call(module => module.playAt(index, positionMs)).then(decodePlayerState),
    previewAt: (index, positionMs) =>
      call(module => module.previewAt(index, positionMs)).then(decodePlayerState),
    endPreview: () => call(module => module.endPreview()).then(decodePlayerState),
    subscribe: listener => {
      if (!native) {
        return () => {};
      }
      let active = true;
      let inFlight = false;

      const push = async () => {
        if (!active || inFlight) {
          return;
        }
        inFlight = true;
        try {
          const raw = await native.getState();
          if (active) {
            listener(decodePlayerState(raw));
          }
        } catch {
          // Плеер ещё не привязан — ждём первого трека.
        } finally {
          inFlight = false;
        }
      };

      // The engine emits `PlayerStateChanged` (including a position heartbeat while playing),
      // so the UI no longer polls `getState()` on a timer.
      const subscription = events.addListener('PlayerStateChanged', push);
      void push();
      return () => {
        active = false;
        subscription.remove();
      };
    },
  };
}
