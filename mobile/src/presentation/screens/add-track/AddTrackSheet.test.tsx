import React from 'react';
import {screen} from '@testing-library/react-native';
import {renderWithServices} from '../../test-utils/renderWithServices';
import {createTestServices} from '../../test-utils/services';
import {AddTrackSheet} from './AddTrackSheet';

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
});
