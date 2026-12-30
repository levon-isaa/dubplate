import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Image, Pressable, PressableProps, ScrollView, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import Svg, { G, Path } from 'react-native-svg';
import { DotArt } from './Dots';
import { Track, shapeOf, statusColor, statusName } from '../data';
import { C, F, NEUTRAL, P, T, alpha, tone } from '../theme';

// The current screen's accent (the color that glows behind it) and its second title line color.
// The Shell sets it for every screen. bg is the solid background, for shapes that cut out of it.
export const Pal = createContext({ accent: NEUTRAL, tone: tone(NEUTRAL), bg: C.bg });
export const usePal = () => useContext(Pal);

// Dark fills from the old light design become glass here. Accent fills stay.
const isDark = (c?: string) => !c || c === P.ink || c === C.bg;
const isPlain = (c?: string) => isDark(c) || c === P.white;

// A little pop when something changes state (Follow becomes Following, you join a list).
// Returns a scale to use in a transform. Not on the first render, and not with Reduce Motion on.
export function usePop(key: unknown) {
  const v = useRef(new Animated.Value(1)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) return;
      v.setValue(0.88);
      Animated.spring(v, { toValue: 1, useNativeDriver: true, speed: 16, bounciness: 14 }).start();
    }).catch(() => {});
  }, [key, v]);
  return v;
}

// Anything tappable: it sinks and dims a little while pressed, with an optional light tap on the phone.
// pop: an extra scale from usePop. glass: it sits on Liquid Glass, so it only sinks (glass under a dimmed
// parent stops drawing).
const APressable = Animated.createAnimatedComponent(Pressable);
export function Press({ style, onPress, haptic, sink = 0.97, pop, glass, children, ...rest }: Omit<PressableProps, 'style' | 'children'> & {
  style?: StyleProp<ViewStyle>; haptic?: boolean; sink?: number; pop?: Animated.Value; glass?: boolean; children?: React.ReactNode;
}) {
  const s = useRef(new Animated.Value(1)).current;
  const to = (v: number) => Animated.spring(s, { toValue: v, useNativeDriver: true, speed: 50, bounciness: v === 1 ? 6 : 0 }).start();
  const base = StyleSheet.flatten(style)?.opacity ?? 1;
  const dim = sink < 1 && !glass ? s.interpolate({ inputRange: [sink, 1], outputRange: [0.72 * Number(base), Number(base)], extrapolate: 'clamp' }) : base;
  return (
    <APressable
      {...rest}
      onPressIn={(e) => { to(sink); rest.onPressIn?.(e); }}
      onPressOut={(e) => { to(1); rest.onPressOut?.(e); }}
      onPress={(e) => { if (haptic) Haptics.selectionAsync().catch(() => {}); onPress?.(e); }}
      style={[style, { opacity: dim, transform: [{ scale: pop ? Animated.multiply(s, pop) : s }] }]}
    >
      {children}
    </APressable>
  );
}

// A two-tone title: the first line in white, the second in the screen's accent color.
export function Title({ a, b, size = 34, color = C.text, toneColor, style }: {
  a: string; b?: string; size?: number; color?: string; toneColor?: string; style?: StyleProp<ViewStyle>;
}) {
  const pal = usePal();
  const ts = { fontSize: size, lineHeight: Math.round(size * 1.04), letterSpacing: -size * 0.042 };
  return (
    <View style={style} accessible accessibilityRole="header" accessibilityLabel={b ? `${a}, ${b}` : a}>
      <Text style={[T.title, ts, { color: isDark(color) ? C.text : color }]}>{a}</Text>
      {!!b && <Text style={[T.title, ts, { color: toneColor ?? pal.tone }]}>{b}</Text>}
    </View>
  );
}

// The title of an overview screen (a tab): a large title and a short line under it, like iOS large titles.
// Detail pages use Title instead, where the colored second line means something (the artist, the venue).
export function ScreenTitle({ title, sub, action, style }: { title: string; sub?: string; action?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[st.stBox, style]}>
      <View style={st.stRow}>
        <Text style={[st.stT, { flex: 1 }]} accessibilityRole="header">{title}</Text>
        {action}
      </View>
      {sub ? <Text style={st.stS}>{sub}</Text> : null}
    </View>
  );
}

