import {describe, expect, it} from 'vitest';
import {resolveAlbumTracks} from './queue';
import {newTrack} from './types';

const a = newTrack('/a.m4a', 'A', 1000);
const b = newTrack('/b.m4a', 'B', 2000);
const c = newTrack('/c.m4a', 'C', 3000);

describe('resolveAlbumTracks', () => {
  it('сохраняет порядок путей альбома', () => {
    expect(resolveAlbumTracks([a, b, c], ['/c.m4a', '/a.m4a'])).toEqual([c, a]);
  });

  it('пропускает пути, которых нет в библиотеке', () => {
    expect(resolveAlbumTracks([a, b], ['/missing.m4a', '/a.m4a'])).toEqual([a]);
  });

  it('пустой альбом даёт пустую очередь', () => {
    expect(resolveAlbumTracks([a], [])).toEqual([]);
  });
});
