/**
 * Запасной цвет обложки (ADR-0010): детерминированный тёмный оттенок из названия/идентификатора.
 *
 * Используется, когда у альбома/трека нет извлечённого из кадра цвета. Чистая функция — домен
 * не знает про RN и картинки.
 */
const TINTS = ['#1B3A2E', '#2A2340', '#3A2A1E', '#1E2A3A', '#3A1F22', '#243A1B'] as const;

export function fallbackColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 2147483647;
  }
  return TINTS[hash % TINTS.length];
}
