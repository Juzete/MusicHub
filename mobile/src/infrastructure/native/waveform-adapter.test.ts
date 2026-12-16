import {createWaveformAdapter} from './waveform-adapter';

describe('createWaveformAdapter', () => {
  it('возвращает нормализованные пики и ограничивает запрос', async () => {
    const native = {
      waveform: jest.fn(async () => [0.25, 1.4, -0.2, Number.NaN, 0.8]),
    };
    const port = createWaveformAdapter(native);

    await expect(port.peaks('/a.m4a', 4)).resolves.toEqual([0.25, 1, 0, 0]);
    expect(native.waveform).toHaveBeenCalledWith('/a.m4a', 4);
    expect(port.available).toBe(true);
  });

  it('без натива порт недоступен', async () => {
    const port = createWaveformAdapter(undefined);

    expect(port.available).toBe(false);
    await expect(port.peaks('/a.m4a', 4)).resolves.toEqual([]);
  });

  it('ошибка натива приводится к WAVEFORM_FAILED', async () => {
    const port = createWaveformAdapter({
      waveform: jest.fn(async () => {
        throw new Error('boom');
      }),
    });

    await expect(port.peaks('/a.m4a', 4)).rejects.toMatchObject({code: 'WAVEFORM_FAILED'});
  });
});
