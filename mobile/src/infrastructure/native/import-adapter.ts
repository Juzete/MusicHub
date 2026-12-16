import type {
  CookieState,
  ExtractResult,
  ImportPort,
  ImportProgress,
  ResolvedLink,
} from '../../ports/import-port';
import {nativeCall, toAppError} from '../errors';

export type AudioImportNative = {
  extractAudio: (fileName: string) => Promise<ExtractResult>;
  deleteFiles: (paths: string[]) => Promise<string[]>;
  cancelImport: () => Promise<null>;
  waveform?: (path: string, buckets: number) => Promise<number[]>;
};

export type LinkImportNative = {
  resolve: (url: string) => Promise<ResolvedLink>;
  setCookies: (fileName: string) => Promise<CookieState>;
  getCookieStatus: () => Promise<CookieState>;
  clearCookies: () => Promise<null>;
};

export type WebCaptureNative = {
  capture: (url: string) => Promise<string>;
  download: (url: string, fileName: string) => Promise<{fileName: string; bytes: number}>;
};

export type ImportNative = {
  AudioImport?: AudioImportNative;
  LinkImport?: LinkImportNative;
  WebCapture?: WebCaptureNative;
};

export type ImportEventsLike = {
  addListener(event: string, listener: (payload: ImportProgress) => void): {remove(): void};
};

const unavailable = (code: string, message: string): Promise<never> =>
  Promise.reject(toAppError({code, message}));

export function createImportAdapter(native: ImportNative, events: ImportEventsLike): ImportPort {
  const {AudioImport, LinkImport, WebCapture} = native;

  return {
    audioAvailable: AudioImport != null,
    linkAvailable: LinkImport != null,
    captureAvailable: WebCapture != null,

    extractAudio: fileName =>
      AudioImport
        ? nativeCall('IMPORT_FAILED', () => AudioImport.extractAudio(fileName))
        : unavailable('AUDIO_UNAVAILABLE', 'Модуль импорта не подключён'),
    resolveLink: url =>
      LinkImport
        ? nativeCall('IMPORT_FAILED', () => LinkImport.resolve(url))
        : unavailable('LINK_UNAVAILABLE', 'Модуль импорта по ссылке не подключён'),
    setCookies: fileName =>
      LinkImport
        ? nativeCall('IMPORT_FAILED', () => LinkImport.setCookies(fileName))
        : Promise.resolve(null),
    getCookieStatus: () =>
      LinkImport
        ? nativeCall('IMPORT_FAILED', () => LinkImport.getCookieStatus())
        : Promise.resolve(null),
    clearCookies: async () => {
      if (LinkImport) {
        await nativeCall('IMPORT_FAILED', async () => {
          await LinkImport.clearCookies();
        });
      }
    },
    capture: url =>
      WebCapture
        ? nativeCall('IMPORT_FAILED', () => WebCapture.capture(url))
        : unavailable('CAPTURE_UNAVAILABLE', 'Модуль перехвата видео не подключён'),
    download: (url, fileName) =>
      WebCapture
        ? nativeCall('IMPORT_FAILED', () => WebCapture.download(url, fileName))
        : unavailable('CAPTURE_UNAVAILABLE', 'Модуль перехвата видео не подключён'),
    cancelImport: async () => {
      if (AudioImport) {
        await nativeCall('IMPORT_FAILED', async () => {
          await AudioImport.cancelImport();
        });
      }
    },
    onProgress: listener => {
      const subscription = events.addListener('ImportProgress', listener);
      return () => subscription.remove();
    },
  };
}
