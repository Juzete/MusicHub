import React from 'react';
import {StyleSheet, Text} from 'react-native';
import {colors, typography} from '../../app/theme/tokens';

export function StatusText({status}: {status: string}) {
  if (status.length === 0) {
    return null;
  }
  return (
    <Text style={styles.status} numberOfLines={2}>
      {status}
    </Text>
  );
}

const styles = StyleSheet.create({
  status: {color: colors.accent, fontSize: typography.caption, marginTop: 4},
});
