import type {Track} from '../../domain/album/types';
import type {EqState, PlayerState, TrimState} from '../../ports/player-port';

/**
 * Runtime decoders for the JS↔Kotlin wire format.
 *
 * The field names are the contract; they are shared with `PlayerStateDto`/`TrackCodec` on the
 * Kotlin side and checked by `contract.test.ts` plus the JUnit `BridgeContractTest` against the
 * same `testdata/contract/*.json` fixtures.
 */

type Raw = Record<string, unknown>;

function object(value: unknown): Raw {
  return typeof value === 'object' && value !== null ? (value as Raw) : {};
}

function text(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function number(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function flag(value: unknown, fallback = false): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

export function decodeTrack(raw: unknown): Track {
  const value = object(raw);
  return {
    path: text(value.path),
    title: text(value.title),
    durationMs: number(value.durationMs),
    eqPreset: text(value.eqPreset, 'flat'),
    eqLow: number(value.eqLow),
    eqLowMid: number(value.eqLowMid),
    eqMid: number(value.eqMid),
    eqHigh: number(value.eqHigh),
    trimStartMs: number(value.trimStartMs),
    trimEndMs: number(value.trimEndMs),
  };
}

export function decodePlayerState(raw: unknown): PlayerState {
  const value = object(raw);
  return {
    index: number(value.index),
    title: text(value.title),
    isPlaying: flag(value.isPlaying),
    positionMs: number(value.positionMs),
    queueSize: number(value.queueSize),
    trimStartMs: number(value.trimStartMs),
    trimEndMs: number(value.trimEndMs),
    effectiveDurationMs: number(value.effectiveDurationMs),
  };
}

export function decodeEqState(raw: unknown): EqState {
  const value = object(raw);
  return {
    index: number(value.index),
    isCurrent: flag(value.isCurrent),
    available: flag(value.available),
    bands: number(value.bands),
    preset: text(value.preset, 'flat'),
    low: number(value.low),
    lowMid: number(value.lowMid),
    mid: number(value.mid),
    high: number(value.high),
  };
}

export function decodeTrimState(raw: unknown): TrimState {
  const value = object(raw);
  return {
    index: number(value.index),
    startMs: number(value.startMs),
    endMs: number(value.endMs),
    durationMs: number(value.durationMs),
    effectiveMs: number(value.effectiveMs),
    isCurrent: flag(value.isCurrent),
  };
}
