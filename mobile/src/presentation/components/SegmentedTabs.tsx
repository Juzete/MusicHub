import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {colors, radius, spacing, type} from '../../app/theme/tokens';

export type Segment = {key: string; label: string};

/** Ряд вкладок фиксированной высоты; активная отмечается тоном, а не изменением ширины. */
export function SegmentedTabs({
  items,
  active,
  onChange,
}: {
  items: ReadonlyArray<Segment>;
  active: string;
  onChange: (key: string) => void;
}) {
  return (
    <View style={styles.row}>
      {items.map(item => {
        const selected = item.key === active;
        return (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityLabel={item.label}
            accessibilityState={{selected}}
            onPress={() => onChange(item.key)}
            style={[styles.tab, selected && styles.active]}
          >
            <Text style={[styles.label, selected && styles.activeLabel]} numberOfLines={1}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.xs,
    padding: spacing.xs,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceRaised,
  },
  tab: {flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md - 2},
  active: {backgroundColor: colors.control},
  label: {...type.label, color: colors.textMuted},
  activeLabel: {color: colors.textPrimary, fontWeight: '600'},
});
