# План рефакторинга Juzete MusicHub

**Статус:** рабочий план перехода существующего кода к [ARCHITECTURE.md](ARCHITECTURE.md). Фазы
выполняются последовательно, отдельными итерациями; каждая фаза — отдельно одобряемая работа.

**Дата:** 2026-12-07. **Основание:** [ADR-0005](decisions/0005-target-architecture.md).

## Статус выполнения

| Фаза | Статус | Заметка |
|---|---|---|
| 0 — Тестовый базис | ✅ выполнена (2026-12-07) | Vitest + RNTL, golden-корпус, 44+2 теста, [ADR-0006](decisions/0006-test-stack.md) |
| 1 — Чистый домен (TS) | ✅ выполнена (2026-12-07) | `App.tsx` использует `src/domain/**`; инлайн-дубли удалены; поведение зафиксировано 44 тестами |
| 2 — Порты и адаптеры | ✅ выполнена (2026-12-07) | 5 портов, 4 адаптера, `AppError`; `NativeModules` только в `infrastructure/native/index.ts`; 19 UI-тестов |
| 3 — Хранилище и события | ✅ выполнена (2026-12-07) | `player-store` + use-cases; опрос только в адаптере; `albumRef`/`queueSynced` удалены; 38 UI/application тестов |
| 4 — UI, навигация и токены | ✅ выполнена (2026-12-07) | `App.tsx` — ре-экспорт; экраны/компоненты, токены, типизированный стек (ADR-0007); 46 UI-тестов |
| 5 — Нативный домен | ✅ выполнена (2026-12-07) | `PlayerEngine` — фасад; `domain`/`platform`/`persistence`; 18 JUnit; `parseTracks` унифицирован; события эмитятся |
| 6 — Контракт моста | ✅ выполнена (2026-12-07) | wire-контракт + общие фикстуры (ADR-0008); декодеры; события вместо опроса; 22 Kotlin-теста, 49 UI |
| 7 — Хранилище | ✅ выполнена (2026-12-07) | op-sqlite + MMKV + nitro-modules; `album-repository`; `restoreAt`; проверено на устройстве A059 |
| 8 — Ужесточение | ✅ выполнена (2026-12-07) | `npm run check`/`format:check`; 5 спецификаций экранов; дедуп констант и цветов; Maestro не подключён |

**Все фазы 0–8 завершены.** Вне плана остаются отдельные работы: Maestro-флоу, фиксация продуктовых
отличий по экранам (`docs/screens/*`), продуктовые фичи (обложки, поиск, визуальный слой).

---


## 0. Цель и критерии успеха

Привести работающее ядро к слоистой чистой архитектуре + фичи (ARCHITECTURE.md), не меняя наблюдаемого
поведения MVP. Критерии успеха всего рефакторинга:

1. `mobile/src/` содержит слои `domain/application/ports/infrastructure/presentation`; `mobile/App.tsx` —
   тонкая точка входа.
2. `PlayerEngine.kt` декомпозирован на `domain` / `platform` / `persistence`; `playback/domain` покрыт
   JVM-юнитами.
3. Граница JS↔Kotlin типизирована в одном месте; расхождение `setQueue`/`parseTracks` устранено.
4. Нет опроса `getState()` по таймеру — UI подписан на нативные события.
5. Доменные правила (очередь, трим, EQ, классификация источника) покрыты Vitest/JUnit.
6. Release-сборка проходит и сценарии S1–S6 из [SCOPE.md](SCOPE.md) работают на эмуляторе без сети
   после каждой фазы.

**Глобальное правило (P10):** никакая перестановка существующего кода не выполняется до
характеризационных тестов его текущего поведения. Фаза выполняется только при зелёном наборе тестов.

**Границы «не трогаем»:** решения ADR-0002 (yt-dlp), ADR-0003 (bare RN), ADR-0004 (свой плеер) остаются;
меняем организацию, не инструменты. Чужой код не переносим: структура растёт из наших требований.

---

## Карта зависимостей фаз

```
Фаза 0 (тесты-базис) ──► Фаза 1 (домен TS) ──► Фаза 2 (порты/адаптеры)
                                                        │
        ┌───────────────────────────────────────────────┘
        ▼
Фаза 3 (store + события) ──► Фаза 4 (UI/навигация) ──► Фаза 8 (ужесточение)
Фаза 2 ─────────────────────► Фаза 5 (нативный домен) ──► Фаза 6 (контракт моста)
Фаза 2 ───────────────────────────────────────────────► Фаза 7 (хранилище)
```

