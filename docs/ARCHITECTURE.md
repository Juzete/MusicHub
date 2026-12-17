# Целевая архитектура Juzete MusicHub

**Статус:** обязательный документ для будущей разработки. Любая новая фича проектируется по этой
структуре; отступление — только через ADR.

**Дата:** 2026-12-07. **Основание:** [ADR-0005](decisions/0005-target-architecture.md).

**Иерархия документов:** [CHARTER.md](CHARTER.md) (принципы, неизменяем) → этот документ (как
принципы превращаются в структуру) → [REFACTORING-PLAN.md](REFACTORING-PLAN.md) (как привести
существующий код к этой структуре).

---

## 1. Назначение

Каркас `mobile/` работает (импорт аудио, альбом, оффлайн-плеер, эквалайзер, трим), но весь
TypeScript сосредоточен в одном `mobile/App.tsx` (~880 строк), а нативное воспроизведение — в
`PlayerEngine.kt` (~700 строк). Оба файла смешивают доменную логику, платформенный код, персистентность
и представление.

Этот документ фиксирует, **как код должен быть организован**, чтобы:

- бизнес-правила (очередь, трим, эквалайзер, классификация источника) были чистыми и тестируемыми;
- нативные модули и хранилище подменялись фейками в тестах;
- добавление экрана или источника не требовало правки ядра;
- граница JS↔Kotlin была типизирована в одном месте.

Документ задаёт правила для **нашего** кода. Структура спроектирована от требований
[SCOPE.md](SCOPE.md) и [CHARTER.md](CHARTER.md), а не перенесена из чужого кода (см.
[CHARTER §1.2](CHARTER.md)).

---

## 2. Принципы

Принципы ранжированы: нарушение вышестоящего принципа критичнее, чем нижестоящего.

| # | Принцип | Что запрещено | Откуда |
|---|---|---|---|
| P1 | **Единый источник правды домена.** Бизнес-состояние живёт в одном владельце; UI — его проекция | Хранить одно и то же состояние и в React, и в нативном движке с ручной синхронизацией | CHARTER §4.1 |
| P2 | **Правило зависимостей.** `domain` ни от чего не зависит; `application` зависит от `domain` и портов; `infrastructure` реализует порты; `presentation` зависит от `application` | Импорт React Native/нативных модулей внутри `domain`; обратная зависимость слоёв | этот документ |
| P3 | **Порт/адаптер для внешних интеграций.** Нативный мост, хранилище, share, cookies, yt-dlp — за интерфейсами, подменяемыми фейком | Обращение к `NativeModules.*` из UI или use-case напрямую | CHARTER §4.2 |
| P4 | **Аудио-состояние вне React-дерева.** Плеер живёт в нативном сервисе, JS подписывается на события | Опрос состояния `setInterval`-ом; хранение «играет/пауза/позиция» как единственного источника в React | CHARTER §4.3 |
| P5 | **Типизированная навигация.** Переходы — типизированный маршрут, а не вычисления из строк | `navigate('Player')` со строковым именем и нетипизированными параметрами | CHARTER §4.4 |
| P6 | **Виртуализированные списки.** Коллекции — только `FlatList`/`SectionList` | `ScrollView` для списка треков/альбомов | CHARTER §4.5 |
| P7 | **Явная композиция зависимостей.** Все зависимости собираются в одном composition root | `new`/импорт синглтонов в произвольных местах; неявный глобальный контейнер | CHARTER §3.3 |
| P8 | **Дизайн-токены.** Цвета, отступы, типографика — токены-роли, а не литералы | Hex-коды и «магические» размеры в JSX | этот документ |
| P9 | **Единый контракт моста.** Типы DTO между JS и Kotlin определены один раз | Ручное зеркалирование типов в `App.tsx` и в каждом `*Module.kt` | этот документ |
| P10 | **Test-first.** Тест или его спецификация раньше реализации; характеризационные тесты раньше рефакторинга | Перестановка работающего кода без фиксирующих тестов | CHARTER §5 |
| P11 | **Android-first, iOS не блокирует.** Нативные модули — за портом; на iOS — заглушки, не ветвление `Platform.OS` в домене | Хардкод Android-путей в слоях `domain`/`application` | CHARTER §2, ADR-0003 |

---

## 3. Слои и правило зависимостей

