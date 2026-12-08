import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {seconds} from '../../../domain/album/duration';
import {colors, typography} from '../../../app/theme/tokens';
import {useAppServices, useAppState} from '../../../app/providers';
import {RoundButton} from '../../components/RoundButton';

export function PlayerBar({onAdd, onOpen}: {onAdd?: () => void; onOpen: () => void}) {
  const {player} = useAppState();
  const {playback} = useAppServices();

  return (
    <View style={styles.bar}>
      <Pressable style={styles.nowPlaying} onPress={onOpen}>
        <Text style={styles.title} numberOfLines={1}>
          {player?.title || 'Альбом не запущен'}
        </Text>
        <Text style={styles.meta}>
          {player?.isPlaying ? 'играет' : 'пауза'} · {seconds(player?.positionMs ?? 0)} с
        </Text>
      </Pressable>
      <RoundButton label={player?.isPlaying ? '❚❚' : '▶'} onPress={() => playback.toggle()} />
      <RoundButton label="▶|" onPress={() => playback.next()} />
      {onAdd ? <RoundButton label="+" variant="add" onPress={onAdd} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  nowPlaying: {flex: 1},
  title: {color: colors.textPrimary, fontSize: 15, fontWeight: '600'},
  meta: {
    color: colors.textSecondary,
    fontSize: typography.tiny,
    marginTop: 2,
  },
});
