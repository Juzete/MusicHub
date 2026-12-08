import type {Album, Track} from './types';

/**
 * Поиск по библиотеке (SCOPE S5, ADR-0012): чистое ранжирование по названию трека/альбома и
 * фильтр по источнику. `all` не фильтрует, `audio-file`/`video` — по `Track.source`.
 */
export type SearchFilter = 'all' | 'audio-file' | 'video';

export type SearchResult = {albums: Album[]; tracks: Track[]};

function score(text: string, query: string): number {
  const value = text.toLowerCase();
  if (value === query) return 3;
  if (value.startsWith(query)) return 2;
  if (value.includes(query)) return 1;
  return 0;
}

function byTitle(a: string, b: string): number {
  const left = a.toLowerCase();
  const right = b.toLowerCase();
  if (left < right) return -1;
  if (left > right) return 1;
  return 0;
}

function matchesSource(track: Track, filter: SearchFilter): boolean {
  return filter === 'all' || track.source === filter;
}

export function rankSearch(
  query: string,
  items: {albums: Album[]; tracks: Track[]},
  filter: SearchFilter = 'all',
): SearchResult {
  const normalized = query.trim().toLowerCase();
  if (normalized.length === 0) {
    return {albums: [], tracks: []};
  }

  const albums = items.albums
    .map(album => ({value: album, rank: score(album.title, normalized)}))
    .filter(entry => entry.rank > 0)
    .sort((a, b) => b.rank - a.rank || byTitle(a.value.title, b.value.title))
    .map(entry => entry.value);

  const tracks = items.tracks
    .filter(track => matchesSource(track, filter))
    .map(track => ({value: track, rank: score(track.title, normalized)}))
    .filter(entry => entry.rank > 0)
    .sort((a, b) => b.rank - a.rank || byTitle(a.value.title, b.value.title))
    .map(entry => entry.value);

  return {albums, tracks};
}

/** «Недавно добавленные»: по `createdAtMs`, новые первыми. */
export function recentTracks(tracks: Track[], limit = 10): Track[] {
  return tracks
    .slice()
    .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0))
    .slice(0, limit);
}
