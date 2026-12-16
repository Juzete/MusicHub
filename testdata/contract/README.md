# Контрактные фикстуры моста

Один и тот же JSON читают обе стороны:

- **TypeScript** — `mobile/src/infrastructure/native/contract.test.ts` (`decodeTrack`, `decodePlayerState`);
- **Kotlin** — `BridgeContractTest` (`TrackCodec.fromWireJson`, `PlayerStateCodec.fromJson`).

| Файл | Что описывает |
|---|---|
| `track.json` | wire-формат трека (плоские `eqPreset/eqLow/eqLowMid/eqMid/eqHigh`, `trimStartMs/trimEndMs`) |
| `player-state.json` | wire-формат состояния плеера |

Правило: при изменении поля обновляются DTO на обеих сторонах, фикстура и оба теста. Причина и
границы — [ADR-0008](../../docs/decisions/0008-bridge-contract.md). Формат — наше собственное
соглашение между JS и Kotlin, а не заимствованная схема.
