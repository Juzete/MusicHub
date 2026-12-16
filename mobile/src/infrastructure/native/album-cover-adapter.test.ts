import {createAlbumCoverAdapter, type AlbumCoverNative} from './album-cover-adapter';

function fakeNative(): AlbumCoverNative {
  return {
    pickImage: jest.fn(async (_albumId: string) => ({
      path: '/covers/album-cover-album-1-1.jpg',
      color: '#112233',
    })),
  };
}

describe('createAlbumCoverAdapter', () => {
  it('выставляет доступность и возвращает выбранную обложку', async () => {
    const native = fakeNative();
    const port = createAlbumCoverAdapter(native);

    await expect(port.pick('album-1')).resolves.toEqual({
      path: '/covers/album-cover-album-1-1.jpg',
      color: '#112233',
    });
    expect(native.pickImage).toHaveBeenCalledWith('album-1');
    expect(port.available).toBe(true);
  });

  it('отмена выбора возвращает null', async () => {
    const port = createAlbumCoverAdapter({pickImage: jest.fn(async () => null)});

    await expect(port.pick('album-1')).resolves.toBeNull();
  });

  it('без нативного выбора порт недоступен и возвращает null', async () => {
    const port = createAlbumCoverAdapter(undefined);

    expect(port.available).toBe(false);
    await expect(port.pick('album-1')).resolves.toBeNull();
  });

  it('ошибка натива приводится к COVER_FAILED', async () => {
    const port = createAlbumCoverAdapter({
      pickImage: jest.fn(async () => {
        throw new Error('boom');
      }),
    });

    await expect(port.pick('album-1')).rejects.toMatchObject({code: 'COVER_FAILED'});
  });
});
