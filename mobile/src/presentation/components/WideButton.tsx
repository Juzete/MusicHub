import React from 'react';
import {Pressable, StyleSheet, Text} from 'react-native';
import {colors, radius, sizes, spacing, type} from '../../app/theme/tokens';

/**
 * Основная кнопка действия. Высота фиксирована, подпись не меняет геометрию соседей.
 * Ширину задаёт контейнер: в колонке — растяжение, в строке — `flex: 1` на обёртке.
 */
export function WideButton({
  label,
  onPress,
  variant = 'default',
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  variant?: 'default' | 'primary' | 'danger' | 'ghost';
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled}}
      disabled={disabled}
      onPress={onPress}
      style={({pressed}) => [
        styles.button,
        variant === 'primary' && styles.primary,
        variant === 'danger' && styles.danger,
        variant === 'ghost' && styles.ghost,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <Text
        style={[
          styles.text,
          variant === 'primary' && styles.primaryText,
          variant === 'danger' && styles.dangerText,
          variant === 'ghost' && styles.ghostText,
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: sizes.touch,
    paddingHorizontal: spacing.xl,
    borderRadius: radius.md,
    backgroundColor: colors.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {backgroundColor: colors.accent},
  danger: {backgroundColor: colors.dangerSurface},
  ghost: {backgroundColor: 'transparent'},
  disabled: {opacity: 0.45},
  pressed: {opacity: 0.78, transform: [{scale: 0.985}]},
  text: {...type.labelStrong, color: colors.textPrimary},
  primaryText: {color: colors.onAccent},
  dangerText: {color: colors.danger},
  ghostText: {color: colors.textSecondary},
});
