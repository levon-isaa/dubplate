import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Avatar, Btn, Check, Chevron, Pill, Plus, Press, Row, Tag, TextBtn } from '../components/ui';
import { Sheet, SheetItem, sheetStyles } from '../components/Sheet';
import { useReduceMotion } from '../components/motion';
import { Track, dateName, dayOfMonth, dayOffset, joinable, plural, seen, weekday } from '../data';
import { eventItems, type EventItem } from '../derive';
import { Ev, Ref, colorOf, evColor, faceOf, loadEvent, raUrl, useLive } from '../live';
import { useFrame } from '../frame';
import { EvLite, useStore } from '../store';
import { C, F, P, T, TILE, alpha } from '../theme';

export const lite = (e: Ev): EvLite => ({ id: e.id, name: e.title, venue: e.venue, city: e.city, date: e.date });
export const lineupOf = (e: Ev): Ref[] => [...e.artists, ...(e.extra ?? []).map((n) => ({ id: '', name: n }))];
export const timeOf = (e: Ev) => (e.start ? (e.end ? `${e.start} - ${e.end}` : `from ${e.start}`) : '');

// ---------- Flyers ----------

// A small calendar tile, for nights without a flyer: weekday over the date, tinted with the night's color.
function DateBlock({ date, color, w, h, radius }: { date: string; color: string; w: number; h: number; radius: number }) {
  return (
    <View style={[st.date, { width: w, height: h, borderRadius: radius, backgroundColor: alpha(color, 0.16), borderColor: alpha(color, 0.4) }]}>
      <Text style={[st.dateW, { color, fontSize: Math.max(10, w * 0.2) }]}>{weekday(date).toUpperCase()}</Text>
      <Text style={[st.dateD, { fontSize: w * 0.42, lineHeight: w * 0.48 }]}>{dayOfMonth(date)}</Text>
    </View>
  );
}

// The night's flyer from Resident Advisor, or its date tile if there is none.
export function Flyer({ e, w = 48, h = 60, radius = 10 }: { e: Ev; w?: number; h?: number; radius?: number }) {
  const [broken, setBroken] = useState(false);
  const color = evColor(e.id);
  if (!e.flyer || broken) return <DateBlock date={e.date} color={color} w={w} h={h} radius={radius} />;
  return (
    <View style={[st.flyer, { width: w, height: h, borderRadius: radius, backgroundColor: alpha(color, 0.16) }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image source={{ uri: e.flyer }} style={st.fill} resizeMode="cover" onError={() => setBroken(true)} />
    </View>
  );
}

// The flyer at the top of a night's page, at its own shape, glowing in the night's color.
function FlyerHero({ e }: { e: Ev }) {
  const { width } = useFrame();
  const w = Math.round(Math.min(width * 0.58, 240));
  const [ratio, setRatio] = useState(1.25);
  useEffect(() => {
    if (!e.flyer) return;
    Image.getSize(e.flyer, (iw, ih) => { if (iw && ih) setRatio(Math.min(1.5, Math.max(0.7, ih / iw))); }, () => {});
  }, [e.flyer]);
  const color = evColor(e.id);
  const fw = e.flyer ? w : Math.round(w * 0.5);
  const fh = e.flyer ? Math.round(w * ratio) : Math.round(w * 0.56);
  return (
    <View style={[st.hero, { shadowColor: color, borderRadius: 20 }]}>
      <Flyer e={e} w={fw} h={fh} radius={20} />
    </View>
  );
}

// ---------- Rows ----------

const kickOf = (e: Ev) => dateName(e.date).toUpperCase();

// A night as a row: flyer, the date, the title, and a line under it.
export function EventRow({ e, sub, badge, right }: { e: Ev; sub: string; badge?: string; right?: React.ReactNode }) {
  const { push } = useStore();
  const tonight = dayOffset(e.date) === 0;
  return (
    <Press
      onPress={() => push({ k: 'event', id: e.id })}
      sink={0.985}
      accessibilityRole="button"
      accessibilityLabel={`${e.title}, ${dateName(e.date)}, ${sub}${badge ? `, ${badge}` : ''}. Open.`}
      style={st.evRow}
    >
      <Flyer e={e} />
      <View style={{ flex: 1 }}>
        <Text style={[st.evK, tonight && { color: P.lime }]}>{kickOf(e)}</Text>
        <Text style={st.evT} numberOfLines={2}>{e.title}</Text>
        <Text style={T.small} numberOfLines={1}>{sub}</Text>
        {badge ? <Text style={st.evB}>{badge}</Text> : null}
      </View>
      {right ?? <Chevron dir="e" size={16} />}
    </Press>
  );
}

// ---------- Tonight ----------

export function LiveDot() {
  const reduce = useReduceMotion();
  const p = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduce) return;
    const loop = Animated.loop(Animated.timing(p, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [reduce, p]);
  return (
    <View style={st.dotBox}>
      {!reduce && <Animated.View style={[st.dot, st.dotRing, { opacity: p.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }), transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [1, 2.6] }) }] }]} />}
      <View style={st.dot} />
    </View>
  );
}

