import React from 'react';
import {Image, StyleSheet, Text, View} from 'react-native';
import {fallbackColor} from '../../domain/album/cover';
import {radius as radii, type} from '../../app/theme/tokens';
import {absoluteFill} from '../../app/theme/layout';

/**
 * Обложка: реальная картинка из кадра видео, иначе — цветной квадрат с первой буквой.
 * Цвет берётся из обложки или детерминированно из названия (ADR-0010).
 */
export function CoverArt({
  seed,
  title,
  size = 64,
  color,
  imageUri,
  fill = false,
  rounded = radii.lg,
}: {
  seed: string;
  title: string;
  size?: number;
  color?: string;
  imageUri?: string;
  /** Занять всю ширину контейнера квадратом; используется в сетках и шапках. */
  fill?: boolean;
  rounded?: number;
}) {
  const frame = fill
    ? {width: '100%' as const, aspectRatio: 1, borderRadius: rounded}
    : {width: size, height: size, borderRadius: rounded};
  const letterSize = fill ? 52 : Math.round(size * 0.38);

  if (imageUri) {
    return (
      <Image
        source={{uri: imageUri.startsWith('file://') ? imageUri : `file://${imageUri}`}}
        style={[styles.cover, frame]}
        accessible={false}
      />
    );
  }

  return (
    <View style={[styles.cover, frame, {backgroundColor: color ?? fallbackColor(seed)}]}>
      <View style={styles.sheen} />
      <Text
        style={[type.display, styles.letter, {fontSize: letterSize, lineHeight: letterSize * 1.15}]}
        numberOfLines={1}
        accessible={false}
      >
        {title.trim().charAt(0).toUpperCase() || '♪'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  cover: {alignItems: 'center', justifyContent: 'center', overflow: 'hidden'},
  sheen: {
    ...absoluteFill,
    backgroundColor: 'rgba(255,255,255,0.05)',
  },
  letter: {color: 'rgba(255,255,255,0.92)', fontWeight: '700'},
});
