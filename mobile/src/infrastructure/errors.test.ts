import {nativeCall, toAppError} from './errors';

describe('toAppError', () => {
  it('сохраняет код и сообщение нативной ошибки', () => {
    expect(toAppError({code: 'NATIVE', message: 'boom'})).toMatchObject({
      code: 'NATIVE',
      message: 'boom',
    });
  });

  it('подставляет fallback-код для обычного Error', () => {
    expect(toAppError(new Error('plain'), 'FALLBACK')).toMatchObject({
      code: 'FALLBACK',
      message: 'plain',
    });
  });

  it('приводит строку', () => {
    expect(toAppError('oops', 'F')).toMatchObject({code: 'F', message: 'oops'});
  });
});

describe('nativeCall', () => {
  it('возвращает результат', async () => {
    await expect(nativeCall('F', async () => 42)).resolves.toBe(42);
  });

  it('нормализует нативную ошибку', async () => {
    await expect(
      nativeCall('F', async () => {
        throw {code: 'NATIVE', message: 'nope'};
      }),
    ).rejects.toMatchObject({code: 'NATIVE', message: 'nope'});
  });

  it('подставляет fallback-код для неизвестной ошибки', async () => {
    await expect(
      nativeCall('F', async () => {
        throw new Error('x');
      }),
    ).rejects.toMatchObject({code: 'F', message: 'x'});
  });
});
