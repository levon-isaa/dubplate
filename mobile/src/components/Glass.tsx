import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { C } from '../theme';

// Apple's Liquid Glass (iOS 26 and later) behind a control or a box of text: it bends and blurs what is under it,
// with a bright rim, so the halftone on Scan stays visible through it. Put it first inside the box. `radius` is
// the box's corner radius. Before iOS 26 it falls back to frosted glass with a thin edge.
const LIQUID = isLiquidGlassAvailable();

export function Glass({ radius, clear = true }: { radius: number; clear?: boolean }) {
  if (LIQUID) {
    return (
      <GlassView
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
        glassEffectStyle={clear ? 'clear' : 'regular'}
        tintColor="rgba(10,10,11,0.4)"
        colorScheme="dark"
      />
    );
  }
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, st.old, { borderRadius: radius }]}>
      <BlurView intensity={24} tint="dark" style={StyleSheet.absoluteFill} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10,10,11,0.3)' }]} />
    </View>
  );
}

const st = StyleSheet.create({
  old: { overflow: 'hidden', borderWidth: 1, borderColor: C.line },
  edge: { position: 'absolute', top: 0, left: 0, right: 0 },
});

// The top edge of a screen with no bar on top (Scan, welcome): like iOS's scroll edge, what is under the
// status bar dims softly, so the clock and battery stay readable.
export function TopEdge({ height }: { height: number }) {
  return (
    <Svg pointerEvents="none" width="100%" height={height} style={st.edge}>
      <Defs>
        <LinearGradient id="edge" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={C.bg} stopOpacity={0.92} />
          <Stop offset="0.55" stopColor={C.bg} stopOpacity={0.6} />
          <Stop offset="1" stopColor={C.bg} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height={height} fill="url(#edge)" />
    </Svg>
  );
}
