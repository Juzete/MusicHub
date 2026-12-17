# Экран «Редактор трека»

**Статус:** реализован — `src/presentation/screens/track-editor/TrackEditorSheet.tsx`. Тесты:
`TrackEditorSheet.test.tsx`, `WaveformTrim.test.tsx`. Маршрут `track-editor` с индексом, высокая
шторка фиксированной высоты. Переключение вкладок и обновление позиции не меняют размер листа и
не сдвигают транспорт; значения дБ и подписи частот живут в колонках постоянной ширины.

## Цель

Настроить один трек: визуальный трим с waveform и прослушиванием, эквалайзер с ползунками и
графиком АЧХ; удалить трек.

## Состояния

| Состояние | Что видно | Проверка |
|---|---|---|
| loading | «Загрузка…», пока `trim` не получен | RNTL |
| waveform loading | плоская волна + «Строю волну…», маркеры доступны | RNTL |
| waveform error | плоская волна + «Волна недоступна…», трим работает | RNTL |
| trim | waveform, два маркера, playhead, подписи времени, сброс | RNTL |
| eq | график АЧХ, 4 ползунка, пресеты, значения в дБ | RNTL |
| eq unavailable | подсказка «нет аудиоэффектов» | RNTL |
| error | ошибка применения приходит в общий статус | use-case-тесты |

## Данные

- `queue[index]` — трек; `store.trim`, `store.eq`, `store.waveform`, `store.player`,
  `store.previewIndex`;
- `WaveformPort` → нативный `AudioImport.waveform` (160 пиков, фоновое декодирование);
- `playback` use-cases: `applyTrim`, `applyEq`, `previewTrackAt`, `removeTrack`,
  `closeTrackEditor`;
- `playback.applyEq(patch, {commit})`: во время движения ползунка `commit: false`, по отпусканию —
  запись в SQLite.

## Действия

- вкладки «Трим» / «Эквалайзер»; переключение не сбрасывает значения;
- «Прослушать / Пауза» — preview с текущей позиции; тап по waveform — переход в точку и
  прослушивание; закрытие редактора завершает preview и возвращает обычные границы трима;
- перетаскивание маркеров начала/конца → `applyTrim` по отпусканию; сетка 0,1 с, минимум 1 с;
- «Сбросить трим» → `trimReset`;
- пресеты → `applyEq({preset})`; вертикальные ползунки → `applyEq({low|lowMid|mid|high}, {commit})`;
- «Удалить трек» → подтверждение «Убрать» в той же шторке → `removeTrack`, затем закрытие;
  файл остаётся в библиотеке.

## Продуктовые отличия

Трим неразрушающий; эквалайзер — на трек, а не на альбом (SCOPE §S4). График эквалайзера —
частотная характеристика, а не живой анализатор спектра: не требует `RECORD_AUDIO` и показывает
ровно то, что задано ползунками.

## Готовность

- домен: `trim/rules.test.ts`, `trim/waveform.test.ts`, `eq/presets.test.ts`,
  `eq/bands.test.ts` — есть;
- нативно: `EqSettingsTest`, `EqResponseTest`, `WaveformMathTest`, contract-тесты — есть;
- RNTL: заголовок, вкладки, waveform, загрузка/ошибка, preview, ползунки, пресеты, недоступный EQ
  — есть;
- Maestro — не настроен.

## Связанные документы

- [ADR-0021](../decisions/0021-track-editor-tabs-waveform-eq.md),
  [ADR-0010](../decisions/0010-covers-and-color.md).