// The night you are checked in to, kept small: who is on now opens the lineup picker.
export function LiveCard({ e }: { e: Ev }) {
  const { s, push } = useStore();
  const [pick, setPick] = useState(false);
  useEffect(() => { loadEvent(e.id); }, [e.id]);
  const dj = s.hereDj?.name;
  return (
    <View style={st.live}>
      <Press onPress={() => push({ k: 'event', id: e.id })} sink={0.985} accessibilityRole="button" accessibilityLabel={`You're at ${e.title}, ${e.venue}. Open the night.`} style={st.liveTop}>
        <Flyer e={e} w={52} h={66} />
        <View style={{ flex: 1 }}>
          <View style={st.liveKRow}><LiveDot /><Text style={st.liveK}>YOU'RE HERE</Text></View>
          <Text style={st.liveT} numberOfLines={2}>{e.title}</Text>
          <Text style={T.small} numberOfLines={1}>{[e.venue, timeOf(e)].filter(Boolean).join(', ')}</Text>
        </View>
        <Chevron dir="e" size={16} />
      </Press>
      <Press onPress={() => setPick(true)} haptic sink={0.98} accessibilityRole="button" accessibilityLabel={dj ? `${dj} is on now. Change` : "Who's playing now? Pick from the lineup"} style={st.onNowBtn}>
        <Text style={st.onNowL}>On now</Text>
        <Text style={[st.onNowV, !dj && { color: C.sub }]} numberOfLines={1}>{dj ?? "Who's playing?"}</Text>
        <Chevron />
      </Press>
      <LineupSheet open={pick} onClose={() => setPick(false)} e={e} />
    </View>
  );
}

