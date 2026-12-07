import {createShareAdapter, type EventEmitterLike, type ShareNative} from './share-adapter';

function fakeEmitter() {
  const remove = jest.fn();
  const addListener = jest.fn().mockReturnValue({remove});
  const emitter: EventEmitterLike = {addListener};
  return {emitter, addListener, remove};
}

function fakeNative(): ShareNative {
  return {
    consume: jest.fn().mockResolvedValue(null),
    readClipboard: jest.fn().mockResolvedValue('text'),
  };
}

describe('createShareAdapter', () => {
  it('consume/readClipboard делегируют', async () => {
    const port = createShareAdapter(fakeNative(), fakeEmitter().emitter);

    await expect(port.consume()).resolves.toBeNull();
    await expect(port.readClipboard()).resolves.toBe('text');
  });

  it('без модуля: consume отклоняется, readClipboard даёт null', async () => {
    const port = createShareAdapter(undefined, fakeEmitter().emitter);

    expect(port.available).toBe(false);
    await expect(port.consume()).rejects.toMatchObject({code: 'SHARE_UNAVAILABLE'});
    await expect(port.readClipboard()).resolves.toBeNull();
  });

  it('onPendingShare подписывается и возвращает отписку', () => {
    const {emitter, addListener, remove} = fakeEmitter();
    const port = createShareAdapter(fakeNative(), emitter);
    const listener = jest.fn();

    const unsubscribe = port.onPendingShare(listener);

    expect(addListener).toHaveBeenCalledWith('sharePending', listener);
    unsubscribe();
    expect(remove).toHaveBeenCalledTimes(1);
  });
});
