/**
 * Порт выбора пользовательской обложки альбома.
 * Реализация — `infrastructure/native/album-cover-adapter.ts`; на Android открывает системный
 * выбор изображения и копирует его в файловую песочницу приложения.
 */
export type PickedAlbumCover = {
  /** Путь к локальной копии изображения. */
  path: string;
  /** Средний цвет изображения `#RRGGBB`, если его удалось посчитать. */
  color?: string;
};

export interface AlbumCoverPort {
  readonly available: boolean;
  /** `null` — пользователь отменил выбор. */
  pick(albumId: string): Promise<PickedAlbumCover | null>;
}
