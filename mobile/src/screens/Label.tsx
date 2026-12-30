import React, { useState } from 'react';
import { AccessibilityInfo, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { Bars, WeekBars } from '../components/Charts';
import { RouteMap } from '../components/RouteMap';
import { DotHero } from '../components/Dots';
import { useFrame } from '../frame';
import { Hero } from './Pages';
import { Arrow, Btn, Bullet, Card, Check, Legend, Press, ScreenTitle, Stats, Tag, Title, Toggle, TrackRow, cardTone, usePal } from '../components/ui';
import { LABEL, Track, Vis, cityTotals, fans, plural, shapeOf, statusName, topCity, weekTotals } from '../data';
import { promoSupport } from '../derive';
import { LABEL_ID, LiveState, useLive } from '../live';
import { AudioFormatError } from '../engine/decode';
import { UNKNOWN_RECIPE, demoRecipe } from '../engine/demos';
import type { Step } from '../audio/upload';
import { Source, useStore } from '../store';
import { C, F, P, T, TILE, alpha, tone } from '../theme';

const ON_INK = C.sub; // body text on plain glass cards
const TONE_ON_INK = C.faint; // second title line on plain glass cards
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

// The label's own vault: its uploads and demo IDs, not the released catalog (those show on the label page).
const useMine = () => useStore().s.tracks.filter((t) => t.label === LABEL && !t.release);

// Where the unknown ID was heard: the label's latest night on Resident Advisor. The scan numbers are demo data.
const heardAt = (L: LiveState) => {
  const e = L.events[L.labels[LABEL_ID]?.past[0] ?? ''];
  return e ? `${e.title}, ${e.venue}` : 'Death Bell nights in Yerevan';
};

// ---------- Dashboard ----------

export function LabDash() {
  const { s, push, setLabTab } = useStore();
  const mine = useMine();
  const scans = mine.reduce((a, t) => a + t.scans, 0);
  const waiting = mine.reduce((a, t) => a + t.wait, 0);
  const city = cityTotals(mine);
  const support = s.promos.flatMap((p) => promoSupport(p, s.heard, s.evs));
  const playing = new Set(support.filter((x) => x.scans > 0).map((x) => x.dj)).size;
  const sent = new Set(s.promos.flatMap((p) => p.djs)).size;
  return (
    <View>
      <Text style={[T.small, { marginBottom: 2 }]}>{`${LABEL}, last 30 days`}</Text>
      <Stats items={[[scans, 'Scans', P.white], [waiting, 'Fans waiting', P.coral], [topCity(city), 'Top city', P.yellow]]} />
      {s.unclaimed.n > 0 && <ClaimCard />}
      <Text style={T.lbl} accessibilityRole="header">Scans per week</Text>
      <WeekBars values={weekTotals(mine)} />
      <Text style={T.lbl} accessibilityRole="header">Where your IDs get played</Text>
      <RouteMap data={city} />
      <Press
        onPress={() => setLabTab('promos')}
        sink={0.98}
        accessibilityRole="button"
        accessibilityLabel={sent ? `Promo pool: ${plural(playing, 'DJ')} of ${sent} heard playing your promos. Open promos.` : 'Promo pool: send unreleased tracks to DJs. Open promos.'}
        style={[st.card, cardTone(P.orange)]}
      >
        <View style={st.cardTop}>
          {sent
            ? <Title a={`${playing} of ${plural(sent, 'DJ')}`} b={playing === 1 ? 'plays your promos' : 'play your promos'} size={26} toneColor={tone(P.orange)} style={{ flex: 1 }} />
            : <Title a="Promo pool" b="Send IDs to DJs" size={26} toneColor={tone(P.orange)} style={{ flex: 1 }} />}
          <Arrow dir="e" size={22} color={P.orange} />
        </View>
        <Text style={[st.cardBody, { color: C.sub }]}>Measured by real fan scans at their sets.</Text>
      </Press>
      <Text style={T.lbl} accessibilityRole="header">Tracks by demand</Text>
      {[...mine].sort((a, b) => b.scans - a.scans).map((t) => <TrackRow key={t.id} t={t} onPress={() => push({ k: 'labTrack', id: t.id })} />)}
      <PlanCard />
    </View>
  );
}

// Scans of a track nobody has uploaded yet. Uploading it claims them.
function ClaimCard() {
  const { s, push, play, stop, playing } = useStore();
  const L = useLive();
  const on = playing === 'unknown';
  return (
    <Card color={P.lime} style={{ marginTop: 26 }}>
      <View style={st.cardTop}>
        <Title a={plural(s.unclaimed.n, 'scan')} b="of an unknown ID" size={30} toneColor={P.lime} style={{ flex: 1 }} />
        <Bullet label="?" color={P.lime} size={44} />
      </View>
      <Text style={[st.cardBody, { color: ON_INK }]}>
        {`Heard at ${heardAt(L)}. ${fans(s.unclaimed.asked)} asked to hear when it's found. Is it yours?`}
      </Text>
      <Btn kind="lime" label="Upload it and claim the scans" onPress={() => push({ k: 'upload', claim: true })} />
      <Pressable onPress={() => (on ? stop() : play('unknown', UNKNOWN_RECIPE))} accessibilityRole="button" hitSlop={8} style={st.link}>
        <Text style={[st.linkT, { color: P.lime }]}>{on ? 'Stop the test audio' : 'Testing? Play this ID out loud for a scan'}</Text>
      </Pressable>
    </Card>
  );
}

function PlanCard() {
  const { s, push } = useStore();
  return (
    <Press
      onPress={() => push({ k: 'plan' })}
      sink={0.98}
      accessibilityRole="button"
      accessibilityLabel={s.founding ? 'Founding label, free until June 2027. See plans.' : 'Founding offer, 6 months free. See plans.'}
      style={[st.card, cardTone(P.lime)]}
    >
      <View style={st.cardTop}>
        <Title a={s.founding ? 'Founding label' : 'Founding offer'} b={s.founding ? 'Free until June 2027' : '6 months free'} size={26} toneColor={tone(P.lime)} style={{ flex: 1 }} />
        <Arrow dir="e" size={22} color={P.lime} />
      </View>
    </Press>
  );
}

// ---------- Vault ----------

export function LabVault() {
  const { push } = useStore();
  const mine = useMine();
  return (
    <View>
      <View>
        <Legend items={[[P.coral, 'Shown'], [P.lilac, 'Protected'], [P.grey, 'Hidden'], [P.yellow, 'Out']]} />
      </View>
      {mine.map((t) => <TrackRow key={t.id} t={t} onPress={() => push({ k: 'labTrack', id: t.id })} />)}
    </View>
  );
}

// ---------- Track page ----------

const VIS: [Vis, string, string, string][] = [
  ['show', 'Show title and artist', 'Fans can join the release list.', P.coral],
  ['protected', 'Protected', 'Fans see "secret ID" and can still join the list.', P.lilac],
  ['hidden', 'Hidden', 'Fans see no match. You still get the stats.', P.grey],
];

export function LabTrack({ t }: { t: Track }) {
  const { push, release, removeTrack, setVis, play, stop, playing } = useStore();
  const { accent } = usePal();
  const [pre, setPre] = useState(true);
  const { width, headerH } = useFrame();
  const rising = (t.week[7] ?? 0) > (t.week[6] ?? 0);
  const key = `t${t.id}`;
  const on = playing === key;

  const confirmRemove = () => Alert.alert(
    'Remove from the vault?',
    `"${t.title}" and its fingerprint are deleted from this phone. Fans' scans stay counted.`,
    [{ text: 'Cancel', style: 'cancel' }, { text: 'Remove', style: 'destructive', onPress: () => removeTrack(t.id) }],
  );

  const cities = Object.keys(t.cities).length;
  return (
    <View>
      <Hero
        height={headerH + Math.round(width * 0.62)}
        picture={<DotHero seed={shapeOf(t.id)} color={accent} width={width} height={headerH + Math.round(width * 0.62)} midY={headerH + width * 0.26} radius={width * 0.29} />}
        kicker={`${statusName(t)}${rising ? ', rising' : ''}`}
        color={accent}
        title={t.title}
        lines={<Text style={st.by}>{t.artist}</Text>}
      />

      {/* What matters first: how many fans wait for it, and the release button. */}
      <View style={st.wait}>
        <Text style={st.waitN} accessible accessibilityLabel={`${fans(t.wait)} waiting`}>{t.wait.toLocaleString('en-US')}</Text>
        <Text style={st.waitL}>{t.out ? 'fans got the release alert' : t.wait === 1 ? 'fan waiting' : 'fans waiting'}</Text>
        <Text style={[T.small, { marginTop: 6 }]}>{`${plural(t.scans, 'scan')}, ${plural(cities, 'city', 'cities')}${rising ? ', rising this week' : ''}`}</Text>
        {!t.out && (
          <>
            <View style={{ height: 8 }} />
            <Toggle on={pre} onPress={() => setPre(!pre)} label="Add a pre-order link to the alert" />
            <Btn label={t.wait ? `Release and alert ${fans(t.wait)}` : 'Mark as released'} onPress={() => release(t.id, pre)} />
          </>
        )}
      </View>

      {!t.out && (
        <>
          <Text style={T.lbl} accessibilityRole="header">When a fan scans it</Text>
          <VisPicker vis={t.vis} onChange={(v) => setVis(t.id, v)} />
          <Btn kind="tile" label="Send as a promo to DJs" onPress={() => push({ k: 'promoNew', track: t.id })} />
        </>
      )}

      <Text style={T.lbl} accessibilityRole="header">Scans per week</Text>
      <WeekBars values={t.week} />
      <Text style={T.lbl} accessibilityRole="header">Where it gets scanned</Text>
      <RouteMap data={t.cities} />
      <View style={{ marginTop: 12 }}><Bars data={t.cities} /></View>
      <DemandCard t={t} />

      <Card>
        <Text style={st.kicker}>Fingerprint</Text>
        <Text style={[T.body, { marginTop: 6 }]}>
          {t.upload
            ? `Made on this phone from ${t.upload.file}: ${mmss(t.upload.seconds)} of audio, ${t.upload.hashes.toLocaleString('en-US')} landmarks. The audio itself was not kept.`
            : 'Demo track. Its fingerprint comes with the app.'}
        </Text>
        {t.recipe && (
          <>
            <Text style={[T.small, { marginTop: 8 }]}>
              {t.upload
                ? 'To test a scan, play it out loud here and scan it with another phone.'
                : "To test a scan, play it out loud here and scan it with another phone, or play the WAV from the project's demo-audio folder on a laptop."}
            </Text>
            <Btn kind={on ? 'white' : 'tile'} label={on ? 'Stop the demo audio' : 'Play the demo audio'} onPress={() => (on ? stop() : play(key, t.recipe!))} />
          </>
        )}
      </Card>
      {t.upload && (
        <Pressable onPress={confirmRemove} accessibilityRole="button" hitSlop={8} style={[st.link, { marginTop: 18 }]}>
          <Text style={[st.linkT, { color: P.coral }]}>Remove from the vault</Text>
        </Pressable>
      )}
    </View>
  );
}

function VisPicker({ vis, onChange }: { vis: Vis; onChange: (v: Vis) => void }) {
  return (
    <View style={st.vis} accessibilityRole="radiogroup">
      {VIS.map(([k, name, help, color]) => {
        const on = vis === k;
        return (
          <Pressable
            key={k}
            onPress={() => onChange(k)}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={`${name}. ${help}`}
            style={[st.opt, cardTone(color), on && { borderColor: color, backgroundColor: alpha(color, 0.2) }]}
          >
            <View style={[st.radio, on && { backgroundColor: color, borderColor: color }]}>{on && <View style={st.radioDot} />}</View>
            <View style={{ flex: 1 }}>
              <Text style={st.optT}>{name}</Text>
              <Text style={T.small}>{help}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

// Proof for promoters and bookers: the track's demand in a few big numbers, ready to share.
function DemandCard({ t }: { t: Track }) {
  const { share } = useStore();
  const cities = Object.keys(t.cities).length;
  const top = topCity(t.cities);
  const nums: [number, string][] = [[t.scans, 'scans'], [cities, cities === 1 ? 'city' : 'cities'], [t.wait, 'waiting']];
  return (
    <Card>
      <Text style={st.kicker}>Demand card</Text>
      <View style={st.demand} accessible accessibilityLabel={nums.map(([n, l]) => `${n} ${l}`).join(', ')}>
        {nums.map(([n, l]) => (
          <View key={l} style={{ flex: 1 }}>
            <Text style={st.demandN} numberOfLines={1} adjustsFontSizeToFit>{n}</Text>
            <Text style={T.small}>{l}</Text>
          </View>
        ))}
      </View>
      <Text style={T.small}>{`Proof for promoters and bookers that this track moves rooms. Top city: ${top}.`}</Text>
      <Btn
        kind="tile"
        label="Share demand card"
        onPress={() => share(`${t.title} by ${t.artist}: ${plural(t.scans, 'scan')} in ${cities} ${cities === 1 ? 'city' : 'cities'}, ${fans(t.wait)} waiting for release. Top city: ${top}. Tracked with Dubplate.`)}
      />
    </Card>
  );
}

// ---------- Upload ----------

const andList = (a: string[]) => (a.length < 2 ? a[0] : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const STEP_NAMES: [Step, string][] = [['read', 'Read the audio'], ['print', 'Fingerprint it'], ['check', 'Check earlier scans']];

export function LabUpload({ claim }: { claim: boolean }) {
  const { s, upload, toast } = useStore();
  const L = useLive();
  const claiming = claim && s.unclaimed.n > 0;
  const [source, setSource] = useState<Source | null>(null);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('Förm');
  const [vis, setVisState] = useState<Vis>('show');
  const [err, setErr] = useState('');
  const [work, setWork] = useState<{ step: Step; p: number } | null>(null);

  const pick = async () => {
    try {
      const r = await DocumentPicker.getDocumentAsync({ type: ['audio/wav', 'audio/x-wav', 'audio/aiff', 'audio/x-aiff', 'audio/*'], copyToCacheDirectory: true, multiple: false });
      if (!r.canceled && r.assets.length) {
        setSource({ kind: 'file', uri: r.assets[0].uri, name: r.assets[0].name });
        setErr('');
      }
    } catch {
      setErr('Could not open your files. Try the demo file instead.');
    }
  };

  const useDemo = () => {
    const n = s.demoUploads;
    setSource(claiming
      ? { kind: 'demo', recipe: UNKNOWN_RECIPE, name: 'unknown-id.wav (demo)' }
      : { kind: 'demo', recipe: demoRecipe(n), name: `demo-track-${n + 1}.wav (demo)` });
    if (!title.trim()) setTitle(claiming ? 'Untitled (1:40 ID)' : `Demo track ${n + 1}`);
    setErr('');
  };

  const submit = async () => {
    const missing = [!source && 'an audio file', !title.trim() && 'a title', !artist.trim() && 'an artist'].filter(Boolean) as string[];
    if (missing.length) {
      const m = `Add ${andList(missing)} first.`;
      setErr(m);
      AccessibilityInfo.announceForAccessibility(m);
      return;
    }
    setErr('');
    setWork({ step: 'read', p: 0 });
    AccessibilityInfo.announceForAccessibility('Fingerprinting. This can take a moment.');
    try {
      const r = await upload(
        { title: title.trim(), artist: artist.trim(), vis, source: source as Source, claim: claiming },
        (step, p) => setWork({ step, p }),
      );
      toast(`In the vault. ${mmss(r.seconds)} fingerprinted${r.late ? `, and ${plural(r.late, 'earlier scan')} on this phone matched it` : ''}${r.claimed ? `. ${r.claimed} demo scans claimed` : ''}.`);
    } catch (e) {
      setWork(null);
      setSource(null);
      const m = e instanceof AudioFormatError ? e.message : 'Something went wrong while reading the file. Try again, or export it as WAV.';
      setErr(m);
      AccessibilityInfo.announceForAccessibility(m);
    }
  };

  if (work) {
    const at = STEP_NAMES.findIndex(([k]) => k === work.step);
    return (
      <View>
        <ScreenTitle title="Fingerprinting" sub="On this phone. The audio is read once and not kept." />
        <View style={{ marginTop: 18, gap: 12 }}>
          {STEP_NAMES.map(([k, name], i) => {
            const done = i < at;
            const now = i === at;
            return (
              <View key={k} style={st.stepRow} accessible accessibilityLabel={`${name}: ${done ? 'done' : now ? `${Math.round(work.p * 100)} percent` : 'waiting'}`}>
                <Bullet label={done ? undefined : String(i + 1)} icon={done ? <Check size={20} color={P.ink} /> : undefined} color={done ? P.lime : now ? P.white : P.ink} size={44} />
                <View style={{ flex: 1 }}>
                  <Text style={st.optT}>{name}</Text>
                  {now && <View style={st.bar}><View style={[st.barIn, { width: `${Math.round(Math.max(0.04, work.p) * 100)}%` }]} /></View>}
                </View>
              </View>
            );
          })}
        </View>
      </View>
    );
  }

  return (
    <View>
      <ScreenTitle title="Add an ID" sub="The audio is fingerprinted on this phone and never played to anyone or kept." />

      {claiming && (
        <Card color={P.lime}>
          <Title a={`Claiming ${plural(s.unclaimed.n, 'scan')}`} size={24} />
          <Text style={[st.cardBody, { color: ON_INK }]}>
            {`From ${heardAt(L)}. They move to this track when you upload it, and ${fans(s.unclaimed.asked)} get told it's found. Scans made on this phone move only if the fingerprint matches.`}
          </Text>
        </Card>
      )}

      <Press
        onPress={pick}
        sink={0.98}
        accessibilityRole="button"
        accessibilityLabel={source ? `Audio file: ${source.name}. Tap to change.` : 'Choose audio file, WAV or AIFF'}
        style={[st.file, source && st.fileOn]}
      >
        {source ? <Bullet color={P.lime} size={44} icon={<Check size={20} color={P.ink} />} /> : <Bullet arrow="s" color={P.orange} size={44} />}
        <View style={{ flex: 1 }}>
          <Text style={st.fileT} numberOfLines={1}>{source?.name ?? 'Choose audio file'}</Text>
          <Text style={T.small}>{source ? 'Tap to change' : 'WAV or AIFF, up to 20 minutes'}</Text>
        </View>
      </Press>
      {!source && (
        <Pressable onPress={useDemo} accessibilityRole="button" hitSlop={8} style={st.link}>
          <Text style={st.linkT}>{claiming ? 'No file on this phone? Use the demo file of this ID' : 'No file on this phone? Use a demo file'}</Text>
        </Pressable>
      )}

      <Text style={st.fieldL}>Track title</Text>
      <TextInput
        style={st.input}
        value={title}
        onChangeText={setTitle}
        placeholder="Working title is fine"
        placeholderTextColor={C.faint}
        accessibilityLabel="Track title"
        selectionColor={P.lime}
        keyboardAppearance="dark"
        returnKeyType="done"
      />
      <Text style={st.fieldL}>Artist</Text>
      <TextInput
        style={st.input}
        value={artist}
        onChangeText={setArtist}
        accessibilityLabel="Artist"
        selectionColor={P.lime}
        keyboardAppearance="dark"
        returnKeyType="done"
      />

      <Text style={T.lbl} accessibilityRole="header">When a fan scans it</Text>
      <VisPicker vis={vis} onChange={setVisState} />

      <Btn label={claiming ? 'Add to vault and claim' : 'Add to vault'} onPress={submit} />
      {!!err && (
        <View style={st.err} accessibilityLiveRegion="polite">
          <Bullet label="!" color={P.coral} size={28} />
          <Text style={[T.body, { flex: 1 }]}>{err}</Text>
        </View>
      )}
    </View>
  );
}

// ---------- Plan ----------

type Plan = { name: string; price: string; color: string; dark?: boolean; items: string[]; yours?: boolean };

const PLANS: Plan[] = [
  { name: 'Artist', price: 'Free', color: P.white, items: ['Up to 3 tracks in the vault', 'Total scans and fans waiting', 'Release alerts always go out'] },
  {
    name: 'Label', price: '$12 a month', color: P.coral, yours: true,
    items: ['Unlimited tracks', 'Scans by city, week and venue', 'Promo pool with DJ support', 'Pre-order link and scheduled alerts', 'Contact fans who said yes'],
  },
  {
    name: 'Pro', price: '$99 a month, later', color: P.ink, dark: true,
    items: ['Trending unreleased IDs across scenes, opt-in tracks only', 'Set monitoring at scale', 'For bigger labels, distributors and booking agencies'],
  },
];

export function LabPlan() {
  const { s, takeFounding } = useStore();
  return (
    <View>
      <ScreenTitle title="Plans" sub="Fans never pay. Labels pay for the data and the tools around release day." />

      <Card color={P.lime}>
        <View style={st.cardTop}>
          <Title a="Founding label" b="6 months free" size={28} toneColor={tone(P.lime)} style={{ flex: 1 }} />
          <Bullet label="20" color={P.lime} size={48} a11y="20 places" />
        </View>
        <Text style={[st.cardBody, { color: C.sub }]}>
          Then half price for life, for the first 20 labels in Yerevan and Tbilisi. In return: your feedback and one case study.
        </Text>
        {s.founding
          ? <Btn kind="white" icon={<Check size={18} />} label="You're a founding label" onPress={() => {}} disabled />
          : <Btn label="Claim the founding offer" onPress={takeFounding} />}
      </Card>

      {PLANS.map((p) => (
        <Card key={p.name} color={p.color}>
          <View style={st.cardTop}>
            <Title a={p.name} b={p.price} size={28} toneColor={p.dark ? TONE_ON_INK : tone(p.color)} style={{ flex: 1 }} />
            {p.yours && <Tag label={s.founding ? 'Yours, founding price' : 'Your plan'} color={P.ink} ink={P.white} />}
          </View>
          <View style={st.items}>
            {p.items.map((i) => (
              <View key={i} style={st.item}>
                <View style={[st.dot, { backgroundColor: p.dark ? P.lime : p.color === P.white ? C.text : p.color }]} />
                <Text style={[T.body, { flex: 1 }]}>{i}</Text>
              </View>
            ))}
          </View>
        </Card>
      ))}
      <Text style={[T.small, { marginTop: 14, textAlign: 'center' }]}>Demo prices. No payment is taken.</Text>
    </View>
  );
}

export const labStyles = StyleSheet.create({
  fieldL: { fontFamily: F.b, fontSize: 15, color: C.text, marginTop: 20, marginBottom: 8 },
  lead: { marginTop: 10 },
  card: { borderRadius: 28, padding: 20, marginTop: 14 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  cardBody: { fontFamily: F.r, fontSize: 15, lineHeight: 21, marginTop: 12, color: C.sub },
  kicker: { fontFamily: F.b, fontSize: 14, color: C.sub },
  link: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', marginTop: 4 },
  linkT: { fontFamily: F.sb, fontSize: 14, color: C.sub },
  optT: { fontFamily: F.b, fontSize: 15, color: C.text },
  input: { minHeight: 52, borderRadius: 16, backgroundColor: TILE, borderWidth: 1, borderColor: C.line, color: C.text, paddingHorizontal: 14, fontFamily: F.r, fontSize: 16 },
});

const st = StyleSheet.create({
  ...labStyles,
  by: { fontFamily: F.b, fontSize: 20, lineHeight: 26, letterSpacing: -0.4, color: C.text, marginTop: 8 },
  wait: { marginTop: 24 },
  waitN: { fontFamily: F.xb, fontSize: 72, lineHeight: 72, letterSpacing: -3.4, color: C.text },
  waitL: { fontFamily: F.b, fontSize: 16, color: C.text, marginTop: 2 },
  demand: { flexDirection: 'row', gap: 8, marginTop: 8, marginBottom: 8 },
  demandN: { fontFamily: F.xb, fontSize: 34, letterSpacing: -1.2, color: C.text },
  file: { flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.lineHi, borderRadius: 24, padding: 16, marginTop: 16, backgroundColor: TILE },
  fileOn: { borderStyle: 'solid', borderColor: alpha(P.lime, 0.5), backgroundColor: alpha(P.lime, 0.08) },
  fileT: { fontFamily: F.b, fontSize: 16, color: C.text },
  vis: { gap: 8 },
  opt: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', borderRadius: 24, padding: 16, borderWidth: 1.5 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: C.lineHi, marginTop: 1, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: P.ink },
  err: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 },
  items: { marginTop: 14, gap: 8 },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 7 },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  bar: { height: 8, borderRadius: 4, backgroundColor: C.glassHi, marginTop: 8, overflow: 'hidden' },
  barIn: { height: 8, borderRadius: 4, backgroundColor: P.lime },
});
