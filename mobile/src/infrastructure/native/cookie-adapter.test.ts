import {createCookieAdapter} from './cookie-adapter';

describe('createCookieAdapter', () => {
  it('harvest делегирует вызов', async () => {
    const native = {
      harvest: jest.fn().mockResolvedValue({
        cookies: 2,
        domain: '.tiktok.com',
        hasSession: true,
      }),
      clearWebCookies: jest.fn().mockResolvedValue(null),
    };
    const port = createCookieAdapter(native);

    expect(port.available).toBe(true);
    await expect(port.harvest('https://www.tiktok.com')).resolves.toEqual({
      cookies: 2,
      domain: '.tiktok.com',
      hasSession: true,
    });
    expect(native.harvest).toHaveBeenCalledWith('https://www.tiktok.com');
  });

  it('без модуля: harvest отклоняется, clearWebCookies — no-op', async () => {
    const port = createCookieAdapter(undefined);

    expect(port.available).toBe(false);
    await expect(port.harvest('x')).rejects.toMatchObject({code: 'COOKIE_UNAVAILABLE'});
    await expect(port.clearWebCookies()).resolves.toBeUndefined();
  });
});