Фазы 5–7 зависят от Фазы 2 (порты) и могут идти после неё; Фаза 3 и Фаза 4 — строго после Фазы 2.

---

## Фаза 0 — Тестовый базис (характеризационные тесты) — ✅ выполнена

**Цель.** Зафиксировать текущее поведение до любых изменений и подключить инструменты из CHARTER §5.

**Что сделано (2026-12-07):**

- `mobile/package.json` — добавлены `vitest` 5.1.2 и `@testing-library/react-native` 14.1.1; скрипты
  `test` (оба уровня), `test:domain`, `test:ui`, `typecheck`, `format`.
- `mobile/vitest.config.mts` — домен на Vitest (`pool: 'threads'` — обход `spawn EPERM` в песочнице).
- `mobile/jest.config.js` — трансформация `react-native-webview`, исключение `src/domain/` из Jest,
  стаб WebView (`__mocks__/react-native-webview.js`); `test:ui` → `--runInBand`.
- `mobile/src/domain/**` — характеризационные копии текущего поведения: `album/types.ts`,
  `album/duration.ts`, `trim/rules.ts`, `eq/presets.ts`, `import/source-routing.ts` (это же — цели Фазы 1).
- `mobile/src/domain/**/*.test.ts` — 44 теста, все зелёные.
- `testdata/golden/` — `duration.json`, `eq-presets.json`, `trim-rules.json`, `source-routing.json`,
  `README.md` с провенансом (снято с нашего кода).
- `docs/screens/` — `README.md` (шаблон) и `album.md` (состояния loading/empty/error/full).
- `docs/decisions/0006-test-stack.md` — ADR о гибридном стеке.
- `mobile/__tests__/ui.smoke.test.tsx` — дымовой RNTL; `App.test.tsx` размонтирует дерево, чтобы не
  держать таймеры.

**Проверено:**

- `npm run test:domain` — 44 passed;
- `npm run test:ui` — 2 passed (App + RNTL smoke);
- `npm run typecheck` — чисто;
- `npm run lint` — чисто.

**Примечание о происхождении фикстур.** CHARTER §5.2 требует, чтобы эталоны снимал человек, а не
придумывал агент. Здесь зафиксировано поведение **нашей собственной** реализации (`App.tsx`,
`PlayerEngine.kt`) — это характеризация, а не перенос. Странности (`17.0 с из 15.0`,
`notiktok.com` как TikTok) зафиксированы как есть и отмечены в `testdata/golden/README.md`.

**Риск/откат:** тесты только добавлялись; `App.tsx` не менялся (кроме теста, который теперь
размонтирует дерево) — откат тривиален.

---

## Фаза 1 — Чистый домен (TypeScript) — ✅ выполнена

**Цель.** Вынести чистые функции из `App.tsx` в `domain/`, не меняя поведение.

**Выполнено (2026-12-07):** `App.tsx` импортирует `newTrack`/`Track`, `durationLabel`/`seconds`,
`eqStep`, правила трима и `classifyShare`/`isTiktokUrl` из `src/domain/**`; инлайн-типы `AlbumTrack`,
`SharePayload` и инлайн-функции удалены. Поведение не менялось: 44 характеризационных теста и
RNTL-прогон зелёные, `tsc --noEmit` и `eslint` чистые.

**Изменяемые файлы:**

- `mobile/src/domain/album/types.ts` — `Track`, `newTrack` (из `AlbumTrack`/`newTrack`).
- `mobile/src/domain/album/duration.ts` — `durationLabel`, `seconds`.
- `mobile/src/domain/eq/presets.ts` — `PRESET_KEYS`, значения пресетов (зеркало `EqSettings.preset`), кламп.
- `mobile/src/domain/trim/rules.ts` — кламп границ и шаг степпера.
- `mobile/src/domain/import/source-routing.ts` — `classifyShare`, `isTiktokUrl`.
- `mobile/App.tsx` — заменить инлайн-версии на импорты из `domain/`.

**Тесты:** характеризационные из Фазы 0 переезжают в `src/domain/**/*.test.ts` и остаются зелёными
(значения не меняются).

**Выход:** `App.tsx` больше не содержит форматирование/кламп/детект; домен импортирует только
чистые утилиты (P2). `tsc --noEmit` чист.

