# Экран «Главная»

**Статус:** реализован — `src/presentation/screens/home/HomeScreen.tsx`. Тесты:
`HomeScreen.test.tsx`.

## Цель

Один экран-домашка: мои альбомы как плитки; одно нажатие на плитку открывает альбом и запускает его
([SCOPE.md](../SCOPE.md) S6).

## Состояния

| Состояние | Что видно | Проверка |
|---|---|---|
| loading | до `restore` список пуст; после — дефолтный «Мой альбом» | RNTL |
| empty | «Нет альбомов» + подсказка создать первый | RNTL: `HomeScreen.test.tsx` |
| error | текст статуса с кодом (`Ошибка …`) | RNTL |
| full | сетка в две колонки: обложка-заглушка, название, число треков, тег настроения | RNTL |

## Данные

- `store.albums: Album[]`, `store.albumCounts: Record<id, number>`, `store.status`.
- `store.player` — для `PlayerBar` (что играет, play/pause, next).
- Обложка — кадр из видео (`coverPath`); цвет — из обложки (`coverColor`), иначе детерминированный
  `fallbackColor` (ADR-0010).

## Действия

- нажатие на плитку → `openAlbum(albumId)` + `playAlbum()` + маршрут `album`;
- «+» → маршрут `create-album`;
- `PlayerBar`: play/pause, next, «+» (добавить трек в текущий альбом).

## Продуктовые отличия

- Главная — сетка моих альбомов, без ленты рекомендаций (осознанно, SCOPE S6).
- Одно нажатие на плитку сразу играет альбом — см. `DIV` в [../divergences.md](../divergences.md).

## Готовность

- домен: число треков приходит из `loadAlbumCounts` (репозиторий);
- RNTL: empty/full/error — есть;
- Maestro — не настроен;
- продуктовые отличия — в [../divergences.md](../divergences.md).

## Связанные документы

- [SCOPE.md](../SCOPE.md) — S6.
- [ADR-0009](../decisions/0009-library-and-albums.md) — модель альбомов.
