import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {colors, typography} from '../../app/theme/tokens';
import {EQ_GRAPH_MAX_HZ, EQ_GRAPH_MIN_HZ, eqCurve, type EqBandValues} from '../../domain/eq/bands';
import {EQ_MAX_DB, EQ_MIN_DB} from '../../domain/eq/presets';

const POINTS = 60;

/** Кривая АЧХ из текущих четырёх полос: наглядная «волна частот» без микрофона и фейков. */
export function EqResponseGraph({values}: {values: EqBandValues}) {
  const curve = eqCurve(values, POINTS);
  const span = EQ_MAX_DB - EQ_MIN_DB;
  const height = 128;
  const center = height / 2;
  const half = center - 8;

  return (
    <View
      accessible
      accessibilityLabel="График амплитудно-частотной характеристики"
      style={styles.wrap}
    >
      <View style={[styles.graph, {height}]}>
        <View style={[styles.zero, {top: center}]} />
        {curve.map((db, index) => {
          const barHeight = Math.max(1, (Math.abs(db) / span) * half * 2);
          const top = db >= 0 ? center - barHeight : center;
          return (
            <View
              key={index}
              style={[
                styles.bar,
                {
                  left: `${(index / POINTS) * 100}%`,
                  width: `${100 / POINTS - 0.25}%`,
                  top,
                  height: barHeight,
                  backgroundColor: db >= 0 ? colors.accent : colors.textSecondary,
                  opacity: 0.35 + Math.min(1, Math.abs(db) / 12) * 0.65,
                },
              ]}
            />
          );
        })}
      </View>
      <View style={styles.axis}>
        <Text style={styles.axisLabel}>{EQ_GRAPH_MIN_HZ} Гц</Text>
        <Text style={styles.axisLabel}>1 кГц</Text>
        <Text style={styles.axisLabel}>{EQ_GRAPH_MAX_HZ / 1000} кГц</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {gap: 4},
  graph: {
    position: 'relative',
    borderRadius: 12,
    backgroundColor: colors.surfaceRaised,
    overflow: 'hidden',
  },
  zero: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.textPlaceholder,
  },
  bar: {position: 'absolute'},
  axis: {flexDirection: 'row', justifyContent: 'space-between'},
  axisLabel: {color: colors.textMuted, fontSize: typography.tiny},
});
