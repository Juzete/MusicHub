import React, {useState} from 'react';
import {Pressable, StyleSheet, Text, TextInput, View} from 'react-native';
import type {Track} from '../../../domain/album/types';
import {colors, radius, spacing, type} from '../../../app/theme/tokens';
import {Sheet} from '../../components/Sheet';
import {WideButton} from '../../components/WideButton';
import {Hint} from '../../components/Hint';
import {Icon, type IconName} from '../../components/Icon';

type Mode = 'menu' | 'rename' | 'confirm';

/**
 * Контекстные действия трека в одной шторке. Переименование и подтверждение удаления — шаги
 * этой же шторки, поэтому длинное нажатие не открывает цепочку окон и не двигает список.
 */
export function TrackActionsSheet({
  track,
  onClose,
  onEdit,
  onRename,
  onSelectMore,
  onRemoveFromAlbum,
  onDeleteFromDevice,
}: {
  track: Track;
  onClose: () => void;
  onEdit?: () => void;
  onRename: (title: string) => unknown;
  onSelectMore?: () => void;
  onRemoveFromAlbum?: () => unknown;
  onDeleteFromDevice?: () => unknown;
}) {
  const [mode, setMode] = useState<Mode>('menu');
  const [value, setValue] = useState(track.title);
  const next = value.trim();
  const canSave = next.length > 0 && next !== track.title.trim();

  const saveRename = () => {
    if (!canSave) {
      return;
    }
    Promise.resolve(onRename(next)).then(onClose);
  };

  const run = (action: (() => unknown) | undefined) => {
    if (!action) {
      return;
    }
    Promise.resolve(action()).then(onClose);
  };

  if (mode === 'rename') {
    return (
      <Sheet title="Переименовать трек" onClose={onClose} height="large">
        <Text style={styles.fieldLabel}>Название</Text>
        <TextInput
          value={value}
          onChangeText={setValue}
          placeholder="Как назвать трек"
          placeholderTextColor={colors.textPlaceholder}
          accessibilityLabel="Название трека"
          style={styles.input}
          autoFocus
          selectTextOnFocus
        />
        <Hint>Название общее для библиотеки, всех альбомов и плеера.</Hint>
        <View style={styles.row}>
          <View style={styles.flex}>
            <WideButton label="Назад" onPress={() => setMode('menu')} />
          </View>
          <View style={styles.flex}>
            <WideButton
              label="Сохранить"
              variant="primary"
              onPress={saveRename}
              disabled={!canSave}
            />
          </View>
        </View>
      </Sheet>
    );
  }

  if (mode === 'confirm') {
    return (
      <Sheet title="Удалить трек?" onClose={onClose} height="large">
        <Text style={styles.confirmText}>
          «Убрать из альбома» сохранит файл в библиотеке. «Удалить с устройства» уберёт его из всех
          альбомов и с устройства.
        </Text>
        {onRemoveFromAlbum ? (
          <WideButton label="Убрать из альбома" onPress={() => run(onRemoveFromAlbum)} />
        ) : null}
        {onDeleteFromDevice ? (
          <WideButton
            label="Удалить с устройства"
            variant="danger"
            onPress={() => run(onDeleteFromDevice)}
          />
        ) : null}
        <WideButton label="Отмена" variant="ghost" onPress={() => setMode('menu')} />
      </Sheet>
    );
  }

  return (
    <Sheet title={track.title} onClose={onClose} height="compact">
      {onEdit ? <ActionRow icon="edit" label="Настроить трек" onPress={onEdit} /> : null}
      <ActionRow icon="edit" label="Переименовать" onPress={() => setMode('rename')} />
      {onSelectMore ? <ActionRow icon="check" label="Выбрать ещё" onPress={onSelectMore} /> : null}
      {onRemoveFromAlbum || onDeleteFromDevice ? (
        <ActionRow icon="trash" label="Удалить…" tone="danger" onPress={() => setMode('confirm')} />
      ) : null}
    </Sheet>
  );
}

function ActionRow({
  icon,
  label,
  onPress,
  tone = 'default',
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  tone?: 'default' | 'danger';
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({pressed}) => [styles.action, pressed && styles.pressed]}
    >
      <View style={[styles.actionIcon, tone === 'danger' && styles.actionIconDanger]}>
        <Icon
          name={icon}
          size={20}
          color={tone === 'danger' ? colors.danger : colors.textPrimary}
        />
      </View>
      <Text style={[styles.actionLabel, tone === 'danger' && styles.dangerText]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    minHeight: 56,
    paddingHorizontal: spacing.xs,
  },
  pressed: {opacity: 0.65},
  actionIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.control,
  },
  actionIconDanger: {backgroundColor: colors.dangerMuted},
  actionLabel: {...type.body, color: colors.textPrimary},
  dangerText: {color: colors.danger},
  flex: {flex: 1},
  row: {flexDirection: 'row', gap: spacing.md},
  fieldLabel: {...type.caption, color: colors.textMuted, textTransform: 'uppercase'},
  input: {
    ...type.body,
    backgroundColor: colors.surfaceRaised,
    color: colors.textPrimary,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  confirmText: {...type.body, color: colors.textSecondary},
});
