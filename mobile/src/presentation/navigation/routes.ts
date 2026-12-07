/**
 * Типизированные маршруты (ARCHITECTURE P5): переходы не вычисляются из строк.
 * Пока маршрутов-модалок четыре; полноэкранные Player/Settings появятся позже.
 */
export type AppRoute =
  | {name: 'album'}
  | {name: 'add-track'}
  | {name: 'track-editor'; index: number}
  | {name: 'cookie-browser'};
