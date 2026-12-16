import {describe, expect, it} from 'vitest';
import {resamplePeaks} from './waveform';

describe('resamplePeaks', () => {
  it('для пустого waveform возвращает ровные пики', () => {
    expect(resamplePeaks([], 4)).toEqual([0, 0, 0, 0]);
  });

  it('при совпадении размера возвращает нормализованные пики', () => {
    expect(resamplePeaks([0, 0.5, 1], 3)).toEqual([0, 0.5, 1]);
  });

  it('при сжатии сохраняет максимум, а не среднее', () => {
    expect(resamplePeaks([0, 1, 0, 0.2], 2)).toEqual([1, 0.2]);
  });
});
