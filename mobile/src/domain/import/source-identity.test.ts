import {describe, expect, it} from 'vitest';
import {sameSourceUrl, tiktokTitleFallback, tiktokVideoId} from './source-identity';

describe('tiktokVideoId', () => {
  it('достаёт id из полной ссылки', () => {
    expect(tiktokVideoId('https://www.tiktok.com/@u/video/123?lang=ru')).toBe('123');
  });

  it('возвращает null для короткой ссылки', () => {
    expect(tiktokVideoId('https://vm.tiktok.com/ZMabc/')).toBeNull();
  });
});

describe('sameSourceUrl', () => {
  it('считает один и тот же ролик с разными URL одним источником', () => {
    expect(
      sameSourceUrl(
        'https://www.tiktok.com/@u/video/123',
        'https://www.tiktok.com/@u/video/123?lang=ru',
      ),
    ).toBe(true);
  });

  it('разные ролики TikTok различаются', () => {
    expect(
      sameSourceUrl('https://www.tiktok.com/@u/video/123', 'https://www.tiktok.com/@u/video/456'),
    ).toBe(false);
  });

  it('сравнивает обычные ссылки точно', () => {
    expect(sameSourceUrl('https://youtube.com/watch?v=a', 'https://youtube.com/watch?v=b')).toBe(
      false,
    );
    expect(sameSourceUrl('https://youtube.com/watch?v=a', 'https://youtube.com/watch?v=a')).toBe(
      true,
    );
  });
});

describe('tiktokTitleFallback', () => {
  it('использует id ролика', () => {
    expect(tiktokTitleFallback('https://www.tiktok.com/@u/video/123')).toBe('tiktok-123');
  });

  it('для короткой ссылки берёт код из пути, а не общее «tiktok»', () => {
    expect(tiktokTitleFallback('https://vm.tiktok.com/ZMabc/')).toBe('tiktok-ZMabc');
  });

  it('без кода в пути не выдаёт одно и то же имя всем роликам', () => {
    expect(tiktokTitleFallback('https://www.tiktok.com/')).toMatch(/^tiktok-\d+$/);
  });
});