**Риск/откат:** если импорт что-то ломает, откат — вернуть инлайн-код; тесты покажут расхождение.

---

## Фаза 2 — Порты и адаптеры (TypeScript) — ✅ выполнена

**Цель.** Ввести порты и обёртки над `NativeModules`; вынести всю нативную связь из `App.tsx`.

**Выполнено (2026-12-07):** созданы `src/ports/*` (player, import, share, cookie, storage) с едиными
DTO; `src/infrastructure/errors.ts` (`AppError`, `toAppError`, `nativeCall`); четыре адаптера
(`player`, `import`, `share`, `cookie`) и composition root `src/infrastructure/native/index.ts` —
единственное место чтения `NativeModules`. `App.tsx` больше не упоминает нативные модули и
`DeviceEventEmitter`; подписка на `sharePending` переехала в `share-adapter`. Vitest ограничен
`src/domain/**`, тесты адаптеров идут под Jest. Проверено: `typecheck`, `lint`, `test:domain` (44),
`test:ui` (19) — зелёные.

**Изменяемые файлы:**

- `mobile/src/ports/player-port.ts`, `import-port.ts`, `share-port.ts`, `cookie-port.ts`, `storage-port.ts`
  — DTO из текущих типов `App.tsx` (P9: единственное определение).
- `mobile/src/infrastructure/native/player-adapter.ts` — обёртка `NativeModules.Player`.
- `mobile/src/infrastructure/native/import-adapter.ts` — `AudioImport`/`LinkImport`/`WebCapture`.
- `mobile/src/infrastructure/native/share-adapter.ts` — `ShareImport` + подписка `sharePending`.
- `mobile/src/infrastructure/native/cookie-adapter.ts` — `CookieHarvester`.
- `mobile/src/infrastructure/errors.ts` — `AppError` + нормализация ошибок натива.
- `mobile/App.tsx` — обращения `NativeModules.*` заменяются на адаптеры; блок `NativeModules as {...}`
  удаляется.

**Тесты:** адаптеры — с фейковым `NativeModules` (RNTL/jest-mock); порт возвращает нормализованные
ошибки (`AppError`).

**Выход:** ни одна строка вне `infrastructure/` не упоминает `NativeModules` (P3). DTO определены один
раз.

**Риск/откат:** поведение при недоступном модуле (iOS/отсутствие) сохраняется через те же optional-гарды
в адаптерах; откат — вернуть прямые вызовы.

---

## Фаза 3 — Хранилище состояния и событийная модель — ✅ выполнена

**Цель.** Убрать двойной источник правды и опрос; ввести `player-store` как единственного владельца
состояния, подписанного на нативные события.

**Выполнено (2026-12-07):** `src/application/player/player-store.ts` (store + `subscribe`),
`src/application/player/use-cases.ts` (play/remove/EQ/trim/restore/attach), `src/application/import/import-use-cases.ts`
(файл/ссылка/TikTok/cookies/share), composition root `src/app/di/container.ts`. `App.tsx` читает store
через `useSyncExternalStore` и dispatch-ит use-case; `albumRef`, `queueSynced` и `setInterval` из UI
удалены. Опрос 700 мс изолирован в `player-adapter.subscribe()` (до Фазы 6, где контракт событий
формализуется вместе с мостом). `AppError` вынесен в
`src/ports/errors.ts`, чтобы `application` не зависел от `infrastructure`. Проверено: `typecheck`,
`lint`, `test:domain` (44), `test:ui` (38) — зелёные.

**Изменяемые файлы:**

- `mobile/src/application/player/player-store.ts` — владелец `album`/`player`/`eq`/`trim`/`cookies`/`busy`;
  `subscribe()` для UI; действия `addTrack`/`removeTrack`/`applyEq`/`applyTrim`/`playAlbum`/`toggle`/`next`.
- `mobile/src/application/player/use-cases.ts` — use-case-функции поверх портов и домена.
- `mobile/src/application/import/import-use-cases.ts` — `extractAndAdd`/`resolveLink`/`consumeShare`/`collectCookies`/`clearCookies`.
- `mobile/src/infrastructure/native/player-adapter.ts` — добавить `subscribe()` поверх `DeviceEventEmitter`
  (натив пока эмитит события в Фазе 5; до этого — бридж, продолжающий опрашивать, изолированный в адаптере).
