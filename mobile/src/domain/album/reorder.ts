/**
 * Чистое правило перестановки (ADR-0011): вынуть элемент из `from` и вставить в `to`.
 * Совпадает с нативным `QueueState.move`; при no-op/неверных индексах возвращает тот же массив.
 */
export function moveTrack<T>(tracks: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= tracks.length || to >= tracks.length) {
    return tracks;
  }
  const next = tracks.slice();
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}
