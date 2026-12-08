import React from 'react';
import {fireEvent, screen, waitFor} from '@testing-library/react-native';
import {renderWithServices} from '../test-utils/renderWithServices';
import {createTestServices} from '../test-utils/services';
import {ConfirmDeleteSheet} from './ConfirmDeleteSheet';

describe('ConfirmDeleteSheet', () => {
  it('показывает варианты удаления и вызывает нужный колбэк', async () => {
    const {services} = createTestServices();
    const onSecondary = jest.fn();
    const onDelete = jest.fn();
    const onClose = jest.fn();

    await renderWithServices(
      <ConfirmDeleteSheet
        title="Удалить?"
        hint="Выберите вариант."
        secondaryLabel="Удалить из альбома"
        onSecondary={onSecondary}
        onDelete={onDelete}
        onClose={onClose}
      />,
      services,
    );

    await waitFor(() => expect(screen.getByText('Удалить из альбома')).toBeTruthy());
    // The header "Готово" would read like a confirmation, so it is hidden here.
    expect(screen.queryByText('Готово')).toBeNull();
    fireEvent.press(screen.getByText('Удалить из альбома'));
    expect(onSecondary).toHaveBeenCalled();

    fireEvent.press(screen.getByText('Удалить с устройства'));
    expect(onDelete).toHaveBeenCalled();

    fireEvent.press(screen.getByText('Отмена'));
    expect(onClose).toHaveBeenCalled();
  });
});
