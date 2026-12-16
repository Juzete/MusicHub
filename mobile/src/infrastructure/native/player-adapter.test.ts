import type {EqState, PlayerState, TrimState} from '../../ports/player-port';
import type {EventEmitterLike} from './events';
import {createPlayerAdapter, type PlayerNative} from './player-adapter';

const state: PlayerState = {index: 0, title: 't', isPlaying: false, positionMs: 0, queueSize: 1};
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

function fakeEmitter() {
  const remove = jest.fn();
  const addListener = jest.fn().mockReturnValue({remove});
  const emitter: EventEmitterLike = {addListener};
  return {emitter, addListener, remove};
}

function fakeNative(): PlayerNative {
  return {
    setQueue: jest.fn().mockResolvedValue(state),
    syncQueue: jest.fn().mockResolvedValue(state),
    removeTrack: jest.fn().mockResolvedValue(state),
    restore: jest.fn().mockResolvedValue(null),
    play: jest.fn().mockResolvedValue(state),
    pause: jest.fn().mockResolvedValue(state),
    next: jest.fn().mockResolvedValue(state),
    previous: jest.fn().mockResolvedValue(state),
    seek: jest.fn().mockResolvedValue(state),
    move: jest.fn().mockResolvedValue(state),
    getState: jest.fn().mockResolvedValue(state),
    getEq: jest.fn().mockResolvedValue(eq),
    setEq: jest.fn().mockResolvedValue(eq),
    getTrim: jest.fn().mockResolvedValue(trim),
    setTrim: jest.fn().mockResolvedValue(trim),
    restoreAt: jest.fn().mockResolvedValue(state),
    playAt: jest.fn().mockResolvedValue(state),
    previewAt: jest.fn().mockResolvedValue(state),
    endPreview: jest.fn().mockResolvedValue(state),
  };
}

describe('createPlayerAdapter', () => {
  it('доступен при наличии модуля и делегирует вызовы', async () => {
    const native = fakeNative();
    const port = createPlayerAdapter(native, fakeEmitter().emitter);

    expect(port.available).toBe(true);
    await expect(port.play()).resolves.toMatchObject(state);
    expect(native.play).toHaveBeenCalledTimes(1);

    await port.setEq(0, {preset: 'bass'});
    expect(native.setEq).toHaveBeenCalledWith(0, {preset: 'bass'});
  });

  it('без модуля: restore/getState дают null, остальное отклоняется', async () => {
    const port = createPlayerAdapter(undefined, fakeEmitter().emitter);

    expect(port.available).toBe(false);
    await expect(port.restore()).resolves.toBeNull();
    await expect(port.getState()).resolves.toBeNull();
    await expect(port.play()).rejects.toMatchObject({code: 'PLAYER_UNAVAILABLE'});
  });

  it('нормализует ошибку нативного вызова', async () => {
    const native = fakeNative();
    jest.mocked(native.play).mockRejectedValueOnce({code: 'PLAYER_FAILED', message: 'broken'});
    const port = createPlayerAdapter(native, fakeEmitter().emitter);

    await expect(port.play()).rejects.toMatchObject({
      code: 'PLAYER_FAILED',
      message: 'broken',
    });
  });

  it('restoreAt выбирает индекс и позицию', async () => {
    const native = fakeNative();
    const port = createPlayerAdapter(native, fakeEmitter().emitter);

    await expect(port.restoreAt(1, 5000)).resolves.toMatchObject(state);
    expect(native.restoreAt).toHaveBeenCalledWith(1, 5000);
  });

  it('subscribe слушает PlayerStateChanged и отписывается', async () => {
    const native = fakeNative();
    const {emitter, addListener, remove} = fakeEmitter();
    const port = createPlayerAdapter(native, emitter);
    const listener = jest.fn();

    const off = port.subscribe(listener);
    await Promise.resolve();
    await Promise.resolve();
    expect(listener).toHaveBeenCalledWith(expect.objectContaining(state));

    const notify = addListener.mock.calls[0][1] as () => Promise<void>;
    await notify();
    expect(listener).toHaveBeenCalledTimes(2);

    off();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('subscribe без модуля — безопасный no-op', () => {
    const port = createPlayerAdapter(undefined, fakeEmitter().emitter);
    const off = port.subscribe(() => {});
    expect(() => off()).not.toThrow();
  });
});
