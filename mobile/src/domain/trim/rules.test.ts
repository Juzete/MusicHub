import {describe, expect, it} from 'vitest';
import {
  MIN_TRIM_LENGTH_MS,
  TRIM_HANDLE_STEP_MS,
  TRIM_STEP_MS,
  msToRatio,
  ratioToMs,
  trimEndFromPosition,
  trimReset,
  trimStartFromPosition,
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

describe('маркеры waveform', () => {
  it('начало квантуется к 0,1 с и не подходит к концу ближе минимума', () => {
    expect(trimStartFromPosition(1500, 10000, 10000)).toBe(1500);
    expect(trimStartFromPosition(1549, 10000, 10000)).toBe(1500);
    expect(trimStartFromPosition(9550, 10000, 10000)).toBe(9000);
    expect(trimStartFromPosition(-500, 10000, 10000)).toBe(0);
    expect(TRIM_HANDLE_STEP_MS).toBe(100);
  });

  it('конец квантуется и не отрывается от начала ближе минимума', () => {
    expect(trimEndFromPosition(5000, 2000, 10000)).toBe(5000);
    expect(trimEndFromPosition(2500, 2000, 10000)).toBe(3000);
    expect(trimEndFromPosition(20000, 2000, 10000)).toBe(10000);
  });

  it('короткий трек не получает минимум длиннее себя', () => {
    expect(trimStartFromPosition(200, 600, 600)).toBe(0);
    expect(trimEndFromPosition(50, 0, 600)).toBe(600);
  });

  it('переводит долю ширины в миллисекунды и обратно', () => {
    expect(ratioToMs(0.25, 10000)).toBe(2500);
    expect(ratioToMs(2, 10000)).toBe(10000);
    expect(msToRatio(2500, 10000)).toBe(0.25);
    expect(msToRatio(100, 0)).toBe(0);
  });
});
