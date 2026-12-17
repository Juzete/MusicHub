import type {ViewStyle} from 'react-native';

/** Абсолютное заполнение родителя: в RN 0.88 `StyleSheet.absoluteFillObject` больше не типизирован. */
export const absoluteFill: ViewStyle = {position: 'absolute', top: 0, right: 0, bottom: 0, left: 0};
