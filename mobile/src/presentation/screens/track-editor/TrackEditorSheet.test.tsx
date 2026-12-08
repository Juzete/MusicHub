import React from 'react';
import {screen} from '@testing-library/react-native';
import type {Track} from '../../../domain/album/types';
import type {EqState, TrimState} from '../../../ports/player-port';
import {renderWithServices} from '../../test-utils/renderWithServices';
import {createTestServices} from '../../test-utils/services';
import {TrackEditorSheet} from './TrackEditorSheet';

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
};

const trim: TrimState = {
  index: 0,
  startMs: 0,
  endMs: 15000,
  durationMs: 15000,
  effectiveMs: 15000,
  isCurrent: true,
};

const eqUnavailable: EqState = {
  index: 0,
  isCurrent: true,
  available: false,
  bands: 0,
  preset: 'flat',
  low: 0,
  mid: 0,
  high: 0,
};

describe('TrackEditorSheet', () => {
  it('показывает заголовок трека', async () => {
    const {store, services} = createTestServices();
    store.set({queue: [track], editIndex: 0, trim, eq: eqUnavailable});

    await renderWithServices(<TrackEditorSheet index={0} onClose={() => {}} />, services);

    expect(screen.getByText('Title')).toBeTruthy();
  });

  it('при недоступном эквалайзере показывает предупреждение', async () => {
    const {store, services} = createTestServices();
    store.set({queue: [track], editIndex: 0, trim, eq: eqUnavailable});

    await renderWithServices(<TrackEditorSheet index={0} onClose={() => {}} />, services);

    expect(screen.getByText(/нет аудиоэффектов/)).toBeTruthy();
  });

  it('показывает загрузку, пока трим не получен', async () => {
    const {store, services} = createTestServices();
    store.set({queue: [track], editIndex: 0, trim: null});

    await renderWithServices(<TrackEditorSheet index={0} onClose={() => {}} />, services);

    expect(screen.getByText('Загрузка…')).toBeTruthy();
  });
});
