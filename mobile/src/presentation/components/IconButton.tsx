import React from 'react';
import {Pressable, StyleSheet} from 'react-native';
import {colors, radius, sizes} from '../../app/theme/tokens';
import {Icon, type IconName} from './Icon';

/**
 * Квадратная кнопка фиксированного размера. Размер не зависит от значка или подписи, поэтому
 * соседние элементы не сдвигаются при смене состояния.
 */
export function IconButton({
  icon,
  label,
  onPress,
  tone = 'default',
  disabled = false,
  size = sizes.iconButton,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  tone?: 'default' | 'primary' | 'plain' | 'danger';
  disabled?: boolean;
  size?: number;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{disabled}}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({pressed}) => [
        styles.button,
        {width: size, height: size, borderRadius: radius.pill},
        tone === 'primary' && styles.primary,
        tone === 'danger' && styles.danger,
        disabled && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      <Icon
        name={icon}
        size={Math.min(24, Math.round(size * 0.48))}
        color={
          tone === 'primary'
            ? colors.onAccent
            : tone === 'danger'
            ? colors.danger
            : tone === 'plain'
            ? colors.textSecondary
            : colors.textPrimary
        }
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {alignItems: 'center', justifyContent: 'center', backgroundColor: colors.control},
  primary: {backgroundColor: colors.accent},
  danger: {backgroundColor: colors.dangerMuted},
  plain: {backgroundColor: 'transparent'},
  disabled: {opacity: 0.45},
  pressed: {opacity: 0.72, transform: [{scale: 0.96}]},
});
