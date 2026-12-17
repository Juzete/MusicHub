import React from 'react';
import {fireEvent, screen} from '@testing-library/react-native';
import type {Album} from '../../../domain/album/types';
import {renderWithServices} from '../../test-utils/renderWithServices';
import {createTestServices} from '../../test-utils/services';
import {AlbumPickerSheet} from './AlbumPickerSheet';

const album: Album = {id: 'album-1', title: 'Драйв'};

describe('AlbumPickerSheet', () => {
  it('показывает подсказку и возвращает выбранный альбом', async () => {
    const {store, services} = createTestServices();
    store.set({albums: [album], albumCounts: {'album-1': 2}});

    const onPick = jest.fn();
    await renderWithServices(<AlbumPickerSheet onClose={() => {}} onPick={onPick} />, services);

    expect(screen.getByText(/Выберите альбом/)).toBeTruthy();
    expect(screen.getByText(/2 тр\./)).toBeTruthy();

    fireEvent.press(screen.getByText('Драйв'));

    expect(onPick).toHaveBeenCalledWith('album-1');
  });

  it('поддерживает свой заголовок и подсказку для share', async () => {
    const {store, services} = createTestServices();
    store.set({albums: [album]});
    await renderWithServices(
      <AlbumPickerSheet
        title="Куда добавить трек?"
        hint="Файл будет добавлен только в выбранный альбом."
        onClose={() => {}}
        onPick={() => {}}
      />,
      services,
    );

    expect(screen.getByText('Куда добавить трек?')).toBeTruthy();
    expect(screen.getByText(/только в выбранный альбом/)).toBeTruthy();
  });
});
