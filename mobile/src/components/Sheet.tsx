import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReduceMotion } from './motion';
import { C, F } from '../theme';

// A frosted sheet that slides up from the bottom. Tap outside it to close. With Reduce Motion on, it fades.
export function Sheet({ open, onClose, title, sub, children }: {
  open: boolean; onClose: () => void; title: string; sub?: string; children: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const [shown, setShown] = useState(open);
  const v = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (open) {
      setShown(true);
      Animated.timing(v, { toValue: 1, duration: reduce ? 160 : 300, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    } else if (shown) {
      Animated.timing(v, { toValue: 0, duration: reduce ? 140 : 220, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => setShown(false));
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Modal visible={shown} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[st.backdrop, { opacity: v }]}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
      </Animated.View>
      <Animated.View
        style={[st.sheet, { paddingBottom: insets.bottom + 14 }, { opacity: reduce ? v : 1, transform: [{ translateY: reduce ? 0 : v.interpolate({ inputRange: [0, 1], outputRange: [600, 0] }) }] }]}
        accessibilityViewIsModal
      >
        <BlurView intensity={70} tint="systemThickMaterialDark" style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(22,22,25,0.72)' }]} />
        <View style={st.grab} />
        <Text style={st.title} accessibilityRole="header">{title}</Text>
        {sub ? <Text style={st.sub}>{sub}</Text> : null}
        {children}
      </Animated.View>
    </Modal>
  );
}

// A plain row in a sheet: a label, an optional line under it, and whatever goes on the right.
export function SheetItem({ label, sub, onPress, color, right, a11y }: {
  label: string; sub?: string; onPress: () => void; color?: string; right?: React.ReactNode; a11y?: string;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y ?? (sub ? `${label}. ${sub}` : label)} style={({ pressed }) => [st.item, pressed && { opacity: 0.6 }]}>
      <View style={{ flex: 1 }}>
        <Text style={[st.itemT, color ? { color } : null]}>{label}</Text>
        {sub ? <Text style={st.itemS}>{sub}</Text> : null}
      </View>
      {right}
    </Pressable>
  );
}

export const sheetStyles = StyleSheet.create({
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: C.lineHi, marginVertical: 8, marginHorizontal: 4 },
});

const st = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '86%', borderTopLeftRadius: 30, borderTopRightRadius: 30, overflow: 'hidden', paddingHorizontal: 18, paddingTop: 10, borderWidth: 1, borderColor: C.lineHi },
  grab: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: C.lineHi, marginBottom: 14 },
  title: { fontFamily: F.xb, fontSize: 22, letterSpacing: -0.5, color: C.text, marginLeft: 4 },
  sub: { fontFamily: F.r, fontSize: 14, lineHeight: 19, color: C.sub, marginLeft: 4, marginTop: 4 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingHorizontal: 4, paddingVertical: 8 },
  itemT: { fontFamily: F.sb, fontSize: 16, color: C.text },
  itemS: { fontFamily: F.r, fontSize: 13, color: C.sub, marginTop: 2 },
});