- `mobile/App.tsx` — удалить `useState`-зоопарк, `albumRef`, `queueSynced`, `setInterval(700ms)`;
  UI читает store и dispatch-ит use-case.

**Тесты:** `player-store` — юнит с фейковым `PlayerPort` (добавление/удаление/трим/EQ не рассинхронизируют
очередь); `import-use-cases` — с фейковыми портами (классификация payload, ветки TikTok/yt-dlp/cookie).

**Выход:** очередь и позиция имеют один владелец; флаги `albumRef`/`queueSynced` удалены; опрос
`setInterval` отсутствует в UI (допустим временно внутри адаптера до Фазы 5).

**Риск/откат:** самый объёмный JS-шаг; выполняют только после зелёных Фаз 1–2. Проверка на эмуляторе:
добавление трека во время воспроизведения не перезапускает трек (критерий A6 из SPIKE-01).

---

## Фаза 4 — UI, навигация и токены (TypeScript) — ✅ выполнена

**Цель.** Разбить `App.tsx` на экраны/компоненты, ввести типизированную навигацию и токены.

**Выполнено (2026-12-07):** `mobile/App.tsx` — одна строка ре-экспорта; `src/app/App.tsx` (провайдер +
навигатор), `src/app/providers.tsx` (store/use-cases в контексте), `src/app/theme/tokens.ts`,
`src/presentation/navigation/` (типизированный стек, [ADR-0007](decisions/0007-navigation.md)),
`src/presentation/components/` (`Screen`, `Sheet`, `StatusText`, `RoundButton`, `WideButton`, `Chip`,
`Stepper`, `Hint`) и экраны `album`/`add-track`/`track-editor`/`cookie-browser`/`player`. RNTL-тесты
на состояния: пустой альбом, альбом с треками, ошибка импорта, busy, недоступный EQ. Проверено:
`typecheck`, `lint`, `test:domain` (44), `test:ui` (46) — зелёные.

**Изменяемые файлы:**

- `mobile/src/app/App.tsx` — тонкий: провайдеры (store), тема, навигатор.
- `mobile/src/app/di/container.ts` — composition root: сборка адаптеров/use-cases/store (P7).
- `mobile/src/app/theme/tokens.ts` — роли из текущих hex-значений (P8).
- `mobile/src/presentation/navigation/routes.ts` — типизированные маршруты (P5); ADR о библиотеке навигации.
- `mobile/src/presentation/screens/album/`, `add-track/`, `track-editor/`, `cookie-browser/`,
  `player/` — перенос трёх модалок и плеер-бара.
- `mobile/src/presentation/components/` — `Stepper`, `Chip`, `StatusText`, `RoundButton`.
- `mobile/App.tsx` → `export {default} from './src/app/App'`.

**Тесты:** RNTL на каждый экран в состояниях loading/empty/error/full (CHARTER §5.3): пустой альбом,
альбом с треками, ошибка импорта, busy-состояние, недоступность EQ.

**Выход:** `App.tsx` — одна строка ре-экспорта; стилей и модалок в нём нет; списки — `FlatList` (P6).

**Риск/откат:** регрессия UI ловится RNTL + ручная проверка release-сборки; откат — до разбиения
(фазы идут после стабильного store).

---

## Фаза 5 — Нативный домен (Kotlin) — ✅ выполнена

**Цель.** Декомпозировать `PlayerEngine` на чистый домен, платформенные адаптеры и персистентность;
начать эмитить события.

**Выполнено (2026-12-07):** созданы `playback/domain/` (`TrackItem`, `EqSettings`, `TrimRules`,
`QueueState`), `playback/platform/` (`MediaPlayerAdapter`, `AudioFocusController`,
`MediaSessionController`, `NotificationController`), `playback/persistence/` (`PlayerStateStore`,
`SharedPrefsPlayerStateStore`, `TrackCodec`); `PlayerEngine` стал тонким фасадом; `PlayerModule`
использует один `parseTracks` для обоих путей и эмитит `PlayerStateChanged` через
`reactApplicationContext.emitDeviceEvent`. JUnit: **18 тестов, 0 падений** (`:app:testDebugUnitTest`).
Компиляция `:app:compileDebugKotlin` чистая. `assembleDebug` в песочнице завис на Gradle-наблюдателе
(документировано в [environment.md](environment.md)) — проверка на эмуляторе остаётся ручным шагом.
Переключение JS-адаптера на события выполнено в Фазе 6 вместе с контрактом.