// A person or label: their initial on a circle tinted with their color.
export function Avatar({ name, color, size = 44, image }: { name: string; color: string; size?: number; image?: string }) {
  const plain = isPlain(color);
  const [broken, setBroken] = useState(false);
  return (
    <View
      style={[st.avatar, { width: size, height: size, borderRadius: size / 2 }, plain
        ? { backgroundColor: C.glassHi, borderColor: C.lineHi }
        : { backgroundColor: alpha(color, 0.2), borderColor: alpha(color, 0.45) }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Text style={{ fontFamily: F.xb, fontSize: size * 0.42, color: plain ? C.text : color }}>{name.slice(0, 1).toUpperCase()}</Text>
      {image && !broken ? (
        <Image source={{ uri: image }} onError={() => setBroken(true)} style={{ position: 'absolute', top: 0, left: 0, width: size, height: size, borderRadius: size / 2 }} />
      ) : null}
    </View>
  );
}

// A small rounded button for actions inside rows and cards (Follow, Check in). light: the main one; glass: done or quiet.
export function Pill({ label, onPress, kind = 'light', icon, hint, a11y }: {
  label: string; onPress: () => void; kind?: 'light' | 'glass' | 'lime'; icon?: React.ReactNode; hint?: string; a11y?: string;
}) {
  const k = { light: { bg: C.text, fg: P.ink }, lime: { bg: P.lime, fg: P.ink }, glass: { bg: C.glassHi, fg: C.text } }[kind];
  const pop = usePop(label);
  return (
    <Press
      onPress={onPress}
      pop={pop}
      haptic
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      accessibilityHint={hint}
      style={[st.pill, { backgroundColor: k.bg }]}
    >
      {icon}
      <Text style={[st.pillT, { color: k.fg }]}>{label}</Text>
    </Press>
  );
}

// A quiet text action, for secondary links like "Testing? Play it out loud".
export function TextBtn({ label, onPress, color = C.sub, hint }: { label: string; onPress: () => void; color?: string; hint?: string }) {
  return (
    <Press onPress={onPress} sink={0.98} accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} style={st.textBtn}>
      <Text style={[st.textBtnT, { color }]}>{label}</Text>
    </Press>
  );
}

export type Dir = 'ne' | 'se' | 'sw' | 'nw' | 'e' | 's' | 'w' | 'n';
const TURN: Record<Dir, number> = { ne: 0, se: 90, sw: 180, nw: 270, e: 0, s: 90, w: 180, n: 270 };

// Arrows with round ends. Decorative unless the caller labels the thing around them.
export function Arrow({ dir, size = 24, color = C.text }: { dir: Dir; size?: number; color?: string }) {
  const diag = dir.length === 2;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <G transform={`rotate(${TURN[dir]} 50 50)`}>
        <Path
          d={diag ? 'M26 74 L72 28 M38 27 H73 V62' : 'M16 50 H80 M54 22 L82 50 L54 78'}
          stroke={color}
          strokeWidth={11}
          fill="none"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </G>
    </Svg>
  );
}

