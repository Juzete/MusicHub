/**
 * Порт файлов трека: удаление аудио/обложки/исходника с устройства.
 * Реализация — `infrastructure/native/files-adapter.ts`.
 */
export interface FilesPort {
  /** Удаляет переданные пути; отсутствующие и посторонние файлы игнорируются. */
  delete(paths: string[]): Promise<void>;
}
