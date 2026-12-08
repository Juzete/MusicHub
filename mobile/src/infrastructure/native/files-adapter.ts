import type {FilesPort} from '../../ports/files-port';
import {nativeCall} from '../errors';

export type FilesNative = {
  /** Возвращает пути реально удалённых файлов (может быть меньше переданных). */
  deleteFiles: (paths: string[]) => Promise<string[]>;
};

export function createFilesAdapter(native?: FilesNative): FilesPort {
  return {
    delete: async paths => {
      if (!native || paths.length === 0) {
        return;
      }
      await nativeCall('DELETE_FAILED', async () => {
        await native.deleteFiles(paths);
      });
    },
  };
}
