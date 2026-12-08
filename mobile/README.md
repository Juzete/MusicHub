# Juzete MusicHub — приложение

Продуктовое описание, возможности и документация — в корневом [README](../README.md).

Коротко о работе с пакетом:

```bash
npm start          # Metro
npm run android    # сборка и установка на устройство
npm run check      # typecheck + lint + Vitest + Jest
```

Release-сборка со встроенным JS-бандлом:

```bash
cd android
./gradlew assembleRelease -PreactNativeArchitectures=arm64-v8a
```
