import React from 'react';
import {fireEvent, screen, waitFor} from '@testing-library/react-native';
import type {Album, Track} from '../../../domain/album/types';
import type {PlayerStoreState} from '../../../application/player/player-store';
import {renderWithServices} from '../../test-utils/renderWithServices';
import {createTestServices} from '../../test-utils/services';
import {SearchScreen} from './SearchScreen';

const track: Track = {
  path: '/a.m4a',
  title: 'Title',
  durationMs: 15000,
  eqPreset: 'flat',
  eqLow: 0,
  eqMid: 0,
  eqHigh: 0,
  trimStartMs: 0,
  trimEndMs: 0,
  source: 'video',
};

const album: Album = {id: 'album-1', title: 'Драйв'};

async function renderScreen(state?: Partial<PlayerStoreState>) {
  const {store, services} = createTestServices();
  if (state) {
    store.set(state);
  }
  await renderWithServices(
    <SearchScreen onBack={() => {}} onOpenAlbum={() => {}} onPlayTrack={() => {}} />,
    services,
  );
}

describe('SearchScreen', () => {
  it('пустой запрос показывает недавно добавленные', async () => {
    await renderScreen({tracks: [track]});

    expect(screen.getByText(/Недавно добавленные/)).toBeTruthy();
    expect(screen.getByText('Title')).toBeTruthy();
  });

  it('по запросу находит альбом', async () => {
    await renderScreen({tracks: [track], albums: [album], albumCounts: {'album-1': 1}});

    fireEvent.changeText(screen.getByPlaceholderText(/Поиск/), 'Драйв');

    await waitFor(() => expect(screen.getByText('Драйв')).toBeTruthy());
    expect(screen.getByText(/1 тр\./)).toBeTruthy();
  });

  it('без совпадений показывает сообщение', async () => {
    await renderScreen({tracks: [track]});

    fireEvent.changeText(screen.getByPlaceholderText(/Поиск/), 'zzz');

    await waitFor(() => expect(screen.getByText(/Ничего не нашлось/)).toBeTruthy());
  });
});
