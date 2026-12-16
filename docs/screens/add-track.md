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
| error | ошибка импорта приходит в общий статус альбома | домен/use-case-тесты |
| full | cookies подключены: «Подключены: N строк, TikTok есть» | RNTL |

## Данные

- `store.busy`, `store.cookies`;
- `store.tracks` (библиотека) и `store.queue` (треки текущего альбома) — для секции «Из библиотеки»;
- локальные `link` и `title` (необязательное название);
- `importer` (use-cases): `resolveLink(url, title?)`, `readClipboard`, `clearCookies`;
- `playback.addLibraryTrackToAlbum` — добавить уже импортированный файл.

## Действия

- «Из библиотеки»: тап по файлу → `playback.addLibraryTrackToAlbum` (в текущий альбом);
- «Вставить из буфера» → `importer.readClipboard`;
- «Добавить» → `importer.resolveLink(url, title?)` (TikTok — через capture/download, остальное —
  yt-dlp); пустое название берётся из источника; шит остаётся открытым и показывает **прогресс**
  (фаза + %) и «Отмена» → `importer.cancelImport`;
- повторный импорт того же файла/ссылки не создаёт дубль — статус «Уже есть: …»; дубль ссылки
  определяется по источнику (`Track.sourceUrl`, для TikTok — по id ролика), а не по названию;
- разные треки с одинаковым названием добавляются (ADR-0018);
- «Получить/Обновить» → маршрут `cookie-browser`;
- «Убрать» → `importer.clearCookies`;
- «Готово» → назад к альбому.

## Продуктовые отличия

Ссылочный импорт — сознательный риск (ADR-0002); см. [../divergences.md](../divergences.md) (DIV-001).

## Готовность

- RNTL: busy и cookies — есть;
- domain/use-case: классификация источника и ветки TikTok/yt-dlp — `source-routing.test.ts`,
  `import-use-cases.test.ts`;
- Maestro — не настроен.
