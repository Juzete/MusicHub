# Экран «Плеер» и плеер-бар

**Статус:** реализован — `PlayerScreen.tsx` (маршрут `player`) и `PlayerBar.tsx` (панель внизу).
Тесты: `PlayerScreen.test.tsx`.

## Цель

Полноэкранное управление воспроизведением: что играет, обложка и цвет, прогресс/перемотка,
prev / play-pause / next.

## Состояния (PlayerScreen)

| Состояние | Что видно | Проверка |
|---|---|---|
| playing | обложка, название, «❚❚», заполнение прогресса | RNTL |
| paused | «▶» | RNTL |
| empty | «Ничего не играет» | RNTL |
| trimmed | подпись «Окно N–M с» | ручная |

## Данные

- `store.player` (`title`, `isPlaying`, `positionMs`, `effectiveDurationMs`) из `PlayerStateChanged`.
- `store.queue[player.index]` — текущий трек (обложка/цвет); `store.albums` — название альбома.
- `playback.toggle/next/previous/seek`.

## Действия

- «свернуть» (`⌄`) → назад;
- тап по полосе прогресса → перемотка (`seek`, с учётом трима);
- prev / play-pause / next.

## Плеер-бар

- внизу экранов «Главная» и «Альбом»; показывает, что играет; тап по названию открывает полный экран;
- play/pause, next, «+» (добавить трек).

## Продуктовые отличия

- Перемотка — тапом по полосе; drag-скраб — улучшение отдельным ADR.
- Цвет фона берётся из обложки текущего трека (ADR-0010/0013).

## Готовность

- домен: трим и эффективная длительность (`domain/trim/rules.ts`) + golden;
- RNTL: playing/paused/empty — есть;
- Maestro — не настроен.

## Связанные документы

- [SCOPE.md](../SCOPE.md) — S3, S6.
- [ADR-0013](../decisions/0013-fullscreen-player.md).
