import React from 'react';
import {Image, StyleSheet, Text, View} from 'react-native';
import {fallbackColor} from '../../domain/album/cover';
import {colors} from '../../app/theme/tokens';

/**
 * Обложка альбома/трека: реальная картинка из кадра видео, иначе — цветной квадрат с первой
 * буквой. Цвет берётся из обложки (`coverColor`) или детерминированно из названия (ADR-0010).
 */
export function CoverArt({
  seed,
  title,
  size = 64,
  color,
  imageUri,
}: {
  seed: string;
  title: string;
  size?: number;
  color?: string;
  imageUri?: string;
}) {
  const frame = {width: size, height: size, borderRadius: 16};

  if (imageUri) {
    return <Image source={{uri: `file://${imageUri}`}} style={frame} />;
  }

  return (
    <View style={[styles.cover, frame, {backgroundColor: color ?? fallbackColor(seed)}]}>
      <Text style={[styles.letter, {fontSize: Math.round(size * 0.4)}]} numberOfLines={1}>
        {title.trim().charAt(0).toUpperCase() || '♪'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {alignItems: 'center', justifyContent: 'center'},
  letter: {color: colors.accent, fontWeight: '700'},
});
