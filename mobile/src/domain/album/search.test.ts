import {describe, expect, it} from 'vitest';
import golden from '../../../../testdata/golden/search.json';
import {rankSearch, recentTracks, type SearchFilter} from './search';
import {newTrack, type Album, type Track} from './types';

const tracks: Track[] = golden.tracks.map(entry => ({
  ...newTrack(entry.path, entry.title, 0),
  source:
    entry.source === 'video' ? 'video' : entry.source === 'audio-file' ? 'audio-file' : undefined,
}));
const albums: Album[] = golden.albums.map(entry => ({id: entry.id, title: entry.title}));

describe('rankSearch', () => {
  it('совпадает с golden-корпусом', () => {
    for (const entry of golden.cases) {
      const result = rankSearch(entry.query, {albums, tracks}, entry.filter as SearchFilter);
      expect(result.tracks.map(track => track.path)).toEqual(entry.tracks);
      expect(result.albums.map(album => album.id)).toEqual(entry.albums);
    }
  });
});

describe('recentTracks', () => {
  it('сортирует по createdAtMs по убыванию и ограничивает', () => {
    const a = {...newTrack('/a', 'A', 0), createdAtMs: 1};
    const b = {...newTrack('/b', 'B', 0), createdAtMs: 3};
    const c = {...newTrack('/c', 'C', 0), createdAtMs: 2};

    expect(recentTracks([a, b, c], 2).map(track => track.path)).toEqual(['/b', '/c']);
  });
});
