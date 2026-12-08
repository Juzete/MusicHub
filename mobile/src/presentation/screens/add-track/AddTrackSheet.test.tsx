import React from 'react';
import {screen} from '@testing-library/react-native';
import type {Track} from '../../../domain/album/types';
import {renderWithServices} from '../../test-utils/renderWithServices';
import {createTestServices} from '../../test-utils/services';
import {AddTrackSheet} from './AddTrackSheet';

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

describe('AddTrackSheet', () => {
  it('в busy-состоянии кнопка «Добавить» недоступна', async () => {
    const {store, services} = createTestServices();
    store.set({busy: true});

    await renderWithServices(
      <AddTrackSheet onClose={() => {}} onOpenCookies={() => {}} />,
      services,
    );

    expect(screen.getByRole('button', {name: 'Добавить'})).toBeDisabled();
  });

  it('показывает подключённые cookies', async () => {
    const {store, services} = createTestServices();
    store.set({cookies: {present: true, cookies: 3, hasTiktok: true}});

    await renderWithServices(
      <AddTrackSheet onClose={() => {}} onOpenCookies={() => {}} />,
      services,
    );

    expect(screen.getByText(/Подключены: 3 строк, TikTok есть/)).toBeTruthy();
  });

  it('показывает «Из библиотеки» для файла, которого нет в альбоме', async () => {
    const {store, services} = createTestServices();
    store.set({tracks: [track], queue: []});

    await renderWithServices(
      <AddTrackSheet onClose={() => {}} onOpenCookies={() => {}} />,
      services,
    );

    expect(screen.getByText('Из библиотеки')).toBeTruthy();
    expect(screen.getByText('Title')).toBeTruthy();
  });
});