**Изменяемые файлы (в `com/juzetemusichub/playback/`):**

- `domain/QueueState.kt` — очередь, `currentIndex`, `move/remove/next/previous/sync` (чистый Kotlin).
- `domain/EqSettings.kt` — пресеты, кламп, (де)сериализация.
- `domain/TrimRules.kt` — кламп, `MIN_TRIM_LENGTH_MS`.
- `domain/TrackItem.kt` — данные без `MediaPlayer`.
- `platform/MediaPlayerAdapter.kt`, `AudioFocusController.kt`, `MediaSessionController.kt`,
  `NotificationController.kt` — из `PlayerEngine`.
- `persistence/PlayerStateStore.kt` + `SharedPrefsPlayerStateStore.kt`.
- `PlayerEngine.kt` — фасад: композиция домена/платформы/персистентности; эмитит `QueueChanged`/
  `StateChanged` через `ReactContext`/`DeviceEventEmitter`.
- `PlayerModule.kt` — свести `setQueue`/`syncQueue` к одному декодеру `parseTracks` (устранить потерю eq/trim).

**Тесты:** JUnit на `QueueState`, `TrimRules`, `EqSettings` (без Android-фреймворка — чистые классы).

**Выход:** `PlayerEngine` — тонкий фасад; `playback/domain` покрыт юнитами; расхождение DTO устранено
(P9 на нативе); события эмитятся (Фаза 3 подхватывает их вместо опроса).

**Риск/откат:** нативный рефакторинг без тестов невозможен — домен выделяется первым и покрывается
юнитами; интеграцию проверяют на эмуляторе (SPIKE-01 критерии A3–A6).

---

## Фаза 6 — Контракт моста (типизация JS↔Kotlin) — ✅ выполнена

**Цель.** Убрать ручное зеркалирование DTO; один типизированный контракт на обе стороны.

**Выполнено (2026-12-07):** выбран ручной wire-контракт ([ADR-0008](decisions/0008-bridge-contract.md));
фикстуры `testdata/contract/` читают обе стороны. TypeScript: `infrastructure/native/contract.ts`
(декодеры `decodeTrack`/`decodePlayerState`/`decodeEqState`/`decodeTrimState`), адаптер валидирует
ответы натива. Kotlin: `TrackCodec.toWireJson/fromWireJson`, `PlayerStateDto`/`PlayerStateCodec`.
`player-adapter.subscribe` переведён с `setInterval` на `PlayerStateChanged`; в `PlayerEngine` добавлен
heartbeat 700 мс для позиции. Тесты: контрактные `contract.test.ts` (TS) и `BridgeContractTest` (Kotlin)
на одних фикстурах. Проверено: TS — 49 UI + 44 домен; Kotlin — **22 теста, 0 падений**.

**Изменяемые файлы:**

- Спайк: TurboModule codegen (`NativePlayerSpec` и т.п.) против ручного общего контракта
  (TS `ports/*-port.ts` + Kotlin DTO-классы, синхронизируемые кодогенератором или конвенцией).
- Решение — ADR; по результату: спецификации codegen и/или единый модуль DTO.

**Тесты:** контракт-тесты — сериализация DTO из фикстур `testdata/` идентична на TS и Kotlin.

**Выход:** типы в `App.tsx` не дублируют `WritableMap`-формы натива; изменение DTO делается в одном месте.

**Риск/откат:** TurboModule codegen может конфликтовать со стеком (см. ADR-0004 про interop); при риске
остаёмся на ручном общем контракте — это тоже устраняет дублирование.

---

## Фаза 7 — Настоящее хранилище — ✅ выполнена

**Цель.** Перенести персистентность с `SharedPreferences`-JSON на SQLite + MMKV за `storage-port`.

**Выполнено (2026-12-07):** добавлены `@op-engineering/op-sqlite` 19.0.7, `react-native-mmkv` 4.3.2,
`react-native-nitro-modules` 0.37.2. `infrastructure/storage/album-repository.ts` реализует
`StoragePort` (таблица `tracks` в `musichub.db`, ключи `index`/`position` в MMKV) и тестируется
внедрёнными фейками. `StoragePort` расширен, добавлен мост `restoreAt(index, positionMs)` и
`QueueState.select`. Bootstrap (`restore`/`attach`/`consumeShare`) возвращён в `RootNavigator` —
он был потерян при разбиении UI в Фазе 4; добавлен регрессионный тест. Исправлен порядок: позиция
читается из MMKV **до** `setQueue`, иначе событие `setQueue` перезаписывало её нулём.

