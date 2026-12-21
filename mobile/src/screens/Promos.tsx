import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Arrow, Art, Avatar, Btn, Card, Check, Pill, Plus, Press, Row, ScreenTitle, Stats, Tag, Title } from '../components/ui';
import { LABEL, Promo, dateName, plural, shapeOf, statusColor } from '../data';
import { promoDjs, promoSupport } from '../derive';
import { colorOf, faceOf, useLive } from '../live';
import { useStore } from '../store';
import { C, F, P, T, TILE, alpha } from '../theme';
import { labStyles } from './Label';

// Labels send unreleased tracks to DJs they choose, privately. Support is measured by real fan scans:
// when a checked-in fan scans the track and has marked who is playing, that DJ gets the credit.
// The DJs to pick from are real: the label's roster and DJs on upcoming lineups, from Resident Advisor.

export function LabPromos() {
  const { s, byId, push } = useStore();
  return (
    <View>
      {s.promos.length === 0 && <Text style={T.empty}>No promos sent yet. Send an unreleased ID to DJs privately, and fan scans at their sets show who plays it.</Text>}
      {s.promos.map((p) => {
        const t = byId(p.track);
        if (!t) return null;
        const sup = promoSupport(p, s.heard, s.evs);
        const playing = sup.filter((x) => x.scans > 0).length;
        const scans = sup.reduce((a, x) => a + x.scans, 0);
        return (
          <Press
            key={p.id}
            sink={0.98}
            onPress={() => push({ k: 'promo', id: p.id })}
            accessibilityRole="button"
            accessibilityLabel={`${t.title}, sent ${p.sent} to ${plural(p.djs.length, 'DJ')}. ${playing} playing it, ${plural(scans, 'fan scan')}. Open.`}
            style={st.card}
          >
            <View style={st.top}>
              <Art shape={shapeOf(t.id)} bg={statusColor(t)} size={52} />
              <View style={{ flex: 1 }}>
                <Text style={st.t} numberOfLines={1}>{t.title}</Text>
                <Text style={T.small}>{`Sent ${p.sent} to ${plural(p.djs.length, 'DJ')}`}</Text>
              </View>
              <Arrow dir="e" size={18} color={C.sub} />
            </View>
            <View style={st.meter} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {sup.map((x) => <View key={x.dj} style={[st.seg, x.scans > 0 && st.segOn]} />)}
            </View>
            <Text style={st.meta}>{`${playing} of ${p.djs.length} playing it - ${plural(scans, 'fan scan')} at their sets`}</Text>
          </Press>
        );
      })}
    </View>
  );
}

export function PromoPage({ p }: { p: Promo }) {
  const { s, byId, push, toast } = useStore();
  const L = useLive();
  const t = byId(p.track);
  if (!t) return null;
  const sup = promoSupport(p, s.heard, s.evs).sort((a, b) => b.scans - a.scans);
  const playing = sup.filter((x) => x.scans > 0);
  const quiet = sup.filter((x) => x.scans === 0);
  return (
    <View>
      <Title a={t.title} b="promo" />
      <Text style={[T.sub, labStyles.lead]}>{`Sent ${p.sent} to ${plural(p.djs.length, 'DJ')}.${p.note ? ` Note: "${p.note}"` : ''}`}</Text>
      <Stats items={[[p.djs.length, 'DJs', P.white], [playing.length, 'Playing it', P.coral], [sup.reduce((a, x) => a + x.scans, 0), 'Fan scans', P.yellow]]} />
      <Text style={T.lbl} accessibilityRole="header">Support by DJ</Text>
      {sup.map((x) => {
        const last = x.plays.slice().sort((a, b) => b.event.date.localeCompare(a.event.date))[0];
        const sub = last ? [last.event.name, last.event.city, last.event.date ? dateName(last.event.date) : ''].filter(Boolean).join(', ') : 'Not heard in a set yet';
        return (
          <Row
            key={x.dj}
            title={x.dj}
            sub={sub}
            a11y={`${x.dj}: ${x.scans ? `${plural(x.plays.length, 'set')}, ${plural(x.scans, 'fan scan')}. Last: ${sub}` : 'not heard yet'}`}
            art={<Avatar name={x.dj} color={x.scans ? P.lime : colorOf('', x.dj)} image={faceOf(L, x.dj)} />}
            right={x.scans ? <><Text style={st.n}>{x.scans}</Text><Text style={T.small}>scans</Text></> : <Tag label="Quiet" />}
          />
        );
      })}
      {quiet.length > 0 && (
        <Btn kind="tile" label={`Remind ${plural(quiet.length, 'DJ')} who ${quiet.length === 1 ? "hasn't" : "haven't"} played it`} onPress={() => toast(`Reminder sent to ${plural(quiet.length, 'DJ')}. Demo: nothing was sent.`)} />
      )}
      <Btn kind="tile" label="Open the track" onPress={() => push({ k: 'labTrack', id: t.id })} />
    </View>
  );
}

