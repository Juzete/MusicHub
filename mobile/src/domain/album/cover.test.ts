import {describe, expect, it} from 'vitest';
import golden from '../../../../testdata/golden/cover-color.json';
import {fallbackColor, isCustomAlbumCover} from './cover';

describe('fallbackColor', () => {
  it('совпадает с golden-корпусом', () => {
    for (const [seed, color] of Object.entries(golden)) {
      expect(fallbackColor(seed)).toBe(color);
    }
  });

  it('детерминирован и возвращает валидный hex', () => {
    expect(fallbackColor('Мой альбом')).toBe(fallbackColor('Мой альбом'));
    expect(fallbackColor('что угодно')).toMatch(/^#[0-9A-F]{6}$/);
  });

  it('распределяет разные seed по палитре', () => {
    const colors = new Set(
      ['Мой альбом', 'Драйв', 'Фокус', 'Тишина', 'TestAlbum'].map(fallbackColor),
    );
    expect(colors.size).toBeGreaterThan(1);
  });
});

describe('isCustomAlbumCover', () => {
  it('узнаёт файл, выбранный для конкретного альбома', () => {
    expect(isCustomAlbumCover('/data/covers/album-cover-album-1-123.jpg', 'album-1')).toBe(true);
  });

  it('не считает своей обложкой кадр трека или чужой альбом', () => {
    expect(isCustomAlbumCover('/data/covers/video.jpg', 'album-1')).toBe(false);
    expect(isCustomAlbumCover('/data/covers/album-cover-album-2-123.jpg', 'album-1')).toBe(false);
  });
});
