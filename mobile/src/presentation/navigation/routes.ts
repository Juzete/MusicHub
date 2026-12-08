/**
 * Типизированные маршруты (ARCHITECTURE P5): переходы не вычисляются из строк.
 * `home` и `album` — экранные (base) маршруты; `create-album`, `add-track`, `track-editor`,
 * `cookie-browser` — модальные поверх текущего экрана.
 */
export type AppRoute =
  | {name: 'home'}
  | {name: 'search'}
  | {name: 'album'; albumId: string}
  | {name: 'player'}
  | {name: 'create-album'}
  | {name: 'add-track'}
  | {name: 'track-editor'; index: number}
  | {name: 'cookie-browser'};
