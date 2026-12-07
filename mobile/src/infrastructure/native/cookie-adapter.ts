import type {CookiePort, HarvestResult} from '../../ports/cookie-port';
import {nativeCall, toAppError} from '../errors';

export type CookieNative = {
  harvest(url: string): Promise<HarvestResult>;
  clearWebCookies(): Promise<null>;
};

export function createCookieAdapter(native: CookieNative | undefined): CookiePort {
  return {
    available: native != null,
    harvest: url =>
      native
        ? nativeCall('COOKIE_FAILED', () => native.harvest(url))
        : Promise.reject(
            toAppError({
              code: 'COOKIE_UNAVAILABLE',
              message: 'Модуль сбора cookies недоступен',
            }),
          ),
    clearWebCookies: async () => {
      if (native) {
        await nativeCall('COOKIE_FAILED', async () => {
          await native.clearWebCookies();
        });
      }
    },
  };
}
