import React from 'react';
import {RenameTrackSheet} from '../rename-track/RenameTrackSheet';

/** Переименование альбома: та же форма, но подпись объясняет, где видно название. */
export function RenameAlbumSheet({
  title,
  onClose,
  onRename,
}: {
  title: string;
  onClose: () => void;
  onRename: (title: string) => void;
}) {
  return (
    <RenameTrackSheet
      title={title}
      heading="Переименовать альбом"
      hint="Название видно на плитке и в шапке альбома."
      inputLabel="Название альбома"
      placeholder="Как назвать альбом"
      onClose={onClose}
      onRename={onRename}
    />
  );
}
