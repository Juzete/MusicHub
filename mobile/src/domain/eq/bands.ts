/**
 * Частотные полосы эквалайзера и кривая АЧХ.
 *
 * Четыре опорные точки — сознательное упрощение: Android Equalizer обычно имеет 5 аппаратных
 * полос, но пользователю нужны понятные 4 ползунка. Натив интерполирует эти точки в логарифмической
 * шкале на свои аппаратные полосы; тот же закон используется здесь для графика.
 */

export type EqBandKey = 'low' | 'lowMid' | 'mid' | 'high';

export type EqBandValues = Record<EqBandKey, number>;

export const EQ_BANDS: ReadonlyArray<{
  key: EqBandKey;
  frequencyHz: number;
  label: string;
}> = [
  {key: 'low', frequencyHz: 60, label: '60 Гц'},
  {key: 'lowMid', frequencyHz: 250, label: '250 Гц'},
  {key: 'mid', frequencyHz: 1000, label: '1 кГц'},
  {key: 'high', frequencyHz: 8000, label: '8 кГц'},
];

export const EQ_GRAPH_MIN_HZ = 20;
export const EQ_GRAPH_MAX_HZ = 16000;

/** Усиление в точке шкалы: линейная интерполяция между полосами по log10(частота). */
export function eqGainAt(values: EqBandValues, frequencyHz: number): number {
  const first = EQ_BANDS[0];
  const last = EQ_BANDS[EQ_BANDS.length - 1];
  if (frequencyHz <= first.frequencyHz) {
    return values[first.key];
  }
  if (frequencyHz >= last.frequencyHz) {
    return values[last.key];
  }
  const target = Math.log(frequencyHz);
  for (let index = 0; index < EQ_BANDS.length - 1; index += 1) {
    const left = EQ_BANDS[index];
    const right = EQ_BANDS[index + 1];
    if (frequencyHz <= right.frequencyHz) {
      const span = Math.log(right.frequencyHz) - Math.log(left.frequencyHz);
      const t = span > 0 ? (target - Math.log(left.frequencyHz)) / span : 0;
      return values[left.key] + (values[right.key] - values[left.key]) * t;
    }
  }
  return values[last.key];
}

/** Значения для графика: точки равномерно распределены по логарифму частоты. */
export function eqCurve(values: EqBandValues, points: number): number[] {
  const count = Math.max(2, Math.round(points));
  const minLog = Math.log(EQ_GRAPH_MIN_HZ);
  const maxLog = Math.log(EQ_GRAPH_MAX_HZ);
  return Array.from({length: count}, (_, index) => {
    const t = index / (count - 1);
    return eqGainAt(values, Math.exp(minLog + (maxLog - minLog) * t));
  });
}