export function Check({ size = 20, color = C.text }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Path d="M20 52 L41 72 L82 30" stroke={color} strokeWidth={12} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function Plus({ size = 18, color = C.text }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Path d="M50 18 V82 M18 50 H82" stroke={color} strokeWidth={12} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

// The location arrow: the city shown is the one you're in.
export function WhereArrow({ size = 12, color = P.lime }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no">
      <Path d="M21 3 L3 10.6 L10.9 13.1 L13.4 21 Z" fill={color} />
    </Svg>
  );
}

// A chevron, for things that open a menu or a sheet.
export function Chevron({ dir = 's', size = 14, color = C.sub }: { dir?: 's' | 'e'; size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d={dir === 's' ? 'M6 9l6 6 6-6' : 'M9 6l6 6-6 6'} fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

// Following: a heart that fills in.
export function Heart({ size = 22, color = C.text, filled }: { size?: number; color?: string; filled?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z" fill={filled ? color : 'none'} stroke={color} strokeWidth={2} strokeLinejoin="round" />
    </Svg>
  );
}

// Share: a box with an arrow up out of it, like the system share button.
export function ShareIcon({ size = 22, color = C.text }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="M12 3.5v11M8 7.2l4-3.7 4 3.7M7.5 10.5H6a1.5 1.5 0 0 0-1.5 1.5v7A1.5 1.5 0 0 0 6 20.5h12a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5h-1.5" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

// A round glass button with an icon, next to a screen's main button.
export function IconBtn({ icon, onPress, a11y, on, size = 54 }: { icon: React.ReactNode; onPress: () => void; a11y: string; on?: boolean; size?: number }) {
  const pop = usePop(on);
  return (
    <Press
      onPress={onPress}
      pop={pop}
      haptic
      sink={0.92}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityState={on === undefined ? undefined : { selected: on }}
      style={[st.iconBtn, { width: size, height: size, borderRadius: size / 2 }, on && st.iconBtnOn]}
    >
      {icon}
    </Press>
  );
}

// Filters as plain words: the picked one is white, the rest are dim. A count is optional.
export function Chips<K extends string>({ items, value, onChange }: { items: [K, string, number?][]; value: K; onChange: (k: K) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.words} contentContainerStyle={st.wordsIn} accessibilityRole="tablist">
      {items.map(([k, label, n]) => {
        const on = k === value;
        return (
          <Press
            key={k}
            onPress={() => { if (!on) { Haptics.selectionAsync().catch(() => {}); onChange(k); } }}
            sink={0.94}
            hitSlop={{ left: 6, right: 6 }}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={n === undefined ? label : `${label}, ${n}`}
            style={st.word}
          >
            <Text style={[st.wordT, on && { color: C.text }]}>{label}</Text>
            {n ? <Text style={[st.wordN, on && { color: C.sub }]}>{n}</Text> : null}
          </Press>
        );
      })}
    </ScrollView>
  );
}

// A round bullet with a short label or an arrow. Dark bullets become glass. Hidden from screen readers unless labelled.
export function Bullet({ label, arrow, icon, color, size = 48, ink = P.ink, a11y }: {
  label?: string; arrow?: Dir; icon?: React.ReactNode; color: string; size?: number; ink?: string; a11y?: string;
}) {
  const len = label?.length ?? 1;
  const fs = size * (len > 2 ? 0.3 : len === 2 ? 0.4 : 0.5);
  const dark = isDark(color);
  const fg = dark && ink === P.ink ? C.text : ink;
  return (
    <View
      style={[st.bullet, { width: size, height: size, borderRadius: size / 2, backgroundColor: dark ? C.glassHi : color }]}
      accessible={!!a11y}
      accessibilityLabel={a11y}
      accessibilityElementsHidden={!a11y}
      importantForAccessibility={a11y ? 'yes' : 'no-hide-descendants'}
    >
      {icon ?? (arrow
        ? <Arrow dir={arrow} size={size * 0.5} color={fg} />
        : <Text style={{ fontFamily: F.xb, fontSize: fs, color: fg, letterSpacing: -fs * 0.03 }}>{label}</Text>)}
    </View>
  );
}

// ink: the main action, lime with dark type (one per screen). lime: the same. tile: glass. white: a done or chosen state.
type BtnKind = 'ink' | 'tile' | 'white' | 'lime';
const BTN: Record<BtnKind, { bg: string; fg: string }> = {
  ink: { bg: P.lime, fg: P.ink },
  lime: { bg: P.lime, fg: P.ink },
  tile: { bg: C.glassHi, fg: C.text },
  white: { bg: C.glassHi, fg: C.text },
};

export function Btn({ label, onPress, kind = 'ink', hint, icon, style, disabled }: {
  label: string; onPress: () => void; kind?: BtnKind; hint?: string; icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>; disabled?: boolean;
}) {
  const b = BTN[kind];
  const pop = usePop(label);
  return (
    <Press
      onPress={onPress}
      pop={pop}
      disabled={disabled}
      haptic
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled }}
      style={[st.btn, { backgroundColor: b.bg }, disabled && { opacity: 0.5 }, style]}
    >
      {icon}
      <Text style={[st.btnT, { color: b.fg }]}>{label}</Text>
    </Press>
  );
}

// The fill and edge for a card of a given color: glass, or glass tinted with an accent.
export function cardTone(color?: string) {
  return isPlain(color)
    ? { backgroundColor: C.glass, borderColor: 'transparent' }
    : { backgroundColor: alpha(color!, 0.15), borderColor: 'transparent' };
}

export function Card({ children, color, style }: { children: React.ReactNode; color?: string; style?: StyleProp<ViewStyle> }) {
  return <View style={[st.card, cardTone(color), style]}>{children}</View>;
}

// A small pill. Accent pills are solid with dark type; plain ones are glass.
export function Tag({ label, color, ink }: { label: string; color?: string; ink?: string }) {
  const glass = !color || isDark(color) || color === C.glass;
  const fg = glass ? (ink && ink !== P.ink && ink !== P.white ? ink : C.text) : (ink ?? P.ink);
  return (
    <View style={[st.tag, glass ? st.tagGlass : { backgroundColor: color }]}>
      <Text style={[st.tagT, { color: fg }]}>{label}</Text>
    </View>
  );
}

// Big numbers in a line, with what they count under them. A given color tints the number.
export function Stats({ items }: { items: [string | number, string, string?][] }) {
  return (
    <View style={st.stats}>
      {items.map(([v, l, c]) => (
        <View key={l} style={st.stat} accessible accessibilityLabel={`${l}: ${v}`}>
          <Text style={[st.statV, !isPlain(c) && { color: c }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>{v}</Text>
          <Text style={st.statL} numberOfLines={1}>{l}</Text>
        </View>
      ))}
    </View>
  );
}

// The picture of a track: its cover when it is out, or its own shape in halftone dots. Decorative.
// shape: the track's number (shapeOf), SECRET or UNKNOWN from Dots.tsx.
export function Art({ shape, bg, size = 56, radius, image }: { shape: number; bg: string; size?: number; radius?: number; image?: string }) {
  const r = radius ?? Math.min(24, size * 0.2);
  const [broken, setBroken] = useState(false);
  if (image && !broken) {
    return (
      <Image
        source={{ uri: image }}
        onError={() => setBroken(true)}
        style={{ width: size, height: size, borderRadius: r, backgroundColor: C.art }}
        accessibilityIgnoresInvertColors
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
    );
  }
  return <DotArt seed={shape} color={bg} size={size} radius={r} />;
}

// A line of an index: a quiet key on the left, the value in bold, and something to do on the right.
export function Fact({ k, v, onPress, right, a11y }: { k: string; v: string; onPress?: () => void; right?: React.ReactNode; a11y?: string }) {
  const inner = <><Text style={st.factK}>{k}</Text><Text style={st.factV} numberOfLines={2}>{v}</Text></>;
  return (
    <View style={st.fact}>
      {onPress
        ? <Press onPress={onPress} sink={0.985} accessibilityRole="button" accessibilityLabel={a11y ?? `${k}: ${v}. Open.`} style={st.factIn}>{inner}</Press>
        : <View style={st.factIn} accessible accessibilityLabel={a11y ?? `${k}: ${v}`}>{inner}</View>}
      {right ?? (onPress ? <Chevron dir="e" size={16} /> : null)}
    </View>
  );
}

export function Row({ title, sub, right, onPress, a11y, art }: {
  title: string; sub?: string; right?: React.ReactNode; onPress?: () => void; a11y: string; art?: React.ReactNode;
}) {
  const inner = (
    <>
      {art}
      <View style={st.rowMid}>
        <Text style={st.rowT} numberOfLines={1}>{title}</Text>
        {sub ? <Text style={T.small} numberOfLines={1}>{sub}</Text> : null}
      </View>
      <View style={st.rowR}>{right}</View>
    </>
  );
  if (!onPress) return <View style={[st.row, !art && st.rowLine]} accessible accessibilityLabel={a11y}>{inner}</View>;
  return (
    <Press onPress={onPress} sink={0.985} accessibilityRole="button" accessibilityLabel={a11y} style={[st.row, !art && st.rowLine]}>
      {inner}
    </Press>
  );
}

export function TrackRow({ t, onPress }: { t: Track; onPress: () => void }) {
  const status = statusName(t);
  return (
    <Row
      title={t.title}
      sub={`${t.artist} - ${status}`}
      onPress={onPress}
      a11y={`${t.title}, ${t.artist}, ${status}, ${t.scans} scans`}
      art={<Art shape={shapeOf(t.id)} bg={statusColor(t)} />}
      right={<><Text style={st.rowN}>{t.scans}</Text><Text style={T.small}>scans</Text></>}
    />
  );
}

// The back button lives in the glass header now (see Shell). Screens still place this, so it stays as a no-op.
export function Back(_: { onPress: () => void }) {
  return null;
}

// A row of color dots with names, for "the color is what fans see".
export function Legend({ items }: { items: [string, string][] }) {
  return (
    <View style={st.legend}>
      {items.map(([c, l]) => (
        <View key={l} style={st.legendI}>
          <View style={[st.legendDot, { backgroundColor: c }]} />
          <Text style={T.small}>{l}</Text>
        </View>
      ))}
    </View>
  );
}

export function Toggle({ on, onPress, label }: { on: boolean; onPress: () => void; label: string }) {
  return (
    <Pressable
      onPress={() => { Haptics.selectionAsync().catch(() => {}); onPress(); }}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: on }}
      style={st.toggle}
    >
      <Text style={[T.body, { flex: 1 }]}>{label}</Text>
      <View style={[st.tg, on && st.tgOn]}><View style={[st.knob, on && st.knobOn]} /></View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  stBox: { marginTop: 2 },
  stRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stT: { fontFamily: F.xb, fontSize: 44, lineHeight: 46, letterSpacing: -1.9, color: C.text },
  stS: { fontFamily: F.r, fontSize: 16, lineHeight: 22, color: C.sub, marginTop: 6 },
  avatar: { alignItems: 'center', justifyContent: 'center', borderWidth: 0, overflow: 'hidden' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 14, borderRadius: 17 },
  pillT: { fontFamily: F.b, fontSize: 14 },
  textBtn: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, marginTop: 6 },
  textBtnT: { fontFamily: F.sb, fontSize: 14 },
  bullet: { alignItems: 'center', justifyContent: 'center' },
  btn: {
    minHeight: 54, borderRadius: 27, marginTop: 10, paddingHorizontal: 20,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
  },
  btnT: { fontFamily: F.b, fontSize: 16, textAlign: 'center' },
  card: { borderRadius: 28, padding: 20, marginTop: 14 },
  tag: { alignSelf: 'flex-start', paddingVertical: 5, paddingHorizontal: 11, borderRadius: 999 },
  tagGlass: { backgroundColor: C.glassHi },
  tagT: { fontFamily: F.b, fontSize: 12 },
  stats: { flexDirection: 'row', gap: 30, marginTop: 18 },
  stat: { flexShrink: 1 },
  statV: { fontFamily: F.xb, fontSize: 34, lineHeight: 37, letterSpacing: -1.4, color: C.text },
  statL: { fontFamily: F.sb, fontSize: 13, color: C.sub, marginTop: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8, minHeight: 56 },
  rowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.lineHi },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.lineHi },
  factIn: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 56 },
  factK: { width: 66, fontFamily: F.sb, fontSize: 14, color: C.sub },
  factV: { flex: 1, fontFamily: F.b, fontSize: 17, lineHeight: 22, letterSpacing: -0.2, color: C.text },
  rowMid: { flex: 1 },
  rowT: { fontFamily: F.b, fontSize: 17, lineHeight: 22, letterSpacing: -0.2, color: C.text },
  rowR: { alignItems: 'flex-end' },
  rowN: { fontFamily: F.xb, fontSize: 20, letterSpacing: -0.5, color: C.text },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 4, marginBottom: 6 },
  legendI: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 12, height: 12, borderRadius: 6 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 6 },
  tg: { width: 52, height: 32, borderRadius: 16, backgroundColor: C.glassHi, padding: 3 },
  tgOn: { backgroundColor: P.lime },
  knob: { width: 26, height: 26, borderRadius: 13, backgroundColor: C.text },
  knobOn: { transform: [{ translateX: 20 }], backgroundColor: P.ink },
  iconBtn: { alignItems: 'center', justifyContent: 'center', backgroundColor: C.glassHi },
  iconBtnOn: { backgroundColor: C.lineHi },
  words: { marginHorizontal: -20, flexGrow: 0 },
  wordsIn: { paddingHorizontal: 20, gap: 22 },
  word: { flexDirection: 'row', alignItems: 'flex-start', gap: 3, minHeight: 44, paddingTop: 10 },
  wordT: { fontFamily: F.b, fontSize: 17, lineHeight: 22, letterSpacing: -0.2, color: C.dim },
  wordN: { fontFamily: F.b, fontSize: 11, lineHeight: 14, color: C.dim },
});