```
presentation  (RN-компоненты, экраны, навигация)
      │  зависит от
      ▼
application  (use-cases + store — владелец состояния)
      │  зависит от
      ├───────────────► ports  (интерфейсы, объявлены там, где нужны)
      │                        ▲  реализуют
      ▼                        │
   domain  (чистая логика)   infrastructure (адаптеры: native, storage)
   ничего не импортирует из
   RN / платформы / IO
```

Правила переходов:

- `domain/` — чистые функции и типы без импорта `react`, `react-native`, нативных модулей, файлов и сети.
  Единственное исключение — чистые утилиты.
- `application/` — оркестрация: вызывает `domain` и порты, владеет состоянием (store). Не рендерит JSX.
- `ports/` — только интерфейсы и DTO; никакой реализации.
- `infrastructure/` — единственное место, где допустимы `NativeModules`, `AppState`,
  `DeviceEventEmitter`, файлы, хранилище.
- `presentation/` — только рендеринг и dispatch в `application`; не содержит бизнес-правил.

Признак нарушения P2: чтобы протестировать `domain`, приходится мокать `react-native`.

---

## 4. Целевая структура каталогов

### 4.1. TypeScript — `mobile/src/`

```
mobile/src/
  app/
    App.tsx                 # тонкий: провайдеры, тема, навигатор
    di/
      container.ts          # composition root: единственное место сборки зависимостей
    theme/
      tokens.ts             # цветовые роли, spacing, типографика
  domain/
    album/
      types.ts              # Album, Track (инварианты, фабрики)
      queue.ts              # move / remove / next / previous — чистая логика
      duration.ts           # форматирование длительности, эффективная длительность после трима
    eq/
      presets.ts            # пресеты и кламп −12..+12 (единственный источник для JS-стороны)
    trim/
      rules.ts              # кламп границ, минимальная длина, сброс
    import/
      source-routing.ts     # классификация payload: file / link / cookies; TikTok-детект
  application/
    player/
      player-store.ts       # единственный владелец состояния плеера и альбома; подписка на события
      use-cases.ts          # play / pause / next / remove / applyEq / applyTrim / playAlbum
    import/
      import-use-cases.ts   # extractAndAdd / resolveLink / consumeShare / cookies
  ports/
    player-port.ts          # PlayerPort + DTO (PlayerState, Track, EqState, TrimState)
    import-port.ts          # ImportPort (audio, link, cookies, capture)
    share-port.ts           # SharePort (consume, clipboard)
    storage-port.ts         # StoragePort (album, настройки)
    album-cover-port.ts     # AlbumCoverPort (выбор своей обложки альбома)
    waveform-port.ts        # WaveformPort (пики громкости для трима)
  infrastructure/
    native/
      player-adapter.ts     # обёртка NativeModules.Player, декодирование DTO, события
      import-adapter.ts     # обёртка AudioImport / LinkImport / WebCapture / CookieHarvester
      share-adapter.ts      # обёртка ShareImport + подписка на sharePending
    storage/
      album-repository.ts   # реализация StoragePort (Фаза 7 — SQLite+MMKV, сейчас — заглушка/мост)
  presentation/
    screens/
      album/                # список альбома, пустое состояние
      player/               # плеер-бар, полноэкранный плеер (позже)
      add-track/            # добавление: ссылка / файл / cookies
      track-editor/         # вкладки: waveform-трим с preview / 4-полосный EQ с графиком
      cookie-browser/       # встроенный браузер для сбора cookies
    components/             # Sheet, IconButton, NoticeHost, CoverArt, поля и другие примитивы
    navigation/
      routes.ts             # типизированные маршруты и параметры
```

`mobile/src/` — исходная точка; корневой `mobile/App.tsx` после рефакторинга сводится к
`export {default} from './src/app/App'` (Фаза 4).

### 4.2. Нативный слой — `mobile/android/.../com/juzetemusichub/`

```
com.juzetemusichub.
  playback/
    domain/
      QueueState.kt         # чистая логика очереди: index, move, remove, next/previous
      TrackItem.kt          # данные трека + EqSettings + trim (без MediaPlayer)
      EqSettings.kt         # пресеты, кламп −12..+12, (де)сериализация
      TrimRules.kt          # кламп границ, MIN_TRIM_LENGTH
    platform/
      MediaPlayerAdapter.kt # владеет MediaPlayer, prepare/seek/play/pause
      AudioFocusController.kt
      MediaSessionController.kt
      NotificationController.kt
    persistence/
      PlayerStateStore.kt   # интерфейс
      SharedPrefsPlayerStateStore.kt  # текущая реализация (до Фазы 7)
    PlayerEngine.kt         # тонкий фасад: композиция domain+platform+persistence
    PlayerModule.kt         # мост, тонкий: декодирование → фасад → DTO
    PlaybackService.kt      # foreground-жизненный цикл, чекпоинт (не меняет роли)
  audio/  AudioImportModule.kt      # без изменений обязанностей (адаптер платформы)
  link/   LinkImportModule.kt       # без изменений обязанностей
  link/   CookieHarvesterModule.kt
  capture/ WebCaptureModule.kt, CaptureActivity.kt, CaptureStore.kt
  share/  ShareModule.kt, ShareActivity.kt, ShareBridge.kt
```

