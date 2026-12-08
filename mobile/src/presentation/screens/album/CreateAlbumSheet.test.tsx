import React from 'react';
import {fireEvent, screen, waitFor} from '@testing-library/react-native';
import {renderWithServices} from '../../test-utils/renderWithServices';
import {createTestServices} from '../../test-utils/services';
import {CreateAlbumSheet} from './CreateAlbumSheet';

describe('CreateAlbumSheet', () => {
  it('кнопка «Создать» недоступна без названия', async () => {
    const {services} = createTestServices();

    await renderWithServices(<CreateAlbumSheet onClose={() => {}} onCreate={() => {}} />, services);

    expect(screen.getByRole('button', {name: 'Создать'})).toBeDisabled();
  });

  it('передаёт обрезанное название и настроение в onCreate', async () => {
    const {services} = createTestServices();
    const onCreate = jest.fn();

    await renderWithServices(<CreateAlbumSheet onClose={() => {}} onCreate={onCreate} />, services);

    fireEvent.changeText(screen.getByPlaceholderText(/Например/), '  Драйв  ');
    fireEvent.changeText(screen.getByPlaceholderText(/бодро/), 'бодро');

    const button = screen.getByRole('button', {name: 'Создать'});
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.press(button);

    expect(onCreate).toHaveBeenCalledWith('Драйв', 'бодро');
  });
});
