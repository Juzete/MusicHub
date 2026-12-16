import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {colors, typography} from '../../app/theme/tokens';

export type Segment = {key: string; label: string};

/** Две (или больше) таба одной строкой; активный получает акцентную подложку. */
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
            <Text style={[styles.label, selected && styles.activeLabel]}>{item.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 6,
    padding: 4,
    borderRadius: 12,
    backgroundColor: colors.surfaceRaised,
  },
  tab: {flex: 1, alignItems: 'center', borderRadius: 9, paddingVertical: 9},
  active: {backgroundColor: colors.primary},
  label: {color: colors.textSecondary, fontSize: typography.label, fontWeight: '600'},
  activeLabel: {color: colors.textPrimary},
});
