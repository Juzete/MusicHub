# ADR-0008. Контракт JS↔Kotlin: ручной типизированный контракт + общие фикстуры

- **Дата:** 2026-12-07
- **Статус:** accepted
- **Контекст:** ARCHITECTURE P9 требует одного определения DTO на границе JS↔Kotlin. Сейчас есть
  TypeScript-порты (`src/ports/*-port.ts`) и Kotlin-DTO (`playback/domain`, `playback/contract`), но
  связь между ними держится на конвенции: поле можно переименовать на одной стороне и не заметить.

## Рассмотренные варианты

1. **TurboModule codegen.** Спецификация (`NativePlayer.ts` + `codegenConfig`) генерирует Kotlin/Java
   спеку и кодек. Плюс: невозможен рассинхрон. Минус: нужно перевести `PlayerModule`, а также
   `AudioImport`/`LinkImport`/`ShareImport`/`CookieHarvester` с legacy `ReactContextBaseJavaModule` на
   TurboModule, добавить codegen в сборку и перепроверить на устройстве; это нативная миграция, а не
   только типизация. Для четырёх модулей и текущего объёма DTO цена выше выгоды на этом этапе.
2. **Ручной контракт + общие фикстуры.** Плоский wire-формат зафиксирован в `testdata/contract/`;
   обе стороны его декодируют и проверяют в тестах. Плюс: без нативной миграции, изменения ловятся
   тестами. Минус: синхронизация полей остаётся ручной.
3. **Оставить как есть.** Никакой защиты от рассинхрона — отклонено.

## Решение

Принят **вариант 2 — ручной типизированный контракт + контрактные тесты**.

- Wire-формат — плоский: трек передаётся как `path/title/durationMs/eqPreset/eqLow/eqLowMid/
  eqMid/eqHigh/trimStartMs/trimEndMs`; состояние — как `index/title/isPlaying/positionMs/
  queueSize/trimStartMs/trimEndMs/effectiveDurationMs`.
- Фикстуры: `testdata/contract/track.json`, `testdata/contract/player-state.json`.
- TypeScript: декодеры в `src/infrastructure/native/contract.ts`, тест
  `contract.test.ts`; адаптер валидирует ответы натива через них.
- Kotlin: `TrackCodec.toWireJson/fromWireJson`, `PlayerStateDto` + `PlayerStateCodec`; JUnit-тест
  `BridgeContractTest` читает те же фикстуры. Для JVM-тестов добавлена реальная `org.json:json`
  (android.jar содержит заглушку).
- События: натив эмитит `PlayerStateChanged` после мутаций и heartbeat раз в 700 мс во время
  проигрывания (150 мс в preview-режиме редактора, ADR-0021); JS-адаптер подписан на событие,
  опрос `setInterval` удалён.

Миграция на TurboModule codegen — отдельное решение, если появятся новые модули/типы, где ручной
контракт станет дорогим.

## Последствия

**Положительные**

- Переименование поля ломает хотя бы один из двух тестов — рассинхрон виден сразу.
- Нет нативной миграции и риска для сборки; UI перестал опрашивать плеер по таймеру.

**Отрицательные / цена**

- Изменение DTO требует правки двух сторон, фикстуры и двух тестов (намеренно).
- Codegen-гарантий нет: компилятор не связывает TS и Kotlin, только тесты.

## Ссылки

- Целевая архитектура, §7: [../ARCHITECTURE.md](../ARCHITECTURE.md)
- План рефакторинга, Фаза 6: [../REFACTORING-PLAN.md](../REFACTORING-PLAN.md)
- Фикстуры: [../../testdata/contract/README.md](../../testdata/contract/README.md)
