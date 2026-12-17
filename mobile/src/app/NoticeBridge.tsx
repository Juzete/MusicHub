import {useEffect} from 'react';
import {useAppServices, useAppSelector} from './providers';
import {importNotice, noticeFromStatus} from '../application/notices/status-notice';

/**
 * Единственная точка, где результат старого сценария превращается в карточку уведомления.
 * Мост живёт рядом с композицией, поэтому экраны больше не читают `status` для вывода под шапкой.
 */
export function NoticeBridge() {
  const {notices} = useAppServices();
  const status = useAppSelector(state => state.status);
  const importProgress = useAppSelector(state => state.importProgress);
  const importPhase = useAppSelector(state => state.importPhase);

  useEffect(() => {
    const mapped = noticeFromStatus(status);
    if (!mapped) {
      return;
    }
    notices.show({
      key: 'command-result',
      tone: mapped.tone,
      title: mapped.title,
      detail: mapped.detail,
      sticky: mapped.sticky,
    });
  }, [status, notices]);

  useEffect(() => {
    const active = importProgress !== null || importPhase !== null;
    if (!active) {
      notices.dismissKey('import');
      return;
    }
    const mapped = importNotice(importProgress, importPhase);
    if (!mapped) {
      return;
    }
    notices.show({
      key: 'import',
      tone: 'progress',
      title: mapped.title,
      detail: mapped.detail,
      sticky: true,
      progress: importProgress ?? undefined,
      action: {kind: 'cancel-import', label: 'Отмена'},
    });
  }, [importProgress, importPhase, notices]);

  return null;
}
