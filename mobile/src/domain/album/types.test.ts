import {describe, expect, it} from 'vitest';
import {newTrack} from './types';

describe('newTrack — характеризация текущего поведения', () => {
  it('заполняет безопасные значения по умолчанию', () => {
    expect(newTrack('/a/b.m4a', 'Title', 1234)).toEqual({
      path: '/a/b.m4a',
      title: 'Title',
      durationMs: 1234,
      eqPreset: 'flat',
      eqLow: 0,
      eqLowMid: 0,
      eqMid: 0,
      eqHigh: 0,
      trimStartMs: 0,
      trimEndMs: 0,
    });
  });
});
