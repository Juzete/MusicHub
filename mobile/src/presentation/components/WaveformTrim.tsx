import React, {useEffect, useMemo, useRef, useState} from 'react';
import {PanResponder, StyleSheet, Text, View} from 'react-native';
import {seconds} from '../../domain/album/duration';
import {
  TRIM_STEP_MS,
  msToRatio,
  ratioToMs,
  trimEndFromPosition,
  trimStartFromPosition,
} from '../../domain/trim/rules';
import {resamplePeaks} from '../../domain/trim/waveform';
import {colors, typography} from '../../app/theme/tokens';

const BAR_COUNT = 120;
const HANDLE_PAD = 18;
const WAVE_HEIGHT = 132;

type Props = {
  peaks: number[];
  durationMs: number;
  startMs: number;
  endMs: number;
  positionMs: number;
  onSeek: (positionMs: number) => void;
  onCommit: (startMs: number, endMs: number) => void;
};

/** Waveform с двумя маркерами окна и playhead; тап по волне — переход в точку. */
export function WaveformTrim({
  peaks,
  durationMs,
  startMs,
  endMs,
  positionMs,
  onSeek,
  onCommit,
}: Props) {
  const [width, setWidth] = useState(0);
  const innerWidth = Math.max(0, width - HANDLE_PAD * 2);
  const [draft, setDraft] = useState({startMs, endMs});
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const layoutRef = useRef({innerWidth, durationMs});
  layoutRef.current = {innerWidth, durationMs};
  const callbacks = useRef({onSeek, onCommit});
  callbacks.current = {onSeek, onCommit};
  const origin = useRef<{startMs: number; endMs: number} | null>(null);

  useEffect(() => {
    const next = {startMs, endMs};
    draftRef.current = next;
    setDraft(next);
  }, [startMs, endMs]);

  const updateDraft = (next: {startMs: number; endMs: number}) => {
    draftRef.current = next;
    setDraft(next);
  };
  const commit = () => callbacks.current.onCommit(draftRef.current.startMs, draftRef.current.endMs);

  const startPan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          origin.current = {...draftRef.current};
        },
        onPanResponderMove: (_event, gesture) => {
          const base = origin.current;
          const geometry = layoutRef.current;
          if (!base || geometry.innerWidth <= 0 || geometry.durationMs <= 0) {
            return;
          }
          const deltaMs = (gesture.dx / geometry.innerWidth) * geometry.durationMs;
          updateDraft({
            startMs: trimStartFromPosition(base.startMs + deltaMs, base.endMs, geometry.durationMs),
            endMs: base.endMs,
          });
        },
        onPanResponderRelease: () => {
          origin.current = null;
          commit();
        },
        onPanResponderTerminate: () => {
          origin.current = null;
          commit();
        },
      }),
    [],
  );

  const endPan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          origin.current = {...draftRef.current};
        },
        onPanResponderMove: (_event, gesture) => {
          const base = origin.current;
          const geometry = layoutRef.current;
          if (!base || geometry.innerWidth <= 0 || geometry.durationMs <= 0) {
            return;
          }
          const deltaMs = (gesture.dx / geometry.innerWidth) * geometry.durationMs;
          updateDraft({
            startMs: base.startMs,
            endMs: trimEndFromPosition(base.endMs + deltaMs, base.startMs, geometry.durationMs),
          });
        },
        onPanResponderRelease: () => {
          origin.current = null;
          commit();
        },
        onPanResponderTerminate: () => {
          origin.current = null;
          commit();
        },
      }),
    [],
  );

  const nudge = (handle: 'start' | 'end', deltaMs: number) => {
    const geometry = layoutRef.current;
    if (geometry.durationMs <= 0) {
      return;
    }
    const current = draftRef.current;
    const next =
      handle === 'start'
        ? {
            startMs: trimStartFromPosition(
              current.startMs + deltaMs,
              current.endMs,
              geometry.durationMs,
            ),
            endMs: current.endMs,
          }
        : {
            startMs: current.startMs,
            endMs: trimEndFromPosition(
              current.endMs + deltaMs,
              current.startMs,
              geometry.durationMs,
            ),
          };
    updateDraft(next);
    callbacks.current.onCommit(next.startMs, next.endMs);
  };

  const bars = resamplePeaks(peaks, BAR_COUNT);
  const startRatio = msToRatio(draft.startMs, durationMs);
  const endRatio = msToRatio(draft.endMs, durationMs);
  const playheadRatio = msToRatio(positionMs, durationMs);
  const handleLeft = (ratio: number) => HANDLE_PAD + ratio * innerWidth - 18;

  return (
    <View style={styles.wrap}>
      <View style={styles.labels}>
        <Text style={styles.time}>Начало {seconds(draft.startMs)} с</Text>
        <Text style={styles.time}>Конец {seconds(draft.endMs)} с</Text>
      </View>
      <View
        testID="trim-waveform"
        style={styles.outer}
        onLayout={event => setWidth(event.nativeEvent.layout.width)}
      >
        <View
          testID="trim-waveform-surface"
          accessible={false}
          onStartShouldSetResponder={() => true}
          onResponderRelease={event => {
            const geometry = layoutRef.current;
            if (geometry.innerWidth <= 0 || geometry.durationMs <= 0) {
              return;
            }
            callbacks.current.onSeek(
              ratioToMs(event.nativeEvent.locationX / geometry.innerWidth, geometry.durationMs),
            );
          }}
          style={[styles.wave, {marginHorizontal: HANDLE_PAD}]}
        >
          <View style={styles.bars}>
            {bars.map((peak, index) => {
              const ratio = (index + 0.5) / BAR_COUNT;
              const selected = ratio >= startRatio && ratio <= endRatio;
              return (
                <View
                  key={index}
                  style={[
                    styles.bar,
                    selected ? styles.barSelected : styles.barMuted,
                    {height: `${Math.max(3, peak * 100)}%`},
                  ]}
                />
              );
            })}
          </View>
          <View
            pointerEvents="none"
            style={[
              styles.selection,
              {
                left: startRatio * innerWidth,
                width: Math.max(0, (endRatio - startRatio) * innerWidth),
              },
            ]}
          />
          <View
            pointerEvents="none"
            style={[styles.playhead, {left: playheadRatio * innerWidth}]}
          />
        </View>
        {innerWidth > 0 ? (
          <>
            <View
              {...startPan.panHandlers}
              accessibilityRole="adjustable"
              accessibilityLabel="Начало обрезки"
              accessibilityValue={{min: 0, max: durationMs, now: draft.startMs}}
              accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]}
              onAccessibilityAction={event =>
                nudge(
                  'start',
                  event.nativeEvent.actionName === 'increment' ? TRIM_STEP_MS : -TRIM_STEP_MS,
                )
              }
              style={[
                styles.handle,
                {
                  left: handleLeft(startRatio),
                  height: WAVE_HEIGHT,
                },
              ]}
            >
              <View style={styles.handleLine} />
              <View style={styles.handleKnob} />
            </View>
            <View
              {...endPan.panHandlers}
              accessibilityRole="adjustable"
              accessibilityLabel="Конец обрезки"
              accessibilityValue={{min: 0, max: durationMs, now: draft.endMs}}
              accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]}
              onAccessibilityAction={event =>
                nudge(
                  'end',
                  event.nativeEvent.actionName === 'increment' ? TRIM_STEP_MS : -TRIM_STEP_MS,
                )
              }
              style={[
                styles.handle,
                {
                  left: handleLeft(endRatio),
                  height: WAVE_HEIGHT,
                },
              ]}
            >
              <View style={styles.handleLine} />
              <View style={styles.handleKnob} />
            </View>
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {gap: 6},
  labels: {flexDirection: 'row', justifyContent: 'space-between'},
  time: {color: colors.textSecondary, fontSize: typography.tiny},
  outer: {height: WAVE_HEIGHT, position: 'relative'},
  wave: {
    flex: 1,
    height: WAVE_HEIGHT,
    borderRadius: 12,
    backgroundColor: colors.surfaceRaised,
    overflow: 'hidden',
    position: 'relative',
  },
  bars: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 2,
  },
  bar: {flex: 1, marginHorizontal: 0.4, borderRadius: 1},
  barSelected: {backgroundColor: colors.accent, opacity: 0.95},
  barMuted: {backgroundColor: colors.textSecondary, opacity: 0.42},
  selection: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(143,227,188,0.08)',
  },
  playhead: {
    position: 'absolute',
    top: -4,
    bottom: -4,
    width: 2,
    backgroundColor: colors.textPrimary,
    opacity: 0.9,
  },
  handle: {
    position: 'absolute',
    top: 0,
    width: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  handleLine: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    width: 2,
    backgroundColor: colors.accent,
  },
  handleKnob: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.accent,
    borderWidth: 2,
    borderColor: colors.background,
  },
});
