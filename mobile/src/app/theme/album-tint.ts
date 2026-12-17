import {colors} from './tokens';

/**
 * Атмосфера плеера из цвета обложки. Возвращаем только тёмную основу и мягкое свечение:
 * произвольный цвет обложки не должен делать фон светлее текста или менять акценты действий.
 */

type Hsl = {h: number; s: number; l: number};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function parseHex(value: string | undefined): {r: number; g: number; b: number} | null {
  if (!value) {
    return null;
  }
  const hex = value.trim().replace(/^#/, '');
  const expanded =
    hex.length === 3
      ? hex
          .split('')
          .map(char => char + char)
          .join('')
      : hex;
  if (!/^[0-9a-fA-F]{6}$/.test(expanded)) {
    return null;
  }
  return {
    r: parseInt(expanded.slice(0, 2), 16) / 255,
    g: parseInt(expanded.slice(2, 4), 16) / 255,
    b: parseInt(expanded.slice(4, 6), 16) / 255,
  };
}

function toHsl({r, g, b}: {r: number; g: number; b: number}): Hsl {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) {
    return {h: 0, s: 0, l};
  }
  const delta = max - min;
  const s = l > 0.5 ? delta / (2 - max - min) : delta / (max + min);
  let h = 0;
  if (max === r) {
    h = (g - b) / delta + (g < b ? 6 : 0);
  } else if (max === g) {
    h = (b - r) / delta + 2;
  } else {
    h = (r - g) / delta + 4;
  }
  return {h: h / 6, s, l};
}

function toHslString({h, s, l}: Hsl, alpha = 1): string {
  const hue = Math.round(h * 360);
  return `hsla(${hue}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%, ${alpha})`;
}

const fallback = {
  base: colors.background,
  glow: 'rgba(46, 125, 91, 0.28)',
  strong: 'rgba(46, 125, 91, 0.42)',
};

export type AlbumTint = {base: string; glow: string; strong: string};

export function albumTint(source: string | undefined): AlbumTint {
  const rgb = parseHex(source);
  if (!rgb) {
    return fallback;
  }
  const hsl = toHsl(rgb);
  // Почти серые обложки не дают цветного свечения — оставляем спокойный нейтральный фон.
  if (hsl.s < 0.08) {
    return {
      base: colors.background,
      glow: 'rgba(255, 255, 255, 0.06)',
      strong: 'rgba(255, 255, 255, 0.10)',
    };
  }
  const hue = hsl.h;
  const saturation = clamp(hsl.s, 0.34, 0.62);
  return {
    base: toHslString({h: hue, s: clamp(saturation * 0.75, 0.2, 0.42), l: 0.09}),
    glow: toHslString({h: hue, s: saturation, l: 0.34}, 0.3),
    strong: toHslString({h: hue, s: saturation, l: 0.44}, 0.46),
  };
}
