/**
 * Классификация входящего «Поделиться» и определение TikTok-ссылки.
 *
 * Фаза 0: точная копия `mobile/App.tsx:224` (`/tiktok\.com/i`) и
 * `mobile/App.tsx:270-282` (ветки `link` / `cookie` / файл).
 * Ожидаемые значения — `testdata/golden/source-routing.json`.
 */

export type SharePayload =
  | {kind: 'file'; fileName: string; title: string; bytes: number}
  | {kind: 'link'; value: string}
  | null;

export type ShareRoute = 'none' | 'link' | 'cookies' | 'file';

export function classifyShare(payload: SharePayload): ShareRoute {
  if (!payload) {
    return 'none';
  }
  if (payload.kind === 'link') {
    return 'link';
  }
  if (/cookie/i.test(payload.fileName)) {
    return 'cookies';
  }
  return 'file';
}

export const TIKTOK_URL_PATTERN = /tiktok\.com/i;

/** Canonical page used for the in-app cookie browser. */
export const TIKTOK_URL = 'https://www.tiktok.com';

export function isTiktokUrl(url: string): boolean {
  return TIKTOK_URL_PATTERN.test(url);
}
