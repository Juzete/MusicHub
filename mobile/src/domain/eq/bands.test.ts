import {describe, expect, it} from 'vitest';
import golden from '../../../../testdata/golden/eq-response.json';
import {
  EQ_BANDS,
  EQ_GRAPH_MAX_HZ,
  EQ_GRAPH_MIN_HZ,
  eqCurve,
  eqGainAt,
  type EqBandKey,
} from './bands';

const data = golden as unknown as {
  bands: {key: EqBandKey; hz: number}[];
  cases: {gains: number[]; frequencyHz: number; expected: number}[];
};

const valuesFor = (gains: number[]) =>
  Object.fromEntries(data.bands.map((band, index) => [band.key, gains[index]])) as Record<
    EqBandKey,
    number
  >;

describe('EQ_BANDS', () => {
  it('совпадает с общим golden-корпусом', () => {
    expect(EQ_BANDS.map(band => ({key: band.key, hz: band.frequencyHz}))).toEqual(data.bands);
  });
});

describe('eqGainAt', () => {
  it('интерполирует частоты по логарифмической шкале как натив', () => {
    for (const c of data.cases) {
      expect(eqGainAt(valuesFor(c.gains), c.frequencyHz)).toBeCloseTo(c.expected, 4);
    }
  });

  it('на краях диапазона держит крайние полосы', () => {
    const values = valuesFor([9, 6, 0, 1]);
    expect(eqGainAt(values, 10)).toBe(9);
    expect(eqGainAt(values, 20000)).toBe(1);
  });
});

describe('eqCurve', () => {
  it('возвращает запрошенное число точек в диапазоне графика', () => {
    const curve = eqCurve(valuesFor([9, 6, 0, 1]), 64);
    expect(curve).toHaveLength(64);
    expect(curve[0]).toBeCloseTo(eqGainAt(valuesFor([9, 6, 0, 1]), EQ_GRAPH_MIN_HZ), 4);
    expect(curve[63]).toBeCloseTo(eqGainAt(valuesFor([9, 6, 0, 1]), EQ_GRAPH_MAX_HZ), 4);
  });

  it('плоский пресет даёт ровную линию', () => {
    expect(eqCurve(valuesFor([0, 0, 0, 0]), 16).every(value => value === 0)).toBe(true);
  });
});
