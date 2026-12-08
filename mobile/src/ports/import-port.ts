/**
 * Порт импорта: извлечение аудио из видео, разрешение ссылки, cookies, перехват видео.
 * Реализация — `infrastructure/native/import-adapter.ts`.
 */

export type ExtractResult = {
  outputPath: string;
  mime: string;
  sourceDurationMs: number;
  outputDurationMs: number;
  bytes: number;
  samples: number;
  /** Обложка из кадра видео; у аудиофайлов её нет. */
  coverPath?: string;
  coverColor?: string;
  source?: 'audio-file' | 'video';
};

export type ResolvedLink = {
  path: string;
  fileName: string;
  title: string;
  bytes: number;
  durationMs: number;
  ytdlpVersion?: string;
};

export type CookieState = {present: boolean; cookies: number; hasTiktok: boolean};

/** Прогресс длинного импорта: фаза и доля 0..1. */
export type ImportProgress = {phase: string; progress: number; bytes?: number};

export interface ImportPort {
  readonly audioAvailable: boolean;
  readonly linkAvailable: boolean;
  readonly captureAvailable: boolean;

  extractAudio(fileName: string): Promise<ExtractResult>;
  resolveLink(url: string): Promise<ResolvedLink>;
  /** `null`, если модуль ссылок недоступен. */
  setCookies(fileName: string): Promise<CookieState | null>;
  /** `null`, если модуль ссылок недоступен. */
  getCookieStatus(): Promise<CookieState | null>;
  clearCookies(): Promise<void>;
  capture(url: string): Promise<string>;
  download(url: string, fileName: string): Promise<{fileName: string; bytes: number}>;
  /** Останавливает текущий импорт; нативный цикл отвечает `CANCELLED`. */
  cancelImport(): Promise<void>;
  onProgress(listener: (progress: ImportProgress) => void): () => void;
}
