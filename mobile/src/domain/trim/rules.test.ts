import {describe, expect, it} from 'vitest';
import {
  MIN_TRIM_LENGTH_MS,
  TRIM_STEP_MS,
  trimReset,
  trimStepEndMinus,
  trimStepEndPlus,
  trimStepStartMinus,
  trimStepStartPlus,
} from './rules';
import fixture from '../../../../testdata/golden/trim-rules.json';

const data = fixture as unknown as {
  constants: {stepMs: number; minLengthMs: number};
  startMinus: {input: number; expected: number}[];
  startPlus: {input: {startMs: number; endMs: number}; expected: number}[];
  endMinus: {input: {startMs: number; endMs: number}; expected: number}[];
  endPlus: {input: {endMs: number; durationMs: number}; expected: number}[];
  reset: {input: {durationMs: number}; expected: {startMs: number; endMs: number}}[];
};

describe('константы трима', () => {
  it('совпадают с эталоном', () => {
    expect(TRIM_STEP_MS).toBe(data.constants.stepMs);
    expect(MIN_TRIM_LENGTH_MS).toBe(data.constants.minLengthMs);
  });
});

describe('trimStepStartMinus', () => {
  for (const c of data.startMinus) {
    it(`start ${c.input} -> ${c.expected}`, () => {
      expect(trimStepStartMinus(c.input)).toBe(c.expected);
    });
  }
});

describe('trimStepStartPlus', () => {
  for (const c of data.startPlus) {
    it(`start=${c.input.startMs}, end=${c.input.endMs} -> ${c.expected}`, () => {
      expect(trimStepStartPlus(c.input.startMs, c.input.endMs)).toBe(c.expected);
    });
  }
});

describe('trimStepEndMinus', () => {
  for (const c of data.endMinus) {
    it(`start=${c.input.startMs}, end=${c.input.endMs} -> ${c.expected}`, () => {
      expect(trimStepEndMinus(c.input.startMs, c.input.endMs)).toBe(c.expected);
    });
  }
});

describe('trimStepEndPlus', () => {
  for (const c of data.endPlus) {
    it(`end=${c.input.endMs}, duration=${c.input.durationMs} -> ${c.expected}`, () => {
      expect(trimStepEndPlus(c.input.endMs, c.input.durationMs)).toBe(c.expected);
    });
  }
});

describe('trimReset', () => {
  for (const c of data.reset) {
    it(`duration ${c.input.durationMs} -> сброс`, () => {
      expect(trimReset(c.input.durationMs)).toEqual(c.expected);
    });
  }
});
