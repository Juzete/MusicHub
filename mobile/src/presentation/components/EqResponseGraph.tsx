import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import Svg, {Defs, Line, LinearGradient, Path, Stop} from 'react-native-svg';
import {colors, radius, type} from '../../app/theme/tokens';
import {EQ_GRAPH_MAX_HZ, EQ_GRAPH_MIN_HZ, eqCurve, type EqBandValues} from '../../domain/eq/bands';
import {EQ_MAX_DB, EQ_MIN_DB} from '../../domain/eq/presets';

const POINTS = 60;
const VIEW_WIDTH = 300;
const HEIGHT = 128;

/** Кривая АЧХ из текущих полос: гладкая линия в неподвижной рамке, без живого микрофона. */
export function EqResponseGraph({values}: {values: EqBandValues}) {
  const curve = eqCurve(values, POINTS);
  const span = EQ_MAX_DB - EQ_MIN_DB;
  const center = HEIGHT / 2;
  const half = center - 8;
  const points = curve.map((db, index) => ({
    x: (index / (POINTS - 1)) * VIEW_WIDTH,
    y: center - (db / span) * half * 2,
  }));
  const line = points
    .map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(' ');
  const area = `${line} L ${VIEW_WIDTH} ${center} L 0 ${center} Z`;

  return (
    <View
      accessible
      accessibilityLabel="График амплитудно-частотной характеристики"
      style={styles.wrap}
    >
      <View style={styles.graph}>
        <Svg
          width="100%"
          height={HEIGHT}
          viewBox={`0 0 ${VIEW_WIDTH} ${HEIGHT}`}
          preserveAspectRatio="none"
        >
          <Defs>
            <LinearGradient id="eqFill" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.accent} stopOpacity="0.26" />
              <Stop offset="0.5" stopColor={colors.accent} stopOpacity="0.10" />
              <Stop offset="1" stopColor={colors.accent} stopOpacity="0.26" />
            </LinearGradient>
          </Defs>
          <Line
            x1="0"
            y1={center}
            x2={VIEW_WIDTH}
            y2={center}
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1"
            strokeDasharray="3 5"
          />
          <Path d={area} fill="url(#eqFill)" />
          <Path
            d={line}
            fill="none"
            stroke={colors.accent}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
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
  wrap: {gap: 6},
  graph: {
    height: HEIGHT,
    borderRadius: radius.lg,
    backgroundColor: colors.surfaceRaised,
    overflow: 'hidden',
  },
  axis: {flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 2},
  axisLabel: {...type.micro, color: colors.textMuted, fontVariant: ['tabular-nums']},
});
