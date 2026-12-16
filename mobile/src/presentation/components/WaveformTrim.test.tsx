import React from 'react';
import {fireEvent, render, screen} from '@testing-library/react-native';
import {WaveformTrim} from './WaveformTrim';

const baseProps = {
  peaks: [0, 1, 0.5, 0.25],
  durationMs: 10000,
  startMs: 0,
  endMs: 10000,
  positionMs: 0,
  onSeek: () => {},
  onCommit: () => {},
};

async function renderWaveform(overrides: Partial<typeof baseProps> = {}) {
  const onSeek = jest.fn();
  const onCommit = jest.fn();
  await render(
    <WaveformTrim
      {...baseProps}
      {...overrides}
      onSeek={overrides.onSeek ?? onSeek}
      onCommit={overrides.onCommit ?? onCommit}
    />,
  );
  await fireEvent(screen.getByTestId('trim-waveform'), 'layout', {
    nativeEvent: {layout: {width: 360, height: 132}},
  });
  return {onSeek, onCommit};
}

describe('WaveformTrim', () => {
  it('показывает подписи и маркеры окна', async () => {
    await renderWaveform();

    expect(screen.getByText(/Начало 0\.0 с/)).toBeTruthy();
    expect(screen.getByText(/Конец 10\.0 с/)).toBeTruthy();
    expect(screen.getByLabelText('Начало обрезки')).toBeTruthy();
    expect(screen.getByLabelText('Конец обрезки')).toBeTruthy();
  });

  it('тап по волне переводит позицию в миллисекунды', async () => {
    const {onSeek} = await renderWaveform();

    await fireEvent(screen.getByTestId('trim-waveform-surface'), 'responderRelease', {
      nativeEvent: {locationX: 162},
    });

    expect(onSeek).toHaveBeenCalledWith(5000);
  });

  it('шаг доступности двигает маркер начала и фиксирует окно', async () => {
    const {onCommit} = await renderWaveform();

    await fireEvent(screen.getByLabelText('Начало обрезки'), 'accessibilityAction', {
      nativeEvent: {actionName: 'increment'},
    });

    expect(onCommit).toHaveBeenCalledWith(1000, 10000);
  });
});
