import React from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { Arrow, Avatar, Check, Press } from './ui';
import { Glass } from './Glass';
import { Sheet, SheetItem, sheetStyles } from './Sheet';
import { LABEL } from '../data';
import { addLabel, signOut, useMe } from '../auth';
import { CITIES, LABEL_ID, refreshAll, updatedName, useLive } from '../live';
import { Mode, useStore } from '../store';
import { C, F, P } from '../theme';

// A person on glass, for when there is no name.
export function YouAvatar({ size = 44 }: { size?: number }) {
  return (
    <View style={[st.you, { width: size, height: size, borderRadius: size / 2 }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24">
        <Circle cx={12} cy={8.5} r={4} fill="none" stroke={C.text} strokeWidth={2} />
        <Path d="M4.5 20.5c1.2-3.8 4-5.6 7.5-5.6s6.3 1.8 7.5 5.6" fill="none" stroke={C.text} strokeWidth={2} strokeLinecap="round" />
      </Svg>
    </View>
  );
}

// The signed-in person: their initial on glass.
function MeAvatar({ size = 44 }: { size?: number }) {
  const me = useMe();
  return me ? <Avatar name={me.name} color={P.white} size={size} /> : <YouAvatar size={size} />;
}

function LabelAvatar({ size = 44 }: { size?: number }) {
  const L = useLive();
  return <Avatar name={LABEL} color={P.lime} size={size} image={L.labels[LABEL_ID]?.image} />;
}

// In the header: who you are using the app as, as a small avatar. Tap to switch between your fan side and your label.
export function AccountBtn({ onPress }: { onPress: () => void }) {
  const { s } = useStore();
  const me = useMe();
  const lab = s.mode === 'lab';
  return (
    <Press onPress={onPress} haptic sink={0.9} accessibilityRole="button" accessibilityLabel={`Using Dubplate as ${lab ? LABEL : 'a fan'}. Account`} hitSlop={10} glass style={st.btn}>
      <Glass radius={20} />
      {/* A Liquid Glass circle with your initial on it, or the label's picture on the label side. */}
      {lab ? <LabelAvatar size={32} /> : <Text style={st.btnT}>{(me?.name.trim()[0] ?? 'Y').toUpperCase()}</Text>}
    </Press>
  );
}

// A sheet from the bottom: who is signed in, the fan side or the label, plans, the data source,
// starting over and signing out.
export function AccountSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { s, setMode, push, reset, cancelScan } = useStore();
  const L = useLive();
  const me = useMe();
  const pick = (m: Mode) => { onClose(); setMode(m); };
  const updated = Math.max(0, ...CITIES.map((c) => L.byCity[c]?.at ?? 0));
  const confirmReset = () => Alert.alert(
    'Start the demo over?',
    'This deletes your scans, lists, follows, check-ins, promos, uploads and their fingerprints. Your account stays.',
    [{ text: 'Cancel', style: 'cancel' }, { text: 'Start over', style: 'destructive', onPress: () => { onClose(); reset(); } }],
  );
  const confirmOut = () => Alert.alert(
    'Sign out?',
    'Your scans, lists and uploads stay on this phone for when you sign in again.',
    [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: () => { cancelScan(); onClose(); setTimeout(signOut, 250); } }],
  );
  const addProfile = () => Alert.alert(
    `Add ${LABEL}?`,
    `Dubplate is in a pilot with ${LABEL}. This adds its vault, fans waiting and promos to your account.`,
    [{ text: 'Cancel', style: 'cancel' }, { text: 'Add', onPress: () => { addLabel(LABEL); onClose(); setMode('lab'); } }],
  );

  return (
    <Sheet open={open} onClose={onClose} title="Account">
      {me && (
        <View style={st.me} accessible accessibilityLabel={`Signed in as ${me.name}, ${me.email}`}>
          <MeAvatar size={52} />
          <View style={{ flex: 1 }}>
            <Text style={st.meT} numberOfLines={1}>{me.name}</Text>
            <Text style={st.acctS} numberOfLines={1}>{me.email}</Text>
          </View>
        </View>
      )}
      {me?.label ? (
        <>
          <Text style={st.sec}>Use Dubplate as</Text>
          <Account on={s.mode === 'fan'} avatar={<MeAvatar />} name="Fan" sub="Scans, release lists, nights" onPress={() => pick('fan')} />
          <Account on={s.mode === 'lab'} avatar={<LabelAvatar />} name={me.label} sub="Label - vault, fans waiting, promos" onPress={() => pick('lab')} />
        </>
      ) : (
        <SheetItem label="Add an artist or label profile" sub="For labels in the pilot" onPress={addProfile} right={<Arrow dir="e" size={16} color={C.sub} />} />
      )}
      <View style={sheetStyles.sep} />
      {!!me?.label && <SheetItem label="Plans and the founding offer" onPress={() => { onClose(); push({ k: 'plan' }, 'lab'); }} right={<Arrow dir="e" size={16} color={C.sub} />} />}
      <SheetItem
        label={L.busy ? 'Updating from Resident Advisor' : 'Refresh events from Resident Advisor'}
        sub={L.error || updatedName(updated || undefined)}
        onPress={() => refreshAll(true)}
      />
      <SheetItem label="Start the demo over" color={P.coral} onPress={confirmReset} />
      <SheetItem label="Sign out" onPress={confirmOut} />
    </Sheet>
  );
}

function Account({ on, avatar, name, sub, onPress }: { on: boolean; avatar: React.ReactNode; name: string; sub: string; onPress: () => void }) {
  return (
    <Press onPress={onPress} haptic sink={0.98} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${name}, ${sub}${on ? ', current' : ''}`} style={[st.acct, on && st.acctOn]}>
      {avatar}
      <View style={{ flex: 1 }}>
        <Text style={st.acctT} numberOfLines={1}>{name}</Text>
        <Text style={st.acctS} numberOfLines={1}>{sub}</Text>
      </View>
      {on ? <View style={st.tick}><Check size={14} color={P.ink} /></View> : null}
    </Press>
  );
}

const st = StyleSheet.create({
  you: { alignItems: 'center', justifyContent: 'center', backgroundColor: C.glassHi, borderWidth: 1, borderColor: C.lineHi },
  me: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  meT: { fontFamily: F.xb, fontSize: 20, letterSpacing: -0.4, color: C.text },
  sec: { fontFamily: F.b, fontSize: 13, color: C.sub, marginTop: 8, marginBottom: 8, marginLeft: 4 },
  btn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  btnT: { fontFamily: F.xb, fontSize: 16, color: C.text },
  acct: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: 22, borderWidth: 1, borderColor: 'transparent', marginBottom: 6 },
  acctOn: { backgroundColor: C.glassHi, borderColor: C.lineHi },
  acctT: { fontFamily: F.b, fontSize: 17, color: C.text },
  acctS: { fontFamily: F.r, fontSize: 13, color: C.sub, marginTop: 2 },
  tick: { width: 24, height: 24, borderRadius: 12, backgroundColor: P.lime, alignItems: 'center', justifyContent: 'center' },
});
