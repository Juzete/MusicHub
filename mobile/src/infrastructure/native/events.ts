/** Минимум от `DeviceEventEmitter`, нужный адаптерам; позволяет подставить фейк в тестах. */
export type EventEmitterLike = {
  addListener(event: string, listener: () => void): {remove(): void};
};
