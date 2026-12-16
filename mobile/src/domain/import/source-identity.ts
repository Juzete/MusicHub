/**
 * Идентичность источника импорта.
 *
 * Название трека — пользовательская метка, а не ключ: два разных ролика могут называться
 * одинаково. Дубль определяется адресом ссылки (для TikTok — id ролика, потому что один и тот же
 * ролик приходит в разных формах URL).
 */

export function tiktokVideoId(url: string): string | null {
  const match = url.match(/\/video\/(\d+)/);
  return match ? match[1] : null;
}

export function sameSourceUrl(left: string, right: string): boolean {
  const a = left.trim();
  const b = right.trim();
  if (a === b) {
    return true;
  }
  const aId = tiktokVideoId(a);
  return aId !== null && aId === tiktokVideoId(b);
}

/** Название по умолчанию, если пользователь его не задал и ссылка не дала своего. */
export function tiktokTitleFallback(url: string): string {
  const id = tiktokVideoId(url);
  if (id) {
    return `tiktok-${id}`;
  }
  try {
    const path = new URL(url.trim()).pathname.replace(/\/+$/, '');
    const code = path.split('/').filter(Boolean).pop();
    if (code) {
      return `tiktok-${decodeURIComponent(code)}`;
    }
  } catch {
    // Ниже — последний безопасный вариант: название всё равно не обязано быть уникальным.
  }
  return `tiktok-${Date.now()}`;
}
