/**
 * Порт waveform-анализа: пики громкости трека для редактора обрезки.
 * Реализация — `infrastructure/native/waveform-adapter.ts`.
 */
export interface WaveformPort {
  readonly available: boolean;
  /** Возвращает `buckets` нормализованных пиков 0..1; пустой массив — анализ недоступен. */
  peaks(path: string, buckets: number): Promise<number[]>;
}