Правило для натива симметрично TS: `playback/domain` — чистый Kotlin без `android.media.*` и
`com.facebook.react.*`, тестируется JVM-юнитом. Всё платформенное — в `playback/platform`.

---

## 5. Карта «текущее → целевое»

### 5.1. Из `mobile/App.tsx` (сейчас один файл)

| Сейчас (App.tsx) | Станет |
|---|---|
| Типы `ExtractResult`, `AlbumTrack`, `PlayerState`, `EqState`, `TrimState`, `CookieState`, `Restored`, `SharePayload`, `PlayerApi` | `ports/*-port.ts` (единый DTO-контракт) |
| `PRESETS`, `BANDS` (строки/подписи) | `domain/eq/presets.ts` (значения) + `presentation` (подписи) |
| `newTrack`, `durationLabel`, `seconds` | `domain/album/types.ts`, `domain/album/duration.ts` |
| `addTrack`, `extractAndAdd`, `resolveLink`, `consumeShare`, `addFromLink`, `pasteFromClipboard` | `application/import/import-use-cases.ts` |
| `playAlbum`, `toggle`, `removeAt`, `applyEq`, `applyTrim` | `application/player/use-cases.ts` |
| `collectCookies`, `clearCookies` | `application/import/import-use-cases.ts` (cookies) |
| Состояние `album`, `player`, `busy`, `cookies`, `link`, `addOpen`, `browserOpen`, `editIndex`, `eq`, `trim`, `albumRef`, `queueSynced` | `application/player/player-store.ts` + экранный/модальный state в `presentation` |
| `setInterval(700ms)` + `AppState`/`DeviceEventEmitter` эффекты | `infrastructure/native/player-adapter.ts` (подписка на события) |
| `NativeModules as {...}` | `infrastructure/native/*-adapter.ts` |
| Три модалки + `Stepper` + `styles` | `presentation/screens/*`, `presentation/components/*`, `app/theme/tokens.ts` |
| `tiktok.com` WebView, user-agent | `presentation/screens/cookie-browser/` + общий токен |

### 5.2. Из `PlayerEngine.kt`

| Сейчас | Станет |
|---|---|
| `EqSettings` (data class, пресеты, toJson/fromJson) | `playback/domain/EqSettings.kt` |
| `TrackItem` | `playback/domain/TrackItem.kt` |
| Логика `queue`/`currentIndex`/`move`/`removeTrack`/`next`/`previous`/`syncQueue` | `playback/domain/QueueState.kt` |
| Кламп трима в `setTrim` | `playback/domain/TrimRules.kt` |
| `MediaPlayer`, `Equalizer`, `MediaSession`, уведомление, аудиофокус | `playback/platform/*` |
| `persist()`/`restore()` (SharedPreferences-JSON) | `playback/persistence/*` |

### 5.3. Дубли, которые устраняются

- `PlayerModule.setQueue` читает только `path/title/durationMs`, а `parseTracks` (для `syncQueue`) —
  ещё и `eq/trim`. Сводится к одному декодеру DTO (P9).
- Константы `4711`, `cookies.txt`, `audio/`, user-agent и `BROWSER_USER_AGENT` дублируются в нескольких
  файлах → выносятся в единственный источник.

---

## 6. Поток данных

**Команда (пользователь → натив):**

```
UI (Pressable) → application/use-case → domain (валидация/правило) → port → adapter
  → NativeModules → PlayerEngine/импорт → (опционально) событие-ответ
```

**Состояние (натив → UI):**

```
PlayerEngine → событие (queueChanged / stateChanged / eqChanged / trimChanged)
  → infrastructure/native/player-adapter → application/player-store → presentation (ререндер)
```

**Восстановление после запуска:**

```
bootstrap → player-store.restore() → port → adapter → Player.restore()
  → store получает {state, queue} → presentation подписывается и отрисовывает
```

