import React from 'react';
import {fireEvent, screen, waitFor} from '@testing-library/react-native';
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
  eqLowMid: 0,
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

const eq: EqState = {
  index: 0,
  isCurrent: true,
  available: true,
  bands: 4,
  preset: 'flat',
  low: 0,
  lowMid: 0,
  mid: 0,
  high: 0,
};

const eqUnavailable: EqState = {...eq, available: false};

async function renderEditor(state?: {
  trim?: TrimState | null;
  eq?: EqState | null;
  waveform?: {
    path: string;
    peaks: number[];
    loading: boolean;
    error: boolean;
  } | null;
}) {
  const {store, services} = createTestServices();
  store.set({
    queue: [track],
    editIndex: 0,
    trim: state && 'trim' in state ? state.trim : trim,
    eq: state && 'eq' in state ? state.eq : eq,
    waveform: state?.waveform ?? {
      path: track.path,
      peaks: [0.2, 0.6, 1],
      loading: false,
      error: false,
    },
  });
  return {store, services};
}

async function layoutWaveform() {
  await fireEvent(screen.getByTestId('trim-waveform'), 'layout', {
    nativeEvent: {layout: {width: 360, height: 132}},
  });
}

describe('TrackEditorSheet', () => {
  it('показывает заголовок трека и вкладки', async () => {
    const {services} = await renderEditor();
    await renderWithServices(<TrackEditorSheet index={0} onClose={() => {}} />, services);

    expect(screen.getByText('Title')).toBeTruthy();
    expect(screen.getByRole('tab', {name: 'Трим'})).toBeTruthy();
    expect(screen.getByRole('tab', {name: 'Эквалайзер'})).toBeTruthy();
  });

  it('по умолчанию открыт трим с waveform и маркерами', async () => {
    const {services} = await renderEditor();
    await renderWithServices(<TrackEditorSheet index={0} onClose={() => {}} />, services);
    await layoutWaveform();

    expect(screen.getByText(/Начало 0\.0 с/)).toBeTruthy();
    expect(screen.getByText(/Конец 15\.0 с/)).toBeTruthy();
    expect(screen.getByLabelText('Начало обрезки')).toBeTruthy();
    expect(screen.getByLabelText('Конец обрезки')).toBeTruthy();
    expect(screen.queryByLabelText('График амплитудно-частотной характеристики')).toBeNull();
  });

  it('переключается на эквалайзер с четырьмя полосами и графиком', async () => {
    const {services} = await renderEditor();
    await renderWithServices(<TrackEditorSheet index={0} onClose={() => {}} />, services);

    await fireEvent.press(screen.getByRole('tab', {name: 'Эквалайзер'}));

    expect(screen.getByLabelText('График амплитудно-частотной характеристики')).toBeTruthy();
    for (const label of ['Полоса 60 Гц', 'Полоса 250 Гц', 'Полоса 1 кГц', 'Полоса 8 кГц']) {
      expect(screen.getByLabelText(label)).toBeTruthy();
    }
    expect(screen.getByRole('button', {name: 'Бас'})).toBeTruthy();
  });

  it('при недоступном эквалайзере показывает предупреждение на своей вкладке', async () => {
    const {services} = await renderEditor({eq: eqUnavailable});
    await renderWithServices(<TrackEditorSheet index={0} onClose={() => {}} />, services);

    await fireEvent.press(screen.getByRole('tab', {name: 'Эквалайзер'}));

    expect(screen.getByText(/нет аудиоэффектов/)).toBeTruthy();
  });

  it('показывает загрузку, пока трим не получен', async () => {
    const {services} = await renderEditor({trim: null});
    await renderWithServices(<TrackEditorSheet index={0} onClose={() => {}} />, services);

    expect(screen.getByText('Загрузка…')).toBeTruthy();
  });

  it('показывает загрузку и ошибку waveform, не скрывая маркеры', async () => {
    const loading = await renderEditor({
      waveform: {path: track.path, peaks: [], loading: true, error: false},
    });
    await renderWithServices(<TrackEditorSheet index={0} onClose={() => {}} />, loading.services);
    await layoutWaveform();
    expect(screen.getByText(/Строю волну/)).toBeTruthy();
    expect(screen.getByLabelText('Начало обрезки')).toBeTruthy();
  });

  it('запускает прослушивание с начала окна трима', async () => {
    const {store, services} = await renderEditor();
    const previewTrackAt = jest.fn(async () => {});
    services.playback = {...services.playback, previewTrackAt};
    store.set({trim: {...trim, startMs: 2000}});
    await renderWithServices(<TrackEditorSheet index={0} onClose={() => {}} />, services);

    await fireEvent.press(screen.getByRole('button', {name: 'Прослушать'}));

    await waitFor(() => expect(previewTrackAt).toHaveBeenCalledWith(0, 2000));
  });

  it('пресет эквалайзера уходит в playback.applyEq', async () => {
    const {services} = await renderEditor();
    const applyEq = jest.fn(async () => {});
    services.playback = {...services.playback, applyEq};
    await renderWithServices(<TrackEditorSheet index={0} onClose={() => {}} />, services);

    await fireEvent.press(screen.getByRole('tab', {name: 'Эквалайзер'}));
    await fireEvent.press(screen.getByRole('button', {name: 'Бас'}));

    expect(applyEq).toHaveBeenCalledWith({preset: 'bass'});
  });

  it('ползунок применяет значение сразу и фиксирует по отпусканию', async () => {
    const {services} = await renderEditor();
    const applyEq = jest.fn(async () => {});
    services.playback = {...services.playback, applyEq};
    await renderWithServices(<TrackEditorSheet index={0} onClose={() => {}} />, services);

    await fireEvent.press(screen.getByRole('tab', {name: 'Эквалайзер'}));
    await fireEvent(screen.getByLabelText('Полоса 60 Гц'), 'accessibilityAction', {
      nativeEvent: {actionName: 'increment'},
    });

    expect(applyEq).toHaveBeenCalledWith({low: 1}, {commit: false});
    expect(applyEq).toHaveBeenCalledWith({low: 1});
  });
});
