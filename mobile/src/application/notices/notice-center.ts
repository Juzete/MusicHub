/**
 * Очередь уведомлений приложения. Одна карточка видима, остальные ждут; сообщения одного ключа
 * обновляются на месте, ошибки обгоняют информационные. Время показа — забота UI: центр хранит
 * только содержимое и порядок.
 */

export type NoticeTone = 'success' | 'info' | 'progress' | 'error';

export type NoticeAction =
  | {kind: 'cancel-import'; label: string}
  | {kind: 'open-cookies'; label: string};

export type Notice = {
  id: string;
  /** Стабильный ключ: прогресс и повтор того же события заменяют друг друга. */
  key: string;
  tone: NoticeTone;
  title: string;
  detail?: string;
  /** Закреплённое сообщение не скрывается по таймеру. */
  sticky?: boolean;
  /** 0..1 для тона progress. */
  progress?: number;
  action?: NoticeAction;
};

export type NoticeInput = Omit<Notice, 'id'> & {id?: string};

export type NoticeState = {notices: Notice[]};

export type NoticeCenter = {
  getState(): NoticeState;
  subscribe(listener: () => void): () => void;
  show(input: NoticeInput): string;
  update(key: string, patch: Partial<Omit<Notice, 'id' | 'key'>>): void;
  dismiss(id: string): void;
  dismissKey(key: string): void;
};

let sequence = 0;

export function createNoticeCenter(): NoticeCenter {
  let state: NoticeState = {notices: []};
  const listeners = new Set<() => void>();

  const emit = (notices: Notice[]) => {
    state = {notices};
    listeners.forEach(listener => listener());
  };

  const getState = () => state;
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

  const show = (input: NoticeInput) => {
    const id = input.id ?? `notice-${Date.now()}-${sequence++}`;
    const next: Notice = {...input, id};
    const existing = state.notices.findIndex(notice => notice.key === next.key);
    let notices = [...state.notices];
    if (existing >= 0) {
      notices[existing] = {...notices[existing], ...next, id: notices[existing].id};
    } else if (next.tone === 'error') {
      // Ошибка важнее идущего прогресса и обычных сообщений, но не вытесняет другую ошибку.
      const firstError = notices.findIndex(notice => notice.tone === 'error');
      notices.splice(firstError >= 0 ? firstError + 1 : 0, 0, next);
    } else {
      notices.push(next);
    }
    emit(notices);
    return notices.find(notice => notice.key === next.key)?.id ?? id;
  };

  const update = (key: string, patch: Partial<Omit<Notice, 'id' | 'key'>>) => {
    const notices = state.notices.map(notice =>
      notice.key === key ? {...notice, ...patch} : notice,
    );
    emit(notices);
  };

  const dismiss = (id: string) => {
    emit(state.notices.filter(notice => notice.id !== id));
  };

  const dismissKey = (key: string) => {
    emit(state.notices.filter(notice => notice.key !== key));
  };

  return {getState, subscribe, show, update, dismiss, dismissKey};
}
