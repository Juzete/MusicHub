import React from 'react';
import {act, fireEvent, screen, waitFor} from '@testing-library/react-native';
import {NoticeHost} from '../presentation/components/NoticeHost';
import {NoticeBridge} from './NoticeBridge';
import {renderWithServices} from '../presentation/test-utils/renderWithServices';
import {createTestServices} from '../presentation/test-utils/services';

describe('уведомления приложения', () => {
  it('показывают карточку вместо строки под шапкой и закрываются', async () => {
    const {services} = createTestServices();
    services.notices.show({key: 'result', tone: 'success', title: 'Готово'});
    await renderWithServices(<NoticeHost />, services);

    expect(screen.getByText('Готово')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', {name: 'Закрыть уведомление'}));

    await waitFor(() => expect(screen.queryByText('Готово')).toBeNull());
  });

  it('ошибка из старого status становится закреплённой карточкой', async () => {
    const {store, services} = createTestServices();
    await renderWithServices(
      <>
        <NoticeBridge />
        <NoticeHost />
      </>,
      services,
    );

    await act(async () => {
      store.set({status: 'Ошибка IMPORT_FAILED: boom'});
    });

    await waitFor(() => expect(screen.getByText('Не получилось')).toBeTruthy());
    expect(screen.getByText('IMPORT_FAILED: boom')).toBeTruthy();
  });

  it('ход импорта показывает действие отмены и не дублируется', async () => {
    const {store, services} = createTestServices();
    const onAction = jest.fn();
    await renderWithServices(
      <>
        <NoticeBridge />
        <NoticeHost onAction={onAction} />
      </>,
      services,
    );

    await act(async () => {
      store.set({importProgress: 0.4, importPhase: 'download'});
    });
    await waitFor(() => expect(screen.getByText('Добавляю трек')).toBeTruthy());
    await act(async () => {
      store.set({importProgress: 0.8});
    });
    expect(screen.getAllByText('Добавляю трек')).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', {name: 'Отмена'}));

    expect(onAction).toHaveBeenCalledWith(
      expect.objectContaining({kind: 'cancel-import'}),
      expect.any(Function),
    );
  });
});
