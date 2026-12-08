import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {colors} from '../../app/theme/tokens';

/**
 * Заглушка обложки: цветной квадрат с первой буквой названия.
 * Этап «Обложки и цвет» заменит цвет на извлечённый из реальной обложки (ADR-0010).
 */
const TINTS = ['#1B3A2E', '#2A2340', '#3A2A1E', '#1E2A3A', '#3A1F22', '#243A1B'] as const;

function tintFor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 2147483647;
  }
  return TINTS[hash % TINTS.length];
}

export function CoverArt({
  seed,
  title,
  size = 64,
  color,
}: {
  seed: string;
  title: string;
  size?: number;
  color?: string;
}) {
  return (
    <View
      style={[styles.cover, {width: size, height: size, backgroundColor: color ?? tintFor(seed)}]}
    >
      <Text style={[styles.letter, {fontSize: Math.round(size * 0.4)}]} numberOfLines={1}>
        {title.trim().charAt(0).toUpperCase() || '♪'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {borderRadius: 16, alignItems: 'center', justifyContent: 'center'},
  letter: {color: colors.accent, fontWeight: '700'},
});
