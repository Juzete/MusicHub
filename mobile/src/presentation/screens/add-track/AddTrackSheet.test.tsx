import React from 'react';
import {fireEvent, screen} from '@testing-library/react-native';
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
  eqLowMid: 0,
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

  it('во время импорта показывает прогресс и «Отмена»', async () => {
    const {store, services} = createTestServices();
    const cancel = jest.fn(async () => {});
    services.importer = {...services.importer, cancelImport: cancel};
    store.set({busy: true, importProgress: 0.4, importPhase: 'download'});

    await renderWithServices(
      <AddTrackSheet onClose={() => {}} onOpenCookies={() => {}} />,
      services,
    );

    expect(screen.getByText(/Скачиваю видео… · 40%/)).toBeTruthy();
    fireEvent.press(screen.getByText('Отмена'));
    expect(cancel).toHaveBeenCalled();
  });

  it('передаёт необязательное название вместе со ссылкой', async () => {
    const {services} = createTestServices();
    const resolveLink = jest.fn(async () => {});
    services.importer = {...services.importer, resolveLink};

    await renderWithServices(
      <AddTrackSheet onClose={() => {}} onOpenCookies={() => {}} />,
      services,
    );

    await fireEvent.changeText(
      screen.getByPlaceholderText('https://...'),
      ' https://vm.tiktok.com/ZMabc/ ',
    );
    await fireEvent.changeText(screen.getByLabelText('Название трека'), '  Мой трек  ');
    const button = screen.getByRole('button', {name: 'Добавить'});
    expect(button).toBeEnabled();
    await fireEvent.press(button);

    expect(resolveLink).toHaveBeenCalledWith('https://vm.tiktok.com/ZMabc/', 'Мой трек');
    expect(screen.getByLabelText('Название трека').props.value).toBe('');
  });

  it('без названия импорт получает undefined', async () => {
    const {services} = createTestServices();
    const resolveLink = jest.fn(async () => {});
    services.importer = {...services.importer, resolveLink};

    await renderWithServices(
      <AddTrackSheet onClose={() => {}} onOpenCookies={() => {}} />,
      services,
    );

    await fireEvent.changeText(screen.getByPlaceholderText('https://...'), 'https://youtube.com/x');
    const button = screen.getByRole('button', {name: 'Добавить'});
    expect(button).toBeEnabled();
    await fireEvent.press(button);

    expect(resolveLink).toHaveBeenCalledWith('https://youtube.com/x', undefined);
    expect(screen.getByPlaceholderText('https://...').props.value).toBe('');
  });
});
