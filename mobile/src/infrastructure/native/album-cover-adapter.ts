import type {AlbumCoverPort} from '../../ports/album-cover-port';
import {nativeCall} from '../errors';

export type AlbumCoverNative = {
  pickImage: (albumId: string) => Promise<{path?: string; color?: string} | null>;
};

export function createAlbumCoverAdapter(native?: AlbumCoverNative): AlbumCoverPort {
  return {
    available: native != null,
    pick: async albumId => {
      if (!native) {
        return null;
      }
      const result = await nativeCall('COVER_FAILED', () => native.pickImage(albumId));
      if (!result || typeof result.path !== 'string' || result.path.length === 0) {
        return null;
      }
      return {
        path: result.path,
        color: typeof result.color === 'string' ? result.color : undefined,
      };
    },
  };
}
