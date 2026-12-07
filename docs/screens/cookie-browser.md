# Экран «Браузер cookies»

**Статус:** реализован — `src/presentation/screens/cookie-browser/CookieBrowserSheet.tsx`.
Маршрут `cookie-browser`, модальный `Sheet` без прокрутки (WebView занимает экран).

## Цель

Собрать cookies сайта во встроенном Chromium, чтобы yt-dlp работал с сайтами, требующими вход.

## Состояния

| Состояние | Что видно | Проверка |
|---|---|---|
| loading | страница `TIKTOK_URL` грузится в WebView | ручная проверка |
| empty | — | — |
| error | «Cookies не собрались …» в общем статусе после «Готово» | use-case-тесты |
| full | страница + подсказка «войди в аккаунт и нажми «Готово»» | ручная проверка |

## Данные

- `importer.collectCookies` → `CookieHarvester.harvest` + `LinkImport.getCookieStatus`;
- URL страницы — `TIKTOK_URL` из `domain/import/source-routing`.

## Действия

- «Готово» → `importer.collectCookies`, затем назад к добавлению трека;
- системная «назад» → только закрытие без сбора.

## Продуктовые отличия

Cookies собираются внутри приложения, без экспорта файлов с ПК (ADR-0002).

## Готовность

- RNTL: не покрыт (WebView в Jest заменён стабом);
- ручная проверка на устройстве — есть;
- Maestro — не настроен.
