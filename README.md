<div align="center">

<img src="docs/assets/branding/app-icon.png" width="112" alt="Иконка Juzete MusicHub" />

# Juzete MusicHub

**Личные оффлайн-альбомы. Твой порядок. Твой звук.**

[![React Native](https://img.shields.io/badge/React_Native-0.88-9FE3C0?style=flat-square&labelColor=131417&color=2E7D5B)](#стек)
[![Android](https://img.shields.io/badge/Android-offline-9FE3C0?style=flat-square&labelColor=131417&color=2E7D5B)](#что-уже-работает)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-9FE3C0?style=flat-square&labelColor=131417&color=2E7D5B)](#стек)

[Скачать APK](https://github.com/Juzete/MusicHub/releases/latest) · [Дизайн](docs/design/tokens.md) · [Архитектура](docs/ARCHITECTURE.md) · [ADR](docs/decisions/)

</div>

![Juzete MusicHub — личные оффлайн-альбомы](docs/assets/branding/readme-banner.png)

Juzete MusicHub — мобильное приложение на React Native для **личных оффлайн-альбомов**:
собираешь звук из видео, файлов и ссылок, раскладываешь его по альбомам в своём порядке
и слушаешь без интернета — с эквалайзером и неразрушающей обрезкой трека.

Это не стриминговый сервис и не библиотека чужих каталогов. Центр продукта — **составленный
вручную альбом**: трек остаётся треком, независимо от того, откуда он пришёл.

## Дизайн

Интерфейс собран вокруг спокойной иерархии, крупных обложек и одного ясного действия на экране.
Цвет обложки задаёт только атмосферу плеера, а не перекрашивает приложение целиком.

- **Тихий премиум.** Глубокий графит, тёплый текст, мятный акцент и мягкие тональные поверхности
  без тяжёлого blur.
- **Ноль дёрганий.** Время, значения эквалайзера и подписи занимают постоянные слоты. Тик позиции
  обновляет только время и полосу перемотки, а не экран целиком.
- **Действия — в шторках.** Долгое нажатие на трек открывает шторку, а не вставляет панель поверх
  списка. Переименование и подтверждение удаления — шаги той же шторки.
- **Свои уведомления.** Успех, ошибка и прогресс импорта живут в карточках над нижним управлением
  и не сдвигают раскладку.

Токены и правила — в [docs/design/tokens.md](docs/design/tokens.md) и
[docs/design/motion.md](docs/design/motion.md), решения — в
[ADR-0023](docs/decisions/0023-visual-language-and-stable-geometry.md) и
[ADR-0024](docs/decisions/0024-windows-and-notices.md).

## Что уже работает

| Область | Возможности |
|---|---|
| **Импорт файлом** | «Поделиться» видео/аудио → выбор альбома → извлечение звука → трек без перекодирования; повторный импорт не дублируется |
| **Импорт ссылкой** | yt-dlp для поддерживаемых сайтов; TikTok — перехват из встроенного браузера; необязательное название; прогресс и отмена |
| **Cookies** | Автосбор внутри приложения через встроенный браузер, без файлов и расширений |
| **Библиотека и альбомы** | Единая библиотека; альбом как плейлист; создание, обложка и цвет, порядок перетаскиванием, переименование, своя обложка, удаление |
| **Поиск** | По библиотеке и альбомам, фильтры «Всё / Мои файлы / Из видео»; тап — играть, долгое нажатие — действия и выбор |
| **Удаление** | Подтверждение с выбором: только из альбома или полностью с устройства |
| **Плеер** | Фон, экран блокировки, аудиофокус, восстановление после убийства процесса; полноэкранный плеер, поднимающийся из мини-плеера |
| **Эквалайзер** | На каждый трек: 4 пресета, 4 полосы и живой график АЧХ |
| **Трим** | Waveform с пиками, двумя маркерами и предпрослушиванием с любой точки |
| **Хранилище** | SQLite (`op-sqlite`) для библиотеки и альбомов, MMKV для позиции; переживает перезапуск |

## Установка

Готовый APK лежит в [GitHub Releases](https://github.com/Juzete/MusicHub/releases/latest).
Это личная сборка для Android; разрешите установку из неизвестного источника и откройте файл
на телефоне.

## Стек

- **React Native 0.88** (bare, без Expo), React 19, строгий TypeScript.
- **Android** — Kotlin-модули: `MediaPlayer` + `MediaSession`, foreground-сервис, share-приём,
  yt-dlp, сбор cookies, импорт с прогрессом и отменой.
- **iOS** — каркас проекта и заглушки за портами; платформа вторична и не блокирует архитектуру.
- **Хранилище** — `@op-engineering/op-sqlite`, `react-native-mmkv`, `react-native-svg` для иконок и
  графиков.
- **Тесты** — Vitest (домен), Jest + React Native Testing Library (UI), JUnit (Kotlin-домен),
  контрактные JSON-фикстуры.

## Структура репозитория

```text
mobile/                 React Native-приложение
  src/
    domain/             чистые правила: очередь, трим, EQ-пресеты, классификация источника
    application/        use-cases, store и уведомления
    ports/              интерфейсы к нативу, хранилищу, share, cookies
    infrastructure/     адаптеры портов: натив, репозиторий, ошибки
    presentation/       экраны, компоненты, иконки, навигация
    app/                composition root, провайдеры, дизайн-токены
  android/              Kotlin: плеер, foreground-сервис, импорт, cookies, share
  ios/                  каркас iOS-проекта и заглушки
testdata/               golden-корпус и контрактные фикстуры JS↔Kotlin
docs/                   архитектура, сценарии, экраны, ADR, дизайн, спайки
```

Слои, правило зависимостей и контракты моста описаны в
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Требования

- Node.js ≥ 22.11, npm.
- JDK 17, Android SDK (compileSdk 37), NDK 27.1 и CMake 3.22.1 — проверенные версии и обходы
  в [docs/environment.md](docs/environment.md).
- Для iOS: macOS + Xcode + CocoaPods.

## Сборка и запуск

```bash
cd mobile
npm install

npm start                 # Metro
npm run android           # сборка и установка на устройство/эмулятор
npm run ios               # iOS (macOS)
```

Release-сборка со встроенным JS-бандлом:

```bash
cd mobile/android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
```

APK появится в `app/build/outputs/apk/release/app-release.apk`.

## Проверки качества

```bash
cd mobile && npm run check      # typecheck + lint + Vitest + Jest
```

Нативные тесты:

```bash
cd mobile/android && ./gradlew :app:testDebugUnitTest --no-daemon
```

## Документация

| Документ | О чём |
|---|---|
| [docs/CHARTER.md](docs/CHARTER.md) | принципы проекта: границы, процесс, тесты, антипаттерны |
| [docs/SCOPE.md](docs/SCOPE.md) | что входит в MVP и что сознательно не входит |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | слои, порты, контракт моста, хранилище, токены |
| [docs/design/tokens.md](docs/design/tokens.md) | цвета, типографика, размеры и стабильная геометрия |
| [docs/screens/](docs/screens/) | спецификации экранов: цель, состояния, данные, действия |
| [docs/decisions/](docs/decisions/) | ADR — принятые решения и их основания |
| [docs/spikes/](docs/spikes/) | проверенные гипотезы: аудиоядро, эквалайзер, трим, импорт |
| [docs/divergences.md](docs/divergences.md) | сознательные продуктовые отличия |
| [docs/environment.md](docs/environment.md) | окружение сборки, устройство, эмулятор |

## Статус

MVP-сценарии S1–S6 реализованы и проверены на Android: импорт, библиотека и альбомы,
оффлайн-плеер, эквалайзер, поиск и главный экран. Библиотека и альбомы разделены; share сначала
выбирает альбом назначения; удаление различает «из альбома» и «с устройства»; импорт показывает
прогресс, отменяется и не дублирует треки; трим — waveform с маркерами и preview; эквалайзер —
четыре полосы с графиком АЧХ. UI переведён на новый визуальный язык и стабильную геометрию.

Открытые направления: iOS-слой за портами, Maestro-флоу, ABI-сплиты для размера APK и
устойчивость импорта по ссылке к изменениям сервисов
([SPIKE-04](docs/spikes/SPIKE-04-link-import.md)).
