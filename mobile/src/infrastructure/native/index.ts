import {DeviceEventEmitter, NativeModules} from 'react-native';
import {createAlbumCoverAdapter, type AlbumCoverNative} from './album-cover-adapter';
import {createCookieAdapter, type CookieNative} from './cookie-adapter';
import type {EventEmitterLike} from './events';
import {createFilesAdapter} from './files-adapter';
import {createImportAdapter, type ImportEventsLike, type ImportNative} from './import-adapter';
import {createPlayerAdapter, type PlayerNative} from './player-adapter';
import {createShareAdapter, type ShareNative} from './share-adapter';
import {createWaveformAdapter} from './waveform-adapter';

/**
 * Composition root нативного слоя (ARCHITECTURE P7): единственное место, где читается
 * `NativeModules`. Выше по слоям используются только порты.
 */

type NativeShape = {
  Player?: PlayerNative;
  AudioImport?: ImportNative['AudioImport'];
  LinkImport?: ImportNative['LinkImport'];
  WebCapture?: ImportNative['WebCapture'];
  ShareImport?: ShareNative;
  CookieHarvester?: CookieNative;
  AlbumCoverPicker?: AlbumCoverNative;
};

const native = NativeModules as unknown as NativeShape;

const events: EventEmitterLike = {
  addListener: (event, listener) => DeviceEventEmitter.addListener(event, listener),
};

const importEvents: ImportEventsLike = {
  addListener: (event, listener) => DeviceEventEmitter.addListener(event, listener),
};

export const playerPort = createPlayerAdapter(native.Player, events);
export const importPort = createImportAdapter(
  {
    AudioImport: native.AudioImport,
    LinkImport: native.LinkImport,
    WebCapture: native.WebCapture,
  },
  importEvents,
);
export const sharePort = createShareAdapter(native.ShareImport, events);
export const cookiePort = createCookieAdapter(native.CookieHarvester);
export const albumCoverPort = createAlbumCoverAdapter(native.AlbumCoverPicker);
export const waveformPort = createWaveformAdapter(
  native.AudioImport?.waveform
    ? {waveform: (path, buckets) => native.AudioImport!.waveform!(path, buckets)}
    : undefined,
);
export const filesPort = createFilesAdapter(
  native.AudioImport ? {deleteFiles: paths => native.AudioImport!.deleteFiles(paths)} : undefined,
);