UI **никогда** не держит копию очереди, которая может разойтись с нативом (P1, P4): очередь и позиция
принадлежат нативному движку, `player-store` — единственная JS-проекция, подписанная на его события.
Флаг `queueSynced` и зеркало `albumRef` из текущего кода исчезают.

---

## 7. Контракты

### 7.1. Порты (интерфейсы в `ports/`)

```ts
// ports/player-port.ts — DTO, общие для JS и Kotlin (ADR-0008)
type Track = { path: string; title: string; durationMs: number;
               eqPreset: string; eqLow: number; eqLowMid: number; eqMid: number; eqHigh: number;
               trimStartMs?: number; trimEndMs?: number };
type PlayerState = { index: number; title: string; isPlaying: boolean;
                     positionMs: number; queueSize: number;
                     trimStartMs?: number; trimEndMs?: number; effectiveDurationMs?: number };

interface PlayerPort {
  setQueue(tracks: Track[]): Promise<PlayerState>;
  syncQueue(tracks: Track[]): Promise<PlayerState>;
  removeTrack(index: number): Promise<PlayerState>;
  restore(): Promise<{ state: PlayerState; queue: Track[] } | null>;
  play(): Promise<PlayerState>;
  pause(): Promise<PlayerState>;
  next(): Promise<PlayerState>;
  previous(): Promise<PlayerState>;
  seek(positionMs: number): Promise<PlayerState>;
  move(from: number, to: number): Promise<PlayerState>;
  getState(): Promise<PlayerState>;
  getEq(index: number): Promise<EqState>;
  setEq(index: number, opts: EqPatch): Promise<EqState>;
  getTrim(index: number): Promise<TrimState>;
  setTrim(index: number, opts: TrimPatch): Promise<TrimState>;
  /** Selecting index/position after the album was loaded from storage. */
  restoreAt(index: number, positionMs: number): Promise<PlayerState>;
  /** Selects a queue entry and starts it once prepared (a tap on a track). */
  playAt(index: number, positionMs: number): Promise<PlayerState>;
  subscribe(listener: (state: PlayerState) => void): () => void;
}
```

Адаптер `infrastructure/native/player-adapter.ts` — единственное место, где `NativeModules.Player`
декодируется в эти DTO; ошибки приводятся к единому типу `AppError`.

### 7.2. Ошибки

Единый тип через слои:

```ts
type AppError = { code: string; message: string; cause?: unknown };
```

UI показывает `message`, логирует `code`; строки «Ошибка …» не собираются из кусочков в компонентах.

### 7.3. События натива

Натив эмитит события вместо того, чтобы JS опрашивал `getState()`:

- `PlayerStateChanged` — после `setQueue`/`syncQueue`/`play`/`pause`/`next`/`removeTrack`/`move`/
  `restore`/`setEq`/`setTrim`/`stop`;
- heartbeat раз в 700 мс во время проигрывания (150 мс в preview-режиме редактора, ADR-0021) —
  чтобы позиция в UI обновлялась без опроса.

`player-adapter.ts` подписан на `PlayerStateChanged` и при событии запрашивает `getState()`;
`setInterval` из UI и адаптера удалён. `PlaybackService` оставляет чекпоинт персистентности, но не
является источником UI-состояния.

### 7.4. Wire-формат и контрактные тесты

Контракт — плоский JSON ([ADR-0008](decisions/0008-bridge-contract.md)):

| DTO | Поля |
|---|---|
| `Track` | `path`, `title`, `durationMs`, `eqPreset`, `eqLow`, `eqLowMid`, `eqMid`, `eqHigh`, `trimStartMs`, `trimEndMs` |
| `PlayerState` | `index`, `title`, `isPlaying`, `positionMs`, `queueSize`, `trimStartMs`, `trimEndMs`, `effectiveDurationMs` |
| `EqState` | `index`, `isCurrent`, `available`, `bands`, `preset`, `low`, `mid`, `high` |
| `TrimState` | `index`, `startMs`, `endMs`, `durationMs`, `effectiveMs`, `isCurrent` |

Источник — `testdata/contract/`; его читают `contract.test.ts` (TypeScript) и `BridgeContractTest`
(Kotlin). Изменение поля — правка обеих сторон, фикстуры и двух тестов.

---

## 8. Хранилище

Целевая модель (CHARTER §3.3, ADR-0003):

- метаданные альбома/треков и настройки — **SQLite** (`op-sqlite`/`Drizzle`) за `storage-port`;
- быстрые ключевые значения (позиция, громкость, пресет) — **MMKV**;
- аудиофайлы — файловая песочница (как сейчас), ссылки на них — в БД.

