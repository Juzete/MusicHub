import playerStateFixture from '../../../../testdata/contract/player-state.json';
import trackFixture from '../../../../testdata/contract/track.json';
import {decodePlayerState, decodeTrack} from './contract';

/**
 * Contract tests: the same `testdata/contract/*.json` fixtures are decoded on the TypeScript side
 * and on the Kotlin side (`BridgeContractTest`). A field rename on either side breaks one of them.
 */

describe('bridge contract fixtures', () => {
  it('track fixture decodes to the expected fields', () => {
    expect(decodeTrack(trackFixture)).toEqual({
      path: '/audio/sample.m4a',
      title: 'Sample',
      durationMs: 15000,
      eqPreset: 'bass',
      eqLow: 9,
      eqLowMid: 6,
      eqMid: 0,
      eqHigh: 1,
      trimStartMs: 1000,
      trimEndMs: 9000,
    });
  });

  it('player state fixture decodes to the expected fields', () => {
    expect(decodePlayerState(playerStateFixture)).toEqual({
      index: 1,
      title: 'Sample',
      isPlaying: true,
      positionMs: 4880,
      queueSize: 2,
      trimStartMs: 1000,
      trimEndMs: 9000,
      effectiveDurationMs: 8000,
    });
  });

  it('missing fields fall back to safe defaults', () => {
    expect(decodePlayerState({})).toEqual({
      index: 0,
      title: '',
      isPlaying: false,
      positionMs: 0,
      queueSize: 0,
      trimStartMs: 0,
      trimEndMs: 0,
      effectiveDurationMs: 0,
    });
  });
});
