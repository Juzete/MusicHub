# Экран «Поиск»

**Статус:** реализован — `src/presentation/screens/search/SearchScreen.tsx`. Тесты:
`SearchScreen.test.tsx`.

## Цель

Достать нужный трек или альбом за пару секунд ([SCOPE.md](../SCOPE.md) S5).

## Состояния

| Состояние | Что видно | Проверка |
|---|---|---|
| empty | пустой запрос и нет треков: «Пока нет треков…» | RNTL |
| recent | пустой запрос: секция «Недавно добавленные» | RNTL: `SearchScreen.test.tsx` |
| results | совпадения по альбомам и трекам | RNTL |
| no-results | «Ничего не нашлось. Попробуй другое слово или фильтр» | RNTL |
| error | — (поиск локальный, ошибок нет) | — |

## Данные

- `store.tracks` (библиотека), `store.albums`, `store.albumCounts`.
- `rankSearch` / `recentTracks` — [domain/album/search.ts](../../mobile/src/domain/album/search.ts).

## Действия

- ввод запроса; чипы «Всё / Мои файлы / Из видео»;
- тап по альбому → открыть и играть (`openAlbum`);
- тап по треку → `playTrack`: находит альбом (`findTrackAlbum`), открывает и играет с этого трека;
  если трек в библиотеке, но ни в одном альбоме, сначала кладёт его в просматриваемый (или дефолтный)
  альбом — иначе очередь нечем заполнить (ADR-0015);
- «‹» → назад.

## Продуктовые отличия

- Поиск только по своей локальной библиотеке; каталогов стриминговых сервисов нет (SCOPE).

## Готовность

- домен: `rankSearch`/`recentTracks` покрыты golden `testdata/golden/search.json`;
- RNTL: recent/results/no-results — есть;
- Maestro — не настроен.

## Связанные документы

- [SCOPE.md](../SCOPE.md) — S5.
- [ADR-0012](../decisions/0012-search.md).