### 8.1. Реализовано

- `infrastructure/storage/album-repository.ts` реализует `StoragePort`
  ([ADR-0009](decisions/0009-library-and-albums.md)): таблицы `tracks` (библиотека), `albums`,
  `album_tracks` (упорядоченное членство) в `musichub-v2.db` (чистый старт, старый `musichub.db` не
  открывается); быстрые ключи `index:<albumId>`, `position:<albumId>`, `currentAlbumId` в MMKV.
- База и MMKV внедряются в репозиторий (`AlbumDatabase`, `KeyValueStore`), поэтому он тестируется
  фейками без нативных зависимостей.
- Bootstrap: `loadAlbums` + `loadTracks`; если альбомов нет — `currentAlbumId` остаётся `null`
  (дефолтный «Мой альбом» создаётся при следующем импорте/создании, ADR-0020); иначе
  `openAlbum(currentAlbumId)` резолвит очередь через `domain/album/queue.ts` и вызывает `setQueue` +
  `restoreAt(index, position)`.
- Позиция читается из MMKV **до** `Player.setQueue`: событие `setQueue` приходит с позицией 0 и
  подписка `attach` иначе сохранила бы её поверх реального значения.
- Нативный `PlayerStateStore` остаётся интерфейсом и страховкой foreground-сервиса; основным
  источником истины для библиотеки/альбомов стал JS-репозиторий.

---

## 9. Навигация

Экраны первого уровня — `Album` (корень), `AddTrack`, `TrackEditor`, `CookieBrowser`, позже
`Player` и `Settings`. Маршруты и параметры типизированы в `presentation/navigation/routes.ts`
(P5). Выбран типизированный локальный стек без внешней библиотеки ([ADR-0007](decisions/0007-navigation.md));
React Navigation вводится, когда появятся полноэкранные маршруты, deep links или вложенные стеки.

---

## 10. Дизайн-токены

Цвета и размеры — роли в `app/theme/tokens.ts`: поверхности, текст, действия, обратная связь,
`spacing`, `radius`, `sizes`, `type`, `motion`. Значения задаём свои — роли, а не копирование чужих
констант. Точные значения и правила стабильной геометрии — в
[design/tokens.md](design/tokens.md), движение — в [design/motion.md](design/motion.md), решения —
в [ADR-0023](decisions/0023-visual-language-and-stable-geometry.md) и
[ADR-0024](decisions/0024-windows-and-notices.md).

---

## 11. Тесты

Соответствие CHARTER §5:

| Слой | Инструмент | Что проверяет |
|---|---|---|
| `domain` (TS) | Vitest | очередь, трим, пресеты EQ, `source-routing`, формат длительности |
| `playback/domain` (Kotlin) | JUnit | `QueueState`, `TrimRules`, `EqSettings` |
| `presentation` | RNTL | экран в состояниях loading/empty/error/full |
| Сквозные | Maestro | сценарии S1–S6 из SCOPE |
| Контракт | `testdata/golden/*.json` | формат длительности, правила очереди — эталон |

Правило P10: любая перестановка существующего кода начинается с характеризационных тестов его
текущего поведения (см. REFACTORING-PLAN Фазу 0).

---

## 12. Границы и допущения

- **Нативные модули — только Android.** `ios/` остаётся шаблоном; на iOS адаптеры возвращают
  «недоступно» (не падают). Домен не содержит `Platform.OS` (P11).
- **ADR-0004 (свой плеер) и ADR-0002 (yt-dlp) не пересматриваются.** Рефакторинг приводит их
  реализацию к слоям, не меняет выбранные инструменты.
- **Запрет из CHARTER §7** остаётся в силе: структура растёт из наших требований, без переноса
  структуры из чужих приложений; наблюдения за поведением оформляются как требования (CHARTER §8).

---

## 13. Стандарты именования

- Папка слоя совпадает с назначением: `domain`, `application`, `ports`, `infrastructure`, `presentation`.
- Файл = одна ответственность; имя файла — существительное (`queue.ts`), use-case — глагол
  (`import-use-cases.ts`).
- Порты именуются `*-port.ts`, адаптеры `*-adapter.ts`, хранилища `*-repository.ts` / `*-store.ts`.
- Типы и функции экспортируются явно; «грязных» `any` в контрактах нет.
- Магические числа выносятся в токены или именованные константы рядом с использованием.
