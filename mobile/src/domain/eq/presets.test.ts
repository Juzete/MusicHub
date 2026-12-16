import {describe, expect, it} from 'vitest';
import {
  EQ_MAX_DB,
  EQ_MIN_DB,
  EQ_PRESETS,
  EQ_STEP_DB,
  clampEq,
  eqStep,
  type EqPreset,
} from './presets';
import fixture from '../../../../testdata/golden/eq-presets.json';

const data = fixture as unknown as {
  presets: Record<string, {low: number; lowMid: number; mid: number; high: number}>;
  clamp: {minDb: number; maxDb: number};
  stepDb: number;
};

describe('пресеты эквалайзера', () => {
  it('значения всех пресетов совпадают с эталоном', () => {
    for (const key of Object.keys(data.presets)) {
      expect(EQ_PRESETS[key as EqPreset]).toMatchObject({
        preset: key,
        ...data.presets[key],
      });
    }
  });

  it('границы и шаг совпадают с эталоном', () => {
    expect(EQ_MIN_DB).toBe(data.clamp.minDb);
    expect(EQ_MAX_DB).toBe(data.clamp.maxDb);
    expect(EQ_STEP_DB).toBe(data.stepDb);
  });
});

describe('clampEq', () => {
  it('зажимает значение в −12..+12', () => {
    expect(clampEq(-100)).toBe(EQ_MIN_DB);
    expect(clampEq(-12)).toBe(-12);
    expect(clampEq(0)).toBe(0);
    expect(clampEq(12)).toBe(12);
    expect(clampEq(100)).toBe(EQ_MAX_DB);
  });
});

describe('eqStep', () => {
  it('шаг 1 дБ с клампом', () => {
    expect(eqStep(0, 1)).toBe(1);
    expect(eqStep(10, 3)).toBe(12);
    expect(eqStep(-10, -3)).toBe(-12);
    expect(eqStep(12, 1)).toBe(12);
    expect(eqStep(-12, -1)).toBe(-12);
  });
});
