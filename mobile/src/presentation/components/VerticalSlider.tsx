import React, {useRef} from 'react';
import {StyleSheet, View} from 'react-native';
import {colors} from '../../app/theme/tokens';

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Вертикальный ползунок без внешних зависимостей: касание/перетаскивание по высоте.
 * Значение сообщается в onChange, а фиксируется в onCommit только по отпусканию/шагу доступности.
 */
export function VerticalSlider({
  value,
  min,
  max,
  step,
  height = 176,
  accessibilityLabel,
  valueText,
  onChange,
  onCommit,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  height?: number;
  accessibilityLabel: string;
  valueText?: string;
  onChange: (value: number) => void;
  onCommit?: (value: number) => void;
}) {
  const latest = useRef(value);
  latest.current = value;
  const span = Math.max(0.0001, max - min);

  const valueFromY = (y: number) => {
    const ratio = clamp(y / height, 0, 1);
    const raw = max - ratio * span;
    const stepped = Math.round(raw / step) * step;
    return clamp(stepped, min, max);
  };
  const yForValue = (v: number) => ((max - v) / span) * height;

  const moveTo = (y: number, commit: boolean) => {
    const next = valueFromY(y);
    latest.current = next;
    onChange(next);
    if (commit) {
      onCommit?.(next);
    }
  };

  const bump = (delta: number) => {
    const next = clamp(Math.round((value + delta) / step) * step, min, max);
    latest.current = next;
    onChange(next);
    onCommit?.(next);
  };

  const zero = min < 0 && max > 0 ? 0 : min;
  const zeroY = yForValue(zero);
  const valueY = yForValue(value);
  const fillTop = Math.min(zeroY, valueY);
  const fillHeight = Math.abs(zeroY - valueY);

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{
        min,
        max,
        now: value,
        text: valueText ?? String(value),
      }}
      accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]}
      onAccessibilityAction={event => {
        if (event.nativeEvent.actionName === 'increment') {
          bump(step);
        } else if (event.nativeEvent.actionName === 'decrement') {
          bump(-step);
        }
      }}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderGrant={event => moveTo(event.nativeEvent.locationY, false)}
      onResponderMove={event => moveTo(event.nativeEvent.locationY, false)}
      onResponderRelease={() => onCommit?.(latest.current)}
      onResponderTerminate={() => onCommit?.(latest.current)}
      style={[styles.hitArea, {height}]}
    >
      <View style={[styles.track, {height}]} pointerEvents="none">
        {min < 0 && max > 0 ? <View style={[styles.zero, {top: height / 2}]} /> : null}
        <View style={[styles.fill, {top: fillTop, height: Math.max(0, fillHeight)}]} />
      </View>
      <View
        pointerEvents="none"
        style={[styles.knob, {transform: [{translateY: clamp(valueY - 9, -9, height - 9)}]}]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hitArea: {width: 40, alignItems: 'center', justifyContent: 'center'},
  track: {
    width: 8,
    borderRadius: 4,
    backgroundColor: colors.control,
    overflow: 'hidden',
    position: 'relative',
  },
  zero: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.textPlaceholder,
    zIndex: 2,
  },
  fill: {
    position: 'absolute',
    left: 0,
    right: 0,
    backgroundColor: colors.accent,
    opacity: 0.55,
  },
  knob: {
    position: 'absolute',
    top: 0,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.accent,
    borderWidth: 2,
    borderColor: colors.background,
  },
});
