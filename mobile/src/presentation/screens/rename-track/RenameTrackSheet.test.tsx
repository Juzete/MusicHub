import React from 'react';
import {fireEvent, render, screen} from '@testing-library/react-native';
import {RenameTrackSheet} from './RenameTrackSheet';

describe('RenameTrackSheet', () => {
  it('показывает текущее название и не даёт сохранить его без изменения', async () => {
    await render(<RenameTrackSheet title="Старое" onClose={() => {}} onRename={() => {}} />);

    expect(screen.getByLabelText('Название трека').props.value).toBe('Старое');
    expect(screen.getByRole('button', {name: 'Сохранить'})).toBeDisabled();
  });

  it('сохраняет обрезанное новое название', async () => {
    const onRename = jest.fn();
    await render(<RenameTrackSheet title="Старое" onClose={() => {}} onRename={onRename} />);

    await fireEvent.changeText(screen.getByLabelText('Название трека'), '  Новое  ');
    const save = screen.getByRole('button', {name: 'Сохранить'});
    expect(save).toBeEnabled();
    await fireEvent.press(save);

    expect(onRename).toHaveBeenCalledWith('Новое');
  });

  it('пустое название сохранить нельзя, «Отмена» закрывает шит', async () => {
    const onClose = jest.fn();
    await render(<RenameTrackSheet title="Старое" onClose={onClose} onRename={() => {}} />);

    await fireEvent.changeText(screen.getByLabelText('Название трека'), '   ');
    expect(screen.getByRole('button', {name: 'Сохранить'})).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', {name: 'Отмена'}));

    expect(onClose).toHaveBeenCalled();
  });
});
