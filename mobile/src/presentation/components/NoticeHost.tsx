import React, {useEffect, useRef, useState} from 'react';
import {Animated, Keyboard, Platform, Pressable, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import type {NoticeAction, NoticeTone} from '../../application/notices/notice-center';
import {useAppServices, useNotices} from '../../app/providers';
import {colors, motion, radius, sizes, spacing, type} from '../../app/theme/tokens';
import {Icon, type IconName} from './Icon';
import {useReducedMotion} from '../hooks/useReducedMotion';

const ICON: Record<NoticeTone, IconName> = {
  success: 'check',
  info: 'info',
  progress: 'clock',
  error: 'warning',
};

const AUTO_DISMISS_MS = 4200;

/**
 * Слой карточек поверх окон и экранов. Он не занимает места в потоке, поэтому появление и
 * исчезновение уведомления не сдвигает ни одну кнопку. Всегда видна только первая карточка
 * очереди; после закрытия на её место приходит следующая.
 */
export function NoticeHost({
  onAction,
}: {
  onAction?: (action: NoticeAction, dismiss: () => void) => void;
}) {
  const {notices} = useAppServices();
  const {notices: queue} = useNotices();
  const featured = queue[0];
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const appear = useRef(new Animated.Value(0)).current;
  const [keyboard, setKeyboard] = useState(0);

  useEffect(() => {
    const show = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      event => setKeyboard(event.endCoordinates.height),
    );
    const hide = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setKeyboard(0),
    );
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  useEffect(() => {
    if (!featured) {
      return;
    }
    appear.setValue(reduced ? 1 : 0);
    if (!reduced) {
      Animated.spring(appear, {
        toValue: 1,
        useNativeDriver: true,
        stiffness: motion.spring.stiffness,
        damping: motion.spring.damping,
      }).start();
    }
    if (featured.sticky || featured.tone === 'error' || featured.tone === 'progress') {
      return;
    }
    const timer = setTimeout(() => {
      notices.dismiss(featured.id);
    }, AUTO_DISMISS_MS);
    return () => clearTimeout(timer);
  }, [featured, appear, notices, reduced]);

  if (!featured) {
    return null;
  }

  const tone = featured.tone;
  const accent =
    tone === 'error'
      ? colors.danger
      : tone === 'progress'
      ? colors.warning
      : tone === 'success'
      ? colors.accent
      : colors.textSecondary;
  const translateY = appear.interpolate({inputRange: [0, 1], outputRange: [16, 0]});

  const dismiss = () => notices.dismiss(featured.id);

  return (
    <View
      pointerEvents="box-none"
      style={[styles.layer, {bottom: Math.max(insets.bottom, 8) + sizes.miniPlayer + 8 + keyboard}]}
    >
      <Animated.View
        accessibilityRole={tone === 'error' ? 'alert' : undefined}
        accessibilityLiveRegion={tone === 'error' ? 'assertive' : 'polite'}
        style={[
          styles.card,
          tone === 'error' && styles.cardError,
          {opacity: appear, transform: [{translateY}]},
        ]}
      >
        <View style={[styles.toneDot, {backgroundColor: accent}]}>
          <Icon name={ICON[tone]} size={18} color={colors.background} />
        </View>
        <View style={styles.copy}>
          <Text style={styles.title} numberOfLines={2}>
            {featured.title}
          </Text>
          {featured.detail ? (
            <Text style={styles.detail} numberOfLines={2}>
              {featured.detail}
            </Text>
          ) : null}
          {tone === 'progress' ? (
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {width: `${Math.round(Math.max(0, Math.min(1, featured.progress ?? 0)) * 100)}%`},
                ]}
              />
            </View>
          ) : null}
        </View>
        {featured.action ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={featured.action.label}
            onPress={() => onAction?.(featured.action as NoticeAction, dismiss)}
            style={styles.action}
          >
            <Text style={styles.actionLabel}>{featured.action.label}</Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Закрыть уведомление"
          onPress={dismiss}
          hitSlop={8}
          style={styles.close}
        >
          <Icon name="close" size={16} color={colors.textSecondary} />
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    zIndex: 100,
    elevation: 100,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceGlass,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255,255,255,0.12)',
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 18,
    shadowOffset: {width: 0, height: 8},
    elevation: 12,
  },
  cardError: {borderColor: 'rgba(255,143,143,0.42)'},
  toneDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: {flex: 1, minWidth: 0},
  title: {...type.labelStrong, color: colors.textPrimary},
  detail: {...type.caption, color: colors.textSecondary, marginTop: 1},
  progressTrack: {
    height: 2,
    borderRadius: 1,
    backgroundColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
    marginTop: spacing.sm,
  },
  progressFill: {height: 2, backgroundColor: colors.warning},
  action: {paddingHorizontal: spacing.sm, paddingVertical: spacing.sm},
  actionLabel: {...type.labelStrong, color: colors.accent},
  close: {width: 28, height: 28, alignItems: 'center', justifyContent: 'center'},
});