// Pick who is playing now. RA has no set times, so the fan says, and their scans count for that set.
export function LineupSheet({ open, onClose, e }: { open: boolean; onClose: () => void; e: Ev | EvLite | undefined }) {
  const { s, setDj, checkIn } = useStore();
  const L = useLive();
  const id = e?.id;
  const ev = id ? L.events[id] : undefined;
  useEffect(() => { if (open && id) loadEvent(id); }, [open, id]);
  const names = ev ? lineupOf(ev) : [];
  const pick = (r: Ref | null) => { setDj(r); onClose(); };
  const name = ev?.title ?? (e && 'name' in e ? e.name : '');
  const tick = <View style={st.tick}><Check size={14} color={P.ink} /></View>;
  return (
    <Sheet open={open} onClose={onClose} title="Who's playing now?" sub="Your scans count for their set.">
      <ScrollView style={st.sheetList} contentContainerStyle={{ paddingVertical: 8 }}>
        {names.map((r) => {
          const on = s.hereDj?.name === r.name;
          return (
            <Pressable
              key={`${r.id}${r.name}`}
              onPress={() => pick(r)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={r.name}
              style={({ pressed }) => [st.pickRow, on && st.pickOn, pressed && { opacity: 0.7 }]}
            >
              <Avatar name={r.name} color={colorOf(r.id, r.name)} size={40} image={faceOf(L, r.name)} />
              <Text style={st.pickT} numberOfLines={1}>{r.name}</Text>
              {on ? tick : null}
            </Pressable>
          );
        })}
        {!names.length && (
          <View style={st.status}>
            {L.busy > 0 && <ActivityIndicator color={C.sub} />}
            <Text style={T.small}>{L.busy > 0 ? 'Loading the lineup' : 'The lineup is not listed yet.'}</Text>
          </View>
        )}
        <SheetItem label="Not sure" sub="Your scans count for the night" onPress={() => pick(null)} right={!s.hereDj ? tick : undefined} />
      </ScrollView>
      <View style={sheetStyles.sep} />
      {e && <SheetItem label={`Leave ${name}`} color={P.coral} onPress={() => { onClose(); checkIn(ev ? lite(ev) : (e as EvLite)); }} />}
    </Sheet>
  );
}

export function CheckIn({ e }: { e: Ev }) {
  const { s, checkIn } = useStore();
  const here = s.here === e.id;
  return here ? (
    <View style={st.inRow}>
      <LiveDot />
      <Text style={st.inT} numberOfLines={1}>You're checked in</Text>
      <Pill kind="glass" label="Leave" a11y="Check out of this night" onPress={() => checkIn(lite(e))} />
    </View>
  ) : (
    <Btn label="I'm here - check in" hint="Your scans tonight count for this night and the DJ playing" onPress={() => checkIn(lite(e))} />
  );
}

// ---------- A night's page ----------

function OnNow({ who }: { who: Ref }) {
  const { s, setDj } = useStore();
  const on = s.hereDj?.name === who.name;
  return on ? (
    <Pressable onPress={() => setDj(null)} accessibilityRole="button" accessibilityLabel={`${who.name} is on now. Tap to clear`} hitSlop={6} style={st.onNow}>
      <Text style={st.onNowT}>ON NOW</Text>
    </Pressable>
  ) : (
    <Pill kind="glass" label="On now?" a11y={`Mark ${who.name} as playing now`} onPress={() => setDj(who)} />
  );
}

export function EventPage({ id }: { id: string }) {
  const { s, byId, push, joinMany, share } = useStore();
  const L = useLive();
  const [more, setMore] = useState(false);
  useEffect(() => { loadEvent(id); }, [id]);
  const e = L.events[id];
  const snap = s.evs[id];

  if (!e) {
    return (
      <View style={st.center}>
        <Text style={st.heroT}>{snap?.name ?? 'Night'}</Text>
        {snap ? <Text style={st.heroS}>{`${snap.venue}, ${snap.city}`}</Text> : null}
        <View style={st.status}>
          {L.busy > 0 && <ActivityIndicator color={C.sub} />}
          <Text style={T.small}>{L.busy > 0 ? 'Loading from Resident Advisor' : L.error || 'This night is not on Resident Advisor any more.'}</Text>
        </View>
      </View>
    );
  }

  const off = dayOffset(e.date);
  const here = s.here === e.id;
  const rows = eventItems(e.id, s.heard).map((it) => ({ it, t: byId(it.id) }));
  const open = [...new Set(rows.map((r) => r.t).filter(joinable).filter((t) => !s.joined.includes(t.id)).map((t) => t.id))];
  const listText = rows.map(({ it, t }) => {
    const v = seen(t);
    const name = v === 'none' || !t ? 'ID - ID' : v === 'secret' ? `Secret ID - ${t.label}` : `${t.title} - ${t.artist}`;
    return `${it.at}  ${name}`;
  }).join('\n');

  return (
    <View>
      <View style={st.center}>
        <FlyerHero e={e} />
        <Text style={[st.heroK, off === 0 && { color: P.lime }]}>{[kickOf(e), timeOf(e)].filter(Boolean).join(', ')}</Text>
        <Text style={st.heroT} accessibilityRole="header" numberOfLines={3}>{e.title}</Text>
        <Text style={st.heroS}>{`${e.venue}, ${e.city}`}</Text>
        {e.going ? <Text style={[T.small, { marginTop: 4 }]}>{`${e.going} going on Resident Advisor`}</Text> : null}
      </View>
      {off === 0 && <View style={{ marginTop: 14 }}><CheckIn e={e} /></View>}

      <Text style={T.lbl} accessibilityRole="header">Lineup</Text>
      {here && <Text style={[T.small, { marginBottom: 4 }]}>Mark who's playing now, and your scans count for their set.</Text>}
      {e.artists.map((a) => (
        <Row
          key={a.id}
          title={a.name}
          a11y={`${a.name}. Open artist.`}
          onPress={() => push({ k: 'artist', id: a.id, name: a.name })}
          art={<Avatar name={a.name} color={colorOf(a.id, a.name)} image={faceOf(L, a.name)} />}
          right={here ? <OnNow who={a} /> : <Chevron dir="e" size={16} />}
        />
      ))}
      {(e.extra ?? []).map((n) => (
        <Row key={n} title={n} a11y={n} art={<Avatar name={n} color={colorOf('', n)} />} right={here ? <OnNow who={{ id: '', name: n }} /> : undefined} />
      ))}
      {!e.full && L.busy > 0 && <ActivityIndicator color={C.sub} style={{ marginTop: 12 }} />}
      {e.full && !e.artists.length && !(e.extra ?? []).length && <Text style={T.sub}>The lineup is not listed yet.</Text>}

      {!!e.about && (
        <>
          <Text style={T.lbl} accessibilityRole="header">About</Text>
          <Text style={T.body} numberOfLines={more ? undefined : 5}>{e.about}</Text>
          {e.about.length > 220 && <TextBtn label={more ? 'Show less' : 'Read more'} onPress={() => setMore(!more)} />}
        </>
      )}
      {!!e.promoters?.length && <Text style={[T.small, { marginTop: 10 }]}>{`Promoted by ${e.promoters.map((p) => p.name).join(', ')}`}</Text>}

      <Text style={T.lbl} accessibilityRole="header">{off > 0 ? 'IDs' : 'IDs scanned here'}</Text>
      {off > 0 ? (
        <Text style={T.sub}>IDs show up here on the night, from fans' scans.</Text>
      ) : (
        <>
          {open.length > 0 && <Btn label={open.length === 1 ? 'Join the unreleased ID' : `Join all ${open.length} unreleased IDs`} onPress={() => joinMany(open)} />}
          {rows.map(({ it, t }, i) => <ItemRow key={`${it.at}-${i}`} it={it} t={t} />)}
          {rows.length === 0 && (
            <Text style={T.sub}>{off === 0 ? 'Nothing scanned here yet. Check in and scan, and the IDs show up here.' : 'No IDs were scanned here with Dubplate.'}</Text>
          )}
          {rows.length > 0 && <Btn kind="tile" label="Share these IDs" onPress={() => share(`${e.title}, ${e.venue}, ${e.city}\n${listText}\nIDs on Dubplate`)} />}
        </>
      )}
      <View style={st.source}>
        <Text style={T.small}>Night details live from Resident Advisor</Text>
        <TextBtn label="Open on Resident Advisor" onPress={() => { Linking.openURL(raUrl(`/events/${e.id}`)).catch(() => {}); }} />
      </View>
    </View>
  );
}

function ItemRow({ it, t }: { it: EventItem; t: Track | null }) {
  const { s, join, push } = useStore();
  const v = seen(t);
  const title = !t || v === 'none' ? 'Unknown ID' : v === 'secret' ? 'Secret ID' : t.title;
  const by = !t || v === 'none' ? 'Not in the vault yet' : v === 'secret' ? t.label : t.artist;
  const meta = `${by}${it.dj ? ` - in ${it.dj}'s set` : ''}${it.scans > 1 ? `, ${plural(it.scans, 'scan')}` : ''}`;

  let right: React.ReactNode;
  if (joinable(t)) {
    const on = s.joined.includes(t.id);
    right = (
      <Pressable
        onPress={() => join(t.id)}
        accessibilityRole="button"
        accessibilityLabel={on ? `On the list for ${title}. Tap to leave.` : `Join the release list for ${title}`}
        hitSlop={6}
        style={[st.plus, on && st.plusOn]}
      >
        {on ? <Check size={18} /> : <Plus color={P.ink} />}
      </Pressable>
    );
  } else {
    right = <Tag label={v === 'out' ? 'Out' : 'Unknown'} color={v === 'out' ? P.yellow : TILE} />;
  }

  const openIt = t && v !== 'none' ? () => push({ k: 'track', id: t.id }) : undefined;
  return (
    <View style={st.row}>
      <Text style={st.at}>{it.at}</Text>
      <Pressable style={{ flex: 1 }} onPress={openIt} disabled={!openIt} accessibilityRole={openIt ? 'button' : undefined} accessibilityLabel={`${it.at}, ${title}, ${meta}`}>
        <Text style={st.rowT} numberOfLines={1}>{title}</Text>
        <Text style={T.small} numberOfLines={1}>{meta}</Text>
      </Pressable>
      {right}
    </View>
  );
}

const st = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
  flyer: { overflow: 'hidden', borderWidth: 1, borderColor: C.line },
  date: { borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  dateW: { fontFamily: F.xb, letterSpacing: 0.8 },
  dateD: { fontFamily: F.xb, letterSpacing: -0.5, color: C.text },
  hero: { shadowOpacity: 0.55, shadowRadius: 40, shadowOffset: { width: 0, height: 10 }, backgroundColor: C.bg },
  center: { alignItems: 'center', paddingTop: 4 },
  heroK: { fontFamily: F.xb, fontSize: 12, letterSpacing: 1, color: C.sub, marginTop: 24, textAlign: 'center' },
  heroT: { fontFamily: F.xb, fontSize: 28, lineHeight: 32, letterSpacing: -0.8, color: C.text, textAlign: 'center', marginTop: 8 },
  heroS: { fontFamily: F.b, fontSize: 16, color: C.sub, textAlign: 'center', marginTop: 4 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 16 },
  evRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.lineHi },
  evK: { fontFamily: F.xb, fontSize: 11, letterSpacing: 0.8, color: C.sub },
  evT: { fontFamily: F.b, fontSize: 16, lineHeight: 21, color: C.text, marginTop: 2 },
  evB: { fontFamily: F.b, fontSize: 13, color: P.coral, marginTop: 3 },
  live: { borderRadius: 24, padding: 12, marginTop: 18, backgroundColor: alpha(P.lime, 0.08), borderWidth: 1, borderColor: alpha(P.lime, 0.3) },
  liveTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  liveKRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  liveK: { fontFamily: F.xb, fontSize: 11, letterSpacing: 0.8, color: P.lime },
  liveT: { fontFamily: F.xb, fontSize: 18, lineHeight: 22, letterSpacing: -0.4, color: C.text, marginTop: 3 },
  onNowBtn: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, marginTop: 12, paddingHorizontal: 14, borderRadius: 16, backgroundColor: C.glassHi },
  onNowL: { fontFamily: F.sb, fontSize: 13, color: C.sub },
  onNowV: { flex: 1, fontFamily: F.b, fontSize: 15, color: C.text },
  dotBox: { width: 10, height: 10, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: P.green },
  dotRing: { position: 'absolute' },
  sheetList: { maxHeight: 440, marginTop: 6 },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 8, borderRadius: 18 },
  pickOn: { backgroundColor: C.glassHi },
  pickT: { flex: 1, fontFamily: F.b, fontSize: 16, color: C.text },
  tick: { width: 24, height: 24, borderRadius: 12, backgroundColor: P.lime, alignItems: 'center', justifyContent: 'center' },
  onNow: { height: 24, paddingHorizontal: 9, borderRadius: 12, backgroundColor: P.lime, justifyContent: 'center' },
  onNowT: { fontFamily: F.xb, fontSize: 10, letterSpacing: 0.6, color: P.ink },
  inRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 18, backgroundColor: C.glass, borderWidth: 1, borderColor: C.line },
  inT: { flex: 1, fontFamily: F.sb, fontSize: 15, color: C.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.lineHi },
  at: { width: 44, fontFamily: F.xb, fontSize: 14, color: C.sub },
  rowT: { fontFamily: F.b, fontSize: 16, lineHeight: 21, color: C.text },
  plus: { width: 40, height: 40, borderRadius: 20, backgroundColor: P.lime, alignItems: 'center', justifyContent: 'center' },
  plusOn: { backgroundColor: C.glassHi, borderWidth: 1, borderColor: C.lineHi },
  source: { alignItems: 'center', gap: 2, marginTop: 26 },
});
