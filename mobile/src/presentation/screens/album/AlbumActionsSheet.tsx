import React from 'react';
import {Sheet} from '../../components/Sheet';
import {WideButton} from '../../components/WideButton';

/** Действия над альбомом: название, пользовательская обложка и удаление. */
export function AlbumActionsSheet({
  albumTitle,
  onClose,
  onRename,
  onChangeCover,
  onDelete,
}: {
  albumTitle: string;
  onClose: () => void;
  onRename: () => void;
  onChangeCover: () => void;
  onDelete: () => void;
}) {
  return (
    <Sheet title={albumTitle} onClose={onClose}>
      <WideButton label="Переименовать" onPress={onRename} />
      <WideButton label="Изменить обложку" onPress={onChangeCover} />
      <WideButton label="Удалить альбом" variant="danger" onPress={onDelete} />
    </Sheet>
  );
}
