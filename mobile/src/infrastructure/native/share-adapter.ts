import type {SharePayload, SharePort} from '../../ports/share-port';
import {nativeCall, toAppError} from '../errors';
import type {EventEmitterLike} from './events';

export type ShareNative = {
  consume(): Promise<SharePayload>;
  readClipboard(): Promise<string | null>;
};

export type {EventEmitterLike};

export function createShareAdapter(
  native: ShareNative | undefined,
  events: EventEmitterLike,
): SharePort {
  return {
    available: native != null,
    consume: () =>
      native
        ? nativeCall('SHARE_FAILED', () => native.consume())
        : Promise.reject(
            toAppError({
              code: 'SHARE_UNAVAILABLE',
              message: 'Модуль «Поделиться» недоступен',
            }),
          ),
    readClipboard: () =>
      native ? nativeCall('SHARE_FAILED', () => native.readClipboard()) : Promise.resolve(null),
    onPendingShare: listener => {
      const subscription = events.addListener('sharePending', listener);
      return () => subscription.remove();
    },
  };
}
