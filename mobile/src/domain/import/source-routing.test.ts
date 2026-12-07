import {describe, expect, it} from 'vitest';
import {classifyShare, isTiktokUrl, type SharePayload} from './source-routing';
import fixture from '../../../../testdata/golden/source-routing.json';

const data = fixture as unknown as {
  share: {name: string; payload: SharePayload; expected: string}[];
  tiktok: {url: string; expected: boolean}[];
};

describe('classifyShare — характеризация текущего поведения', () => {
  for (const c of data.share) {
    it(c.name, () => {
      expect(classifyShare(c.payload)).toBe(c.expected);
    });
  }
});

describe('isTiktokUrl — характеризация текущего поведения', () => {
  for (const c of data.tiktok) {
    it(c.url, () => {
      expect(isTiktokUrl(c.url)).toBe(c.expected);
    });
  }
});