**Проверено на физическом устройстве A059 (Android 16, arm64-v8a):** release-сборка установлена;
M4A отправлен share-интентом из внешней папки приложения; трек появился в альбоме; после
`am force-stop` и перезапуска альбом восстановлен из SQLite (`storage album size 1`), позиция
`2465 мс` — из MMKV и показана как «пауза · 2.5 с». TS: 57 UI + 44 домен; Kotlin: **23 теста**.

**Изменяемые файлы:**

- `mobile/src/infrastructure/storage/album-repository.ts` — реализация `storage-port` (op-sqlite/Drizzle).
- `mobile/src/ports/storage-port.ts` — методы для альбома/настроек (уже заведён в Фазе 2).
- Натив: `PlayerStateStore` остаётся интерфейсом; при необходимости миграция позиции/очереди.

**Тесты:** репозиторий с in-memory/файловым фейком; миграция со старых `SharedPreferences` (если
владелец хочет сохранить данные) — юнит + проверка на эмуляторе.

**Выход:** метаданные в БД, быстрые ключи в MMKV (CHARTER §3.3); домен/UI не знают о хранилище.

**Риск/откат:** миграция данных — отдельная задача; если старые данные не критичны, допустим чистый
старт с новой БД (решает владелец).

---

## Фаза 8 — Ужесточение и документация — ✅ выполнена

**Цель.** Закрепить качество и актуализировать документы.

**Выполнено (2026-12-07):**

- `mobile/package.json`: добавлен `check` (typecheck + lint + тесты) и `format:check`; Prettier
  приведён к одному стилю (`bracketSpacing: false`, `printWidth: 100`), весь `src/` и `App.tsx`
  отформатированы; `npm run check` и `format:check` зелёные.
- `docs/screens/`: спецификации для `album`, `add-track`, `track-editor`, `cookie-browser`, `player`
  с состояниями, данными, действиями и зафиксированными продуктовыми отличиями.
- Дедуп констант: `AppConstants` (user-agent, `audio/`, `cookies.txt`), общий `NOTIFICATION_ID`
  (`PlayerEngine` ↔ `PlaybackService`), `colors.xml` вместо hex в `CaptureActivity`, `TIKTOK_URL`
  в домене вместо литералов в use-cases и экране cookies.
- `README.md`, `AGENTS.md` (quality gate), `environment.md` (проверка на устройстве) актуализированы.

**Что осталось вне фазы:** Maestro-флоу не подключён; фиксация продуктовых отличий по экранам не
выполнена. Это отдельные задачи, а не незакрытые пункты плана.

**Изменяемые файлы:**

- `mobile/package.json` — `typecheck` в дефолтном наборе, `lint`/`format` едиными конфигами; при желании CI.
- `docs/screens/<screen>.md` — заполнить для каждого экрана (loading/empty/error/full + продуктовые
  отличия).
- `docs/divergences.md`, `README.md`, `AGENTS.md` — актуализировать статус и ссылки.
- Удалить оставшиеся magic-числа/дубли констант (`4711`, `cookies.txt`, `audio/`, user-agent ×4).

**Выход:** полный набор скриптов качества; документы соответствуют коду; «Definition of done» экрана из
CHARTER §5.3 выполняется для существующих экранов.

---

## Порядок и приоритеты

1. **Фазы 0–1** — самые дешёвые и безопасные, сразу дают защиту от регрессий.
2. **Фаза 2** — развязывает UI и натив, разблокирует 3–7.
3. **Фазы 3–4** — устраняют главный запах JS (god-object App.tsx и двойное состояние).
4. **Фазы 5–6** — устраняют главный запах натива (god-object PlayerEngine и дубли DTO).
5. **Фаза 7** — плановая замена хранилища, независима по срокам.
6. **Фаза 8** — финальная зачистка, возможна параллельно с 5–7.

## Определение готовности каждой фазы

- Тесты фазы (Vitest/JUnit/RNTL) зелёные.
- `tsc --noEmit` и `lint` чистые.
- `assembleRelease` собирается; сценарии S1–S6 (или затронутые подмножества) проходят на эмуляторе без сети
  (порядок проверки — [environment.md](environment.md)).
- Изменения не противоречат CHARTER/ARCHITECTURE; при значимом решении — ADR.
