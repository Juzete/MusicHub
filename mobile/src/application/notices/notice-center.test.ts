import {createNoticeCenter} from './notice-center';

describe('NoticeCenter', () => {
  it('держит очередь и показывает по одной карточке', () => {
    const center = createNoticeCenter();
    center.show({key: 'one', tone: 'success', title: 'Готово'});
    center.show({key: 'two', tone: 'info', title: 'Ещё одно'});

    expect(center.getState().notices.map(notice => notice.key)).toEqual(['one', 'two']);
  });

  it('обновляет сообщение с тем же ключом вместо дублирования', () => {
    const center = createNoticeCenter();
    center.show({key: 'import', tone: 'progress', title: 'Добавляю', progress: 0.2});
    center.show({key: 'import', tone: 'progress', title: 'Добавляю', progress: 0.8});

    expect(center.getState().notices).toHaveLength(1);
    expect(center.getState().notices[0].progress).toBe(0.8);
  });

  it('ошибка встаёт впереди прогресса, не вытесняя другую ошибку', () => {
    const center = createNoticeCenter();
    center.show({key: 'import', tone: 'progress', title: 'Добавляю'});
    center.show({key: 'one', tone: 'error', title: 'Первая ошибка'});
    center.show({key: 'two', tone: 'error', title: 'Вторая ошибка'});

    expect(center.getState().notices.map(notice => notice.key)).toEqual(['one', 'two', 'import']);
  });

  it('закрывает по id и по ключу', () => {
    const center = createNoticeCenter();
    const id = center.show({key: 'one', tone: 'success', title: 'Готово'});
    center.show({key: 'two', tone: 'info', title: 'Второе'});
    center.dismiss(id);
    expect(center.getState().notices.map(notice => notice.key)).toEqual(['two']);
    center.dismissKey('two');
    expect(center.getState().notices).toEqual([]);
  });
});