export function PromoNew({ track }: { track?: number }) {
  const { s, sendPromo } = useStore();
  const L = useLive();
  const djList = promoDjs(L);
  const tracks = s.tracks.filter((t) => t.label === LABEL && !t.out);
  const [pick, setPick] = useState<number | null>(track ?? tracks[0]?.id ?? null);
  const [djs, setDjs] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const toggle = (d: string) => setDjs((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d]));
  const ready = pick !== null && djs.length > 0;
  return (
    <View>
      <ScreenTitle title="Send a promo" sub="Only the DJs you pick get it. Fans still can't hear it anywhere but in a set." />

      <Text style={T.lbl} accessibilityRole="header">Track</Text>
      <View style={{ gap: 8 }} accessibilityRole="radiogroup">
        {tracks.map((t) => {
          const on = pick === t.id;
          return (
            <Pressable
              key={t.id}
              onPress={() => setPick(t.id)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${t.title} by ${t.artist}`}
              style={[st.opt, on && st.optOn]}
            >
              <Art shape={shapeOf(t.id)} bg={statusColor(t)} size={40} />
              <View style={{ flex: 1 }}>
                <Text style={labStyles.optT} numberOfLines={1}>{t.title}</Text>
                <Text style={T.small}>{t.artist}</Text>
              </View>
              {on && <Check size={20} color={P.lime} />}
            </Pressable>
          );
        })}
      </View>

      <Text style={T.lbl} accessibilityRole="header">DJs</Text>
      <Text style={[T.small, { marginBottom: 10 }]}>Your roster and DJs playing Yerevan and Tbilisi soon, from Resident Advisor.</Text>
      {djList.length === 0 && <Text style={T.sub}>Loading DJs from Resident Advisor.</Text>}
      <View style={st.chips}>
        {djList.map(({ name: d, sub }) => {
          const on = djs.includes(d);
          return (
            <Pressable
              key={d}
              onPress={() => toggle(d)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${d}, ${sub}`}
              style={[st.chip, on && st.chipOn]}
            >
              {on && <Check size={14} color={P.ink} />}
              <Text style={[st.chipT, on && { color: P.ink }]}>{d}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={T.lbl}>Note to the DJs (optional)</Text>
      <TextInput
        style={labStyles.input}
        value={note}
        onChangeText={setNote}
        placeholder="Final master, please no rips"
        placeholderTextColor={C.faint}
        accessibilityLabel="Note to the DJs"
        selectionColor={P.lime}
        keyboardAppearance="dark"
        returnKeyType="done"
      />
      <Card color={P.white}>
        <Text style={T.small}>Demo: nothing leaves this phone. With accounts, each DJ would get a private, watermarked link.</Text>
      </Card>
      <Btn
        label={ready ? `Send to ${plural(djs.length, 'DJ')}` : 'Pick a track and DJs'}
        disabled={!ready}
        onPress={() => { if (pick !== null) sendPromo({ track: pick, djs, note: note.trim() }); }}
      />
    </View>
  );
}

const st = StyleSheet.create({
  card: { borderRadius: 24, padding: 16, marginTop: 12, backgroundColor: TILE, borderWidth: 1, borderColor: C.line },
  top: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  t: { fontFamily: F.b, fontSize: 17, color: C.text },
  meter: { flexDirection: 'row', gap: 4, marginTop: 14 },
  seg: { flex: 1, height: 8, borderRadius: 4, backgroundColor: C.glassHi },
  segOn: { backgroundColor: P.lime, shadowColor: P.lime, shadowOpacity: 0.7, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } },
  meta: { fontFamily: F.sb, fontSize: 13, color: C.sub, marginTop: 8 },
  n: { fontFamily: F.xb, fontSize: 20, letterSpacing: -0.5, color: C.text },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, padding: 10, backgroundColor: TILE, borderWidth: 1.5, borderColor: C.line },
  optOn: { borderColor: alpha(P.lime, 0.7), backgroundColor: alpha(P.lime, 0.08) },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, borderRadius: 999, backgroundColor: TILE, borderWidth: 1, borderColor: C.line },
  chipOn: { backgroundColor: P.lime, borderColor: P.lime },
  chipT: { fontFamily: F.b, fontSize: 14, color: C.text },
});
