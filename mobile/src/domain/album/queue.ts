import type {Track} from './types';

/**
 * Чистые правила сборки очереди альбома (ADR-0009).
 *
 * Альбом хранит упорядоченные `path` треков; очередь — те же треки в том же порядке, разрешённые
 * по библиотеке. Пропавшие из библиотеки пути отбрасываются, порядок сохраняется.
 */
export function resolveAlbumTracks(tracks: Track[], orderedPaths: string[]): Track[] {
  const byPath = new Map(tracks.map(track => [track.path, track]));
  return orderedPaths
    .map(path => byPath.get(path))
    .filter((track): track is Track => track != null);
}
