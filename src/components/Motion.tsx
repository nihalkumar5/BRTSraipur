// Motion was removed to keep the app fast on low-end phones. These stay as plain wrappers so
// screens keep their layout; PulseDot is now a still dot.
import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';

export function Rise({ children, style }: { delay?: number; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return style ? <View style={style}>{children}</View> : <>{children}</>;
}

export function Float({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; distance?: number }) {
  return style ? <View style={style}>{children}</View> : <>{children}</>;
}

export function PulseDot({ color, size = 8 }: { color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, marginRight: 4 }} />;
}
