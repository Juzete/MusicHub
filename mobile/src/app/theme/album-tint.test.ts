import {albumTint, parseHex} from './album-tint';
import {colors} from './tokens';

describe('albumTint', () => {
  it('разбирает короткую и длинную запись цвета', () => {
    expect(parseHex('#fff')).toEqual({r: 1, g: 1, b: 1});
    expect(parseHex('#336699')).toEqual({r: 0x33 / 255, g: 0x66 / 255, b: 0x99 / 255});
    expect(parseHex('не цвет')).toBeNull();
  });

  it('для отсутствующего или невалидного цвета возвращает нейтральный фон', () => {
    expect(albumTint(undefined).base).toBe(colors.background);
    expect(albumTint('oops').base).toBe(colors.background);
  });

  it('ограничивает яркость обложки, чтобы текст оставался читаемым', () => {
    const white = albumTint('#ffffff');
    const black = albumTint('#000000');
    expect(white.base).toBe(colors.background);
    expect(black.base).toBe(colors.background);
  });

  it('одинаковый цвет даёт одинаковую атмосферу', () => {
    expect(albumTint('#b2432f')).toEqual(albumTint('#b2432f'));
  });
});
