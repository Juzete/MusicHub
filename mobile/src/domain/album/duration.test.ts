import {describe, expect, it} from 'vitest';
import {durationLabel, seconds} from './duration';
import type {Track} from './types';
import fixture from '../../../../testdata/golden/duration.json';

type DurationCase = {
  name: string;
  input: {durationMs: number; trimStartMs?: number; trimEndMs?: number};
  expected: string;
};

const data = fixture as unknown as {
  cases: DurationCase[];
  seconds: {input: number; expected: string}[];
};

const base: Track = {
  path: '/p',
  title: 't',
  durationMs: 0,
  eqPreset: 'flat',
  eqLow: 0,
  eqLowMid: 0,
  eqMid: 0,
  eqHigh: 0,
};

describe('durationLabel — характеризация текущего поведения', () => {
  for (const c of data.cases) {
    it(c.name, () => {
      const track: Track = {...base, ...c.input};
      expect(durationLabel(track)).toBe(c.expected);
    });
  }
});

describe('seconds — характеризация текущего поведения', () => {
  for (const c of data.seconds) {
    it(`${c.input} мс -> ${c.expected}`, () => {
      expect(seconds(c.input)).toBe(c.expected);
    });
  }
});
