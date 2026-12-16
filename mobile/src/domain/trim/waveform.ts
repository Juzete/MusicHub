/** Пересэмплирование пиков waveform под ширину экрана: берём максимум, а не среднее. */
export function resamplePeaks(peaks: readonly number[], bars: number): number[] {
  const count = Math.max(1, Math.round(bars));
  if (peaks.length === 0) {
    return Array.from({length: count}, () => 0);
  }
  if (peaks.length === count) {
    return peaks.map(value => Math.max(0, Math.min(1, value)));
  }
  return Array.from({length: count}, (_, index) => {
    const from = Math.floor((index * peaks.length) / count);
    const to = Math.max(from + 1, Math.floor(((index + 1) * peaks.length) / count));
    let max = 0;
    for (let cursor = from; cursor < to && cursor < peaks.length; cursor += 1) {
      max = Math.max(max, peaks[cursor] ?? 0);
    }
    return Math.max(0, Math.min(1, max));
  });
}
