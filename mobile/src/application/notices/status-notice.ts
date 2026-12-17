import type {NoticeTone} from './notice-center';

/**
 * Граница между старым строковым `status` и карточкой уведомления. Тон определяется по смыслу
 * сообщения, а техническая часть после двоеточия уходит в деталь — заголовок остаётся коротким.
 * Когда сценарии начнут публиковать уведомления напрямую, этот мост можно убрать.
 */

export type StatusNotice = {
  tone: NoticeTone;
  title: string;
  detail?: string;
  sticky: boolean;
};

const ERROR_PATTERN = /(^|\s)(не |нет |ошибка|не удалось|не получилось|недоступно)/i;

export function noticeFromStatus(status: string): StatusNotice | null {
  const text = status.trim();
  if (text.length === 0 || text.endsWith('…') || text.endsWith('...')) {
    return null;
  }
  if (!ERROR_PATTERN.test(text)) {
    return {tone: 'success', title: text, sticky: false};
  }

  if (/^Ошибка плеера:/i.test(text)) {
    return {
      tone: 'error',
      title: 'Ошибка плеера',
      detail: text.replace(/^Ошибка плеера:\s*/i, ''),
      sticky: true,
    };
  }
  if (/^Ошибка(?=\s|:|$)/i.test(text)) {
    return {
      tone: 'error',
      title: 'Не получилось',
      detail: text.replace(/^Ошибка\s*/i, ''),
      sticky: true,
    };
  }
  const colon = text.indexOf(':');
  if (colon > 0 && colon <= 48) {
    return {
      tone: 'error',
      title: text.slice(0, colon).trim(),
      detail: text.slice(colon + 1).trim(),
      sticky: true,
    };
  }
  return {tone: 'error', title: text, sticky: true};
}

export function importNotice(progress: number | null, phase: string | null): StatusNotice | null {
  if (progress === null && phase === null) {
    return null;
  }
  const detail =
    phase === 'download'
      ? 'Скачиваю видео'
      : phase === 'extract'
      ? 'Извлекаю звук'
      : 'Готовлю файл';
  return {
    tone: 'progress',
    title: 'Добавляю трек',
    detail,
    sticky: true,
  };
}
