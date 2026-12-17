# Экран «Добавить трек»

**Статус:** реализован — `src/presentation/screens/add-track/AddTrackSheet.tsx`. Тесты:
`AddTrackSheet.test.tsx`. Маршрут `add-track`, модальный `Sheet`.

## Цель

Занести звук: ссылкой, файлом через «Поделиться» или cookies.

## Состояния

| Состояние | Что видно | Проверка |
|---|---|---|
| loading | поле ссылки, кнопки; `busy` блокирует «Добавить» | RNTL: busy |
| empty | cookies не подключены — «Не подключены…» | RNTL: cookies present |
| error | ошибка импорта приходит карточкой уведомления, а не строкой формы | домен/use-case-тесты |
| full | cookies подключены: «Подключены: N строк, TikTok есть» | RNTL |

## Данные

- `store.busy`, `store.cookies`, `store.pendingShareImport`;
- `store.tracks` (библиотека) и `store.queue` (треки текущего альбома) — для секции «Из библиотеки»;
- локальные `link` и `title` (необязательное название);
- `importer` (use-cases): `resolveLink(url, title?)`, `readClipboard`, `clearCookies`;
- `playback.addLibraryTrackToAlbum` — добавить уже импортированный файл.

## Действия

- «Из библиотеки»: тап по файлу → `playback.addLibraryTrackToAlbum` (в текущий альбом);
- «Вставить из буфера» → `importer.readClipboard`;
- «Добавить» → `importer.resolveLink(url, title?)` (TikTok — через capture/download, остальное —
  yt-dlp); пустое название берётся из источника; прогресс (фаза + %) и «Отмена» показываются
  закреплённой карточкой уведомления поверх формы, поэтому смена фаз не двигает поля; отмена →
  `importer.cancelImport`;
- повторный импорт того же файла/ссылки не создаёт дубль — статус «Уже есть: …»; дубль ссылки
  определяется по источнику (`Track.sourceUrl`, для TikTok — по id ролика), а не по названию;
- разные треки с одинаковым названием добавляются (ADR-0018);
- «Получить/Обновить» → маршрут `cookie-browser`;
- «Убрать» → `importer.clearCookies`;
- «Готово» → назад к альбому.

## «Поделиться» из другого приложения

Если альбомы уже есть, share (файл или ссылка) не импортируется сразу: `consumeShare` кладёт
payload в `store.pendingShareImport`, а `RootNavigator` открывает `AlbumPickerSheet` «Куда добавить
трек?». Выбор → `importer.completeShareImport(albumId)` — импорт идёт в выбранный альбом; закрытие
→ `cancelShareImport`. Если альбомов нет, импорт сразу создаёт дефолтный альбом. Подробности —
[ADR-0022](../decisions/0022-share-import-chooses-album.md).

## Продуктовые отличия

Ссылочный импорт — сознательный риск (ADR-0002); см. [../divergences.md](../divergences.md) (DIV-001).

## Готовность

- RNTL: busy, cookies и выбор альбома для share — есть;
- domain/use-case: классификация источника, ветки TikTok/yt-dlp и адресный импорт —
  `source-routing.test.ts`, `import-use-cases.test.ts`, `player-store.test.ts`;
- Maestro — не настроен.
