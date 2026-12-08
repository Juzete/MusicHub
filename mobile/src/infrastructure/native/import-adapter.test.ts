import type {CookieState, ExtractResult, ResolvedLink} from '../../ports/import-port';
import {createImportAdapter, type ImportNative} from './import-adapter';

const extract: ExtractResult = {
  outputPath: '/a.m4a',
  mime: 'audio/mp4a-latm',
  sourceDurationMs: 1000,
  outputDurationMs: 2000,
  bytes: 3000,
  samples: 4,
};
const cookies: CookieState = {present: true, cookies: 5, hasTiktok: false};
const link: ResolvedLink = {
  path: '/a.m4a',
  fileName: 'a.m4a',
  title: 'A',
  bytes: 10,
  durationMs: 20,
};

function fakeNative(): ImportNative {
  return {
    AudioImport: {
      extractAudio: jest.fn().mockResolvedValue(extract),
      deleteFiles: jest.fn().mockResolvedValue([]),
      cancelImport: jest.fn().mockResolvedValue(null),
    },
    LinkImport: {
      resolve: jest.fn().mockResolvedValue(link),
      setCookies: jest.fn().mockResolvedValue(cookies),
      getCookieStatus: jest.fn().mockResolvedValue(cookies),
      clearCookies: jest.fn().mockResolvedValue(null),
    },
    WebCapture: {
      capture: jest.fn().mockResolvedValue('https://cdn/v.mp4'),
      download: jest.fn().mockResolvedValue({fileName: 'v.mp4', bytes: 10}),
    },
  };
}

function fakeEvents() {
  return {addListener: jest.fn(() => ({remove: jest.fn()}))};
}

describe('createImportAdapter', () => {
  it('выставляет флаги доступности', () => {
    const port = createImportAdapter(fakeNative(), fakeEvents());

    expect(port.audioAvailable).toBe(true);
    expect(port.linkAvailable).toBe(true);
    expect(port.captureAvailable).toBe(true);
  });

  it('делегирует вызовы и возвращает DTO', async () => {
    const native = fakeNative();
    const port = createImportAdapter(native, fakeEvents());

    await expect(port.extractAudio('in.mp4')).resolves.toEqual(extract);
    await expect(port.resolveLink('https://x')).resolves.toEqual(link);
    await expect(port.setCookies('cookies.txt')).resolves.toEqual(cookies);
    expect(native.AudioImport?.extractAudio).toHaveBeenCalledWith('in.mp4');
  });

  it('подписывается на прогресс и отменяет импорт', async () => {
    const native = fakeNative();
    const events = fakeEvents();
    const port = createImportAdapter(native, events);
    const listener = jest.fn();

    const off = port.onProgress(listener);
    expect(events.addListener).toHaveBeenCalledWith('ImportProgress', listener);
    off();

    await port.cancelImport();
    expect(native.AudioImport?.cancelImport).toHaveBeenCalled();
  });

  it('без модулей: cookies — null/no-op, импорт отклоняется', async () => {
    const port = createImportAdapter({}, fakeEvents());

    expect(port.audioAvailable).toBe(false);
    await expect(port.setCookies('c.txt')).resolves.toBeNull();
    await expect(port.getCookieStatus()).resolves.toBeNull();
    await expect(port.clearCookies()).resolves.toBeUndefined();
    await expect(port.extractAudio('x')).rejects.toMatchObject({code: 'AUDIO_UNAVAILABLE'});
    await expect(port.resolveLink('x')).rejects.toMatchObject({code: 'LINK_UNAVAILABLE'});
    await expect(port.capture('x')).rejects.toMatchObject({code: 'CAPTURE_UNAVAILABLE'});
  });
});
