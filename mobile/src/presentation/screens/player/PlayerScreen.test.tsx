import React from 'react';
import {screen} from '@testing-library/react-native';
import type {Album, Track} from '../../../domain/album/types';
import type {PlayerStoreState} from '../../../application/player/player-store';
import type {PlayerState} from '../../../ports/player-port';
import {renderWithServices} from '../../test-utils/renderWithServices';
import {createTestServices} from '../../test-utils/services';
import {PlayerScreen} from './PlayerScreen';

const track: Track = {
  path: '/a.m4a',
  title: 'Title',
  durationMs: 15000,
  eqPreset: 'flat',
  eqLow: 0,
  eqLowMid: 0,
  eqMid: 0,
  eqHigh: 0,
  trimStartMs: 0,
  trimEndMs: 0,
};

const album: Album = {id: 'album-1', title: 'Мой альбом'};

const playing: PlayerState = {
  index: 0,
  title: 'Title',
  isPlaying: true,
  positionMs: 3000,
  queueSize: 1,
  effectiveDurationMs: 15000,
};

async function renderScreen(state?: Partial<PlayerStoreState>) {
  const {store, services} = createTestServices();
  if (state) {
    store.set(state);
  }
  await renderWithServices(<PlayerScreen onClose={() => {}} />, services);
}

describe('PlayerScreen', () => {
  it('показывает текущий трек и обложку', async () => {
    await renderScreen({
      queue: [track],
      albums: [album],
      currentAlbumId: 'album-1',
      player: playing,
    });

    expect(screen.getByText('Title')).toBeTruthy();
  });

  it('на паузе показывает кнопку «Играть»', async () => {
    await renderScreen({queue: [track], player: {...playing, isPlaying: false}});

    expect(screen.getByRole('button', {name: 'Играть'})).toBeTruthy();
  });

  it('пустое состояние', async () => {
    await renderScreen();

    expect(screen.getByText(/Ничего не играет/)).toBeTruthy();
  });
});
