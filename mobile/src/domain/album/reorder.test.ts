import {describe, expect, it} from 'vitest';
import golden from '../../../../testdata/golden/reorder.json';
import {moveTrack} from './reorder';

describe('moveTrack', () => {
  it('совпадает с golden-корпусом', () => {
    for (const entry of golden.cases) {
      expect(moveTrack(entry.input, entry.from, entry.to)).toEqual(entry.expected);
    }
  });

  it('не меняет ссылку при no-op или неверных индексах', () => {
    const input = ['a', 'b'];
    expect(moveTrack(input, 0, 0)).toBe(input);
    expect(moveTrack(input, 5, 0)).toBe(input);
    expect(moveTrack(input, 0, -1)).toBe(input);
  });
});
