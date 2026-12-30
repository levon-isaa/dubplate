import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, LayoutAnimation, Platform, Pressable, Settings, StyleSheet, Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Dither } from '../components/Dither';
import { DotHero, SECRET, UNKNOWN } from '../components/Dots';
import { Glass } from '../components/Glass';
import { Logo } from '../components/Logo';
import { Art, Btn, Check, Chevron, Chips, Press, ScreenTitle } from '../components/ui';
import { FeedItem, Track, agoName, coverOf, dayOffset, fans, plural, seen, seenColor, shapeOf } from '../data';
import { followedNews } from '../derive';
import { cityEvents, nearness, useLive } from '../live';
import { useWhere } from '../where';
import { EARLY, badges } from '../rewards';
import { useFrame } from '../frame';
import { Hist, useStore } from '../store';
import { joke } from '../jokes';
import { testPlay, testStop } from '../audio/shazam';
import { testTap } from '../audio/capture';
import { wav16 } from '../engine/synth';
import { Directory, File, Paths } from 'expo-file-system';
import { C, F, P, T } from '../theme';
import { LineupSheet, LiveDot } from './Events';

// ---------- Scan ----------

const PAGE_X = 20; // the page's side padding (Shell)

// A launch argument of the test hook below (NSUserDefaults on iOS); nothing on other platforms.
const testArg = (k: string): unknown => {
  try { return Platform.OS === 'ios' ? Settings.get(k) : undefined; } catch { return undefined; }
};

export function FanScan() {
  const { s, byId, scan, cancelScan, openSettings, level } = useStore();
  const { body, width, height, top } = useFrame();
  // Where the middle of the screen is, so the cloud of dots sits on it.
  const [stageMid, setStageMid] = useState<number>();
  const [pressed, setPressed] = useState(false);
  const { phase } = s.scan;
  const listening = phase === 'listening';
  const [secs, setSecs] = useState(0);
  const press = useRef(new Animated.Value(1)).current;
  const sink = (to: number) => Animated.spring(press, { toValue: to, useNativeDriver: true, speed: 40, bounciness: to === 1 ? 8 : 0 }).start();

  useEffect(() => {
    if (!listening) return;
    setSecs(0);
    const t = setInterval(() => setSecs(Math.floor((Date.now() - s.scan.started) / 1000)), 500);
    return () => clearInterval(t);
  }, [listening, s.scan.started]);

  // Test hook: launched from the Mac with the argument "-DubplateAutoScan 1" (README, "Test a scan from the Mac"),
  // the app starts one scan by itself, so a scan can be tested with no one at the phone. Only for that launch.
  const scanNow = useRef(scan);
  scanNow.current = scan;
  useEffect(() => {
    // "-DubplateCleanTest 1" deletes the test clips and recordings (the WAV files at the top of Documents; the app's
    // own data is in Documents/dubplate).
    if (testArg('DubplateCleanTest')) {
      try {
        for (const f of new Directory(Paths.document).list()) if (f instanceof File && /\.wav$/i.test(f.name)) f.delete();
      } catch {}
    }
    if (!testArg('DubplateAutoScan')) return;
    const t = setTimeout(() => scanNow.current(), 2500);
    return () => clearTimeout(t);
  }, []);
  // With "-DubplatePlay 1" too, once the mic is on it plays Documents/test-clip.wav (or "-DubplateClip <name>")
  // through the phone's own speaker,
  // like music from another app on the same iPhone. A test scan also saves what the mic heard
  // (Documents/test-rec.wav at 8 kHz, test-raw.wav at the mic's rate).
  const sawListening = useRef(false);
  useEffect(() => {
    if (!testArg('DubplateAutoScan')) return;
    if (listening) {
      sawListening.current = true;
      if (!testArg('DubplatePlay')) return;
      const t = setTimeout(() => testPlay(decodeURIComponent(new File(Paths.document, String(testArg('DubplateClip') || 'test-clip.wav')).uri.replace(/^file:\/\//, ''))), 300);
      return () => clearTimeout(t);
    }
    testStop();
    if (!sawListening.current || phase === 'idle') return;
    sawListening.current = false;
    try {
      const c = testTap.last;
      if (!c) return;
      new File(Paths.document, 'test-rec.wav').write(wav16(c.all(), 8000));
      const r = c.recent(12);
      new File(Paths.document, 'test-raw.wav').write(wav16(r.x, r.rate));
    } catch {}
  }, [listening, phase]);

  if (phase === 'done') return <Result />;
  if (phase === 'denied') {
    return (
      <View>
        <ScreenTitle title="The mic is off" />
        <Text style={[T.body, st.lead]}>Dubplate needs the microphone to hear the track. It listens for about 10 seconds, then the audio is deleted. Only a fingerprint is kept.</Text>
        <Btn label="Open Settings" hint="Turn on the microphone for Dubplate" onPress={openSettings} />
        <Btn kind="tile" label="Try again" onPress={scan} />
      </View>
    );
  }
  if (phase === 'error') {
    return (
      <View>
        <ScreenTitle title="The mic did not start" />
        <Text style={[T.body, st.lead]}>{s.scan.msg}</Text>
        <Btn label="Try again" onPress={scan} />
      </View>
    );
  }

  const mode = listening ? 'listening' : phase === 'hit' ? 'hit' : 'rest';
  const hitT = phase === 'hit' ? byId(s.scan.result) : null;
  const v = seen(hitT);
  const hitColor = seenColor[v];
  const status = mode === 'hit'
    ? (s.scan.vibe ? 'Not techno' : v === 'none' ? 'No match yet' : v === 'out' ? 'Out now' : v === 'secret' ? 'Secret ID' : 'Got it')
    : listening ? (secs < 4 ? 'Listening' : secs < 17 ? 'Matching' : 'Still listening') : 'Tap to ID';

  // The halftone fills the whole screen, unbroken, and the middle of it is the button.
  // Text sits on Liquid Glass, so the dots bend and blur underneath and the words stay readable.
  // Not techno: the dots spell it, so the caption does not say it twice.
  const caption = mode === 'hit'
    ? (s.scan.vibe ? 'WRONG DOOR' : v === 'none' ? 'NO MATCH YET' : v === 'out' ? 'OUT NOW' : v === 'secret' ? 'SECRET ID' : 'UNRELEASED ID')
    : listening ? (secs < 4 ? 'LISTENING' : secs < 17 ? 'MATCHING' : 'STILL LISTENING') : 'TAP TO ID';
  return (
    <View style={[st.scan, { minHeight: body }]}>
      <View style={[st.fill, { left: -PAGE_X, top: -top, width, height }]} pointerEvents="none">
        <Dither
          width={width}
          height={height}
          mode={mode}
          color={mode === 'hit' ? hitColor : P.lime}
          word={s.scan.vibe ? 'NOT TECHNO' : v !== 'none' ? 'ID' : null}
          level={level}
          midY={stageMid ?? height * 0.45}
          pressed={pressed}
        />
      </View>
      <View style={st.top}><LivePill /></View>
      <Pressable
        style={st.stage}
        onLayout={(e) => { const l = e.nativeEvent.layout; setStageMid(top + l.y + l.height * 0.42); }}
        onPress={scan}
        disabled={mode !== 'rest'}
        onPressIn={() => { if (mode !== 'rest') return; Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); sink(0.96); setPressed(true); }}
        onPressOut={() => { sink(1); setPressed(false); }}
        accessibilityRole="button"
        accessibilityLabel={mode === 'rest' ? 'Tap to ID. Listens for up to 24 seconds' : status}
        accessibilityState={{ busy: listening, disabled: mode !== 'rest' }}
      >
        <Animated.View style={[st.capBox, { transform: [{ scale: press }] }]} pointerEvents="none">
          <Glass radius={20} />
          <Text style={[st.cap, mode === 'hit' && { color: hitColor }]}>{caption}</Text>
          <Progress on={listening} started={s.scan.started} />
        </Animated.View>
      </Pressable>
      <View style={st.under}>
        {listening
          ? (
            <Press glass style={st.stop} onPress={cancelScan} haptic sink={0.96} accessibilityRole="button" accessibilityLabel="Stop" accessibilityHint="Stop listening">
              <Glass radius={20} />
              <Text style={st.stopT}>Stop</Text>
            </Press>
          )
          : mode === 'rest' ? <LastId /> : null}
      </View>
    </View>
  );
}

const SCAN_MS = 16000; // SCAN_SECONDS in store.tsx
// A thin lime line along the bottom of the caption's glass box that fills over the first 16 seconds of listening.
function Progress({ on, started }: { on: boolean; started: number }) {
  const [w, setW] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const o = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!on || !w) { Animated.timing(o, { toValue: 0, duration: 160, useNativeDriver: true }).start(); return; }
    const left = Math.max(0, SCAN_MS - (Date.now() - started));
    x.setValue(-w * (left / SCAN_MS));
    Animated.timing(o, { toValue: 1, duration: 200, useNativeDriver: true }).start();
    const a = Animated.timing(x, { toValue: 0, duration: left, easing: Easing.linear, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [on, started, w, x, o]);
  return (
    <Animated.View style={[st.prog, { opacity: o }]} onLayout={(e) => setW(e.nativeEvent.layout.width)} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[st.progFill, { width: w, transform: [{ translateX: x }] }]} />
    </Animated.View>
  );
}

// Tonight at a glance. Checked in: the night and who is on, and a tap picks who is playing.
// Not checked in: one tap to check in at tonight's night, or the Nights tab when there are several.
function LivePill() {
  const { s, checkIn, setFanTab } = useStore();
  const L = useLive();
  const { near } = nearness(L, useWhere());
  const [pick, setPick] = useState(false);
  const here = s.here ? s.evs[s.here] : undefined;
  if (here) {
    const dj = s.hereDj?.name;
    return (
      <>
        <Press glass style={st.pill} onPress={() => setPick(true)} haptic accessibilityRole="button" accessibilityLabel={`Checked in at ${here.name}. ${dj ? `${dj} is on now` : 'Nobody marked as playing'}. Pick who's playing`}>
          <Glass radius={20} />
          <LiveDot />
          <Text style={st.pillT} numberOfLines={1}>{here.name}</Text>
          <Text style={st.pillS} numberOfLines={1}>{dj ? `${dj} on now` : "Who's playing?"}</Text>
          <Chevron />
        </Press>
        <LineupSheet open={pick} onClose={() => setPick(false)} e={here} />
      </>
    );
  }
  const tonight = cityEvents(L, L.city).filter((e) => dayOffset(e.date) === 0);
  if (!tonight.length) return null;
  if (tonight.length > 1) {
    const where = near ? 'near you' : `in ${L.city}`;
    return (
      <Press glass style={st.pill} onPress={() => setFanTab('nights')} haptic accessibilityRole="button" accessibilityLabel={`${tonight.length} nights ${where} tonight. Pick yours to check in`}>
        <Glass radius={20} />
        <View style={[st.dot, { backgroundColor: C.faint }]} />
        <Text style={st.pillT} numberOfLines={1}>{`${tonight.length} nights ${where} tonight`}</Text>
        <View style={st.pillCta}><Text style={st.pillCtaT}>Check in</Text></View>
      </Press>
    );
  }
  const e = tonight[0];
  return (
    <Press glass style={st.pill} onPress={() => checkIn({ id: e.id, name: e.title, venue: e.venue, city: e.city, date: e.date })} haptic accessibilityRole="button" accessibilityLabel={`Check in at ${e.title}, ${e.venue}, tonight`}>
      <Glass radius={20} />
      <View style={[st.dot, { backgroundColor: C.faint }]} />
      <Text style={st.pillT} numberOfLines={1}>{e.title}</Text>
      <View style={st.pillCta}><Text style={st.pillCtaT}>Check in</Text></View>
    </Press>
  );
}

// Your latest scan, a slim Liquid Glass pill under the caption. Not-techno scans are skipped: a joke is not an ID.
function LastId() {
  const { s, byId, push, setFanTab } = useStore();
  const h = s.hist.find((x) => !x.vibe);
  if (!h) return null;
  const t = byId(h.id);
  const v = seen(t);
  const known = v !== 'none' && t ? t : null;
  const name = !known ? 'Unknown track' : v === 'secret' ? 'Secret ID' : known.title;
  return (
    <Press
      glass
      style={st.last}
      onPress={known ? () => push({ k: 'track', id: known.id }) : () => setFanTab('ids')}
      haptic
      sink={0.96}
      accessibilityRole="button"
      accessibilityLabel={`Last ID, ${h.time}: ${name}. Open`}
    >
      <Glass radius={21} />
      <Art shape={!known ? UNKNOWN : v === 'secret' ? SECRET : shapeOf(known.id)} bg={seenColor[v]} size={26} radius={8} image={coverOf(known)} />
      <Text style={st.lastT} numberOfLines={1}>{name}</Text>
      <Text style={st.lastK}>{h.time}</Text>
    </Press>
  );
}

export const waitLine = (t: Track) => (t.wait ? `${fans(t.wait)} ${t.wait === 1 ? 'is' : 'are'} waiting.` : 'Be the first on the list.');

export const pitchLine = (speed?: number, lock?: boolean) => {
  if (!speed || Math.abs(speed - 1) < 0.001) return '';
  const pct = `${speed > 1 ? '+' : ''}${((speed - 1) * 100).toFixed(1)}%`;
  return lock ? ` Matched with the track at ${pct} tempo, key lock on.` : ` Matched with the track pitched ${pct}.`;
};

// After a scan with nothing fans may see. A match opens the ID's page instead (IdPage in Pages.tsx).
function Result() {
  const { s, resetScan } = useStore();
  const quiet = s.scan.quiet;
  if (s.scan.vibe) {
    // Clearly not techno (rap, singing, a guitar band, people talking): a joke. Nothing is kept for later.
    const j = joke(s.scan.vibe, s.scan.k);
    return (
      <View>
        <ResultHero mark={j.mark} kicker="Not techno" title={j.title} text={`${j.text}\nThis scan was not kept for later checks.`} />
        <ScanAgain onDone={resetScan} />
      </View>
    );
  }
  return (
    <View>
      <ResultHero
        kicker={quiet ? 'Nothing heard' : 'No match yet'}
        title={quiet ? 'Too quiet to hear' : 'Not in the vault yet'}
        text={quiet
          ? 'The microphone picked up almost nothing. Hold the phone closer to the speakers, check that nothing covers the mic, and try again. This scan was not saved.'
          : 'We kept the fingerprint, never the audio. Each time a label adds a track, it gets checked again. If it matches, you get a notification and it shows up in My IDs. Playing it yourself? Skip past the intro and scan again: intros are often too sparse to match.'}
      />
      <ScanAgain onDone={resetScan} />
    </View>
  );
}

// The top of a scan with no ID: a field of specks with a mark in it, then a big title and what happens next.
function ResultHero({ kicker, title, text, mark }: { kicker: string; title: string; text: string; mark?: string }) {
  const { width, height } = useFrame();
  const h = Math.round(Math.min(width * 0.62, height * 0.27));
  return (
    <View>
      <View style={[st.field, { height: h }]}>
        <DotHero seed={UNKNOWN} color={seenColor.none} width={width} height={h} midY={h / 2} radius={h * 0.8} />
        {mark ? <Text style={st.mark} accessible={false} numberOfLines={1} adjustsFontSizeToFit>{mark}</Text> : null}
      </View>
      <Text style={st.resK}>{kicker}</Text>
      <Text style={st.resT} accessibilityRole="header" numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.7}>{title}</Text>
      <Text style={st.resX}>{text}</Text>
    </View>
  );
}

// "Scan again" with the logo (the dot sphere), and a quiet Done next to it.
function ScanAgain({ onDone }: { onDone: () => void }) {
  const { scan } = useStore();
  return (
    <View style={st.againRow}>
      <Btn style={st.again} icon={<Logo size={22} color={P.ink} />} label="Scan again" onPress={scan} />
      <Btn kind="tile" style={st.done} label="Done" hint="Back to Tap to ID" onPress={onDone} />
    </View>
  );
}

export function JoinBtn({ t, style }: { t: Track; style?: object }) {
  const { s, join } = useStore();
  const on = s.joined.includes(t.id);
  return (
    <Btn
      kind={on ? 'white' : 'ink'}
      icon={on ? <Check size={18} /> : undefined}
      label={on ? "You're on the list" : 'Notify me on release'}
      hint={on ? 'Tap again to leave the list' : undefined}
      onPress={() => join(t.id)}
      style={style}
    />
  );
}

// ---------- My IDs ----------

type Status = 'waiting' | 'out' | 'looking';

export function FanIds() {
  const { s, byId, push } = useStore();
  const [filter, setFilter] = useState<'all' | Status>('all');
  const [openLook, setOpenLook] = useState(false);
  const side = Math.floor((useFrame().width - 52) / 2); // two covers in a row
  const bs = badges(s.hist, s.checkins, byId);
  const got = bs.filter((b) => b.have >= b.need).length;
  const next = bs.filter((b) => b.have < b.need).sort((a, b) => b.have / b.need - a.have / a.need)[0];
  const news = followedNews(s.feed, byId, s.follows).slice(0, 3);

  // One row per ID: repeat scans of the same track are grouped under the newest. Unknown scans stay apart,
  // because each one may be a different track.
  const rows: { h: Hist; n: number; late: boolean; status: Status }[] = [];
  const rowOf = new Map<number, number>();
  for (const h of s.hist) {
    if (h.vibe) continue; // not techno: nothing to look for
    const t = byId(h.id);
    const id = t && seen(t) !== 'none' ? t.id : null;
    const i = id === null ? undefined : rowOf.get(id);
    if (i !== undefined) { rows[i].n += 1; rows[i].late ||= !!h.late; continue; }
    if (id !== null) rowOf.set(id, rows.length);
    rows.push({ h, n: 1, late: !!h.late, status: !t || id === null ? 'looking' : t.out ? 'out' : 'waiting' });
  }
  const count = (k: Status) => rows.filter((r) => r.status === k).length;
  const shown = filter === 'all' ? rows : rows.filter((r) => r.status === filter);
  // On All, scans with no match fold into one "Still looking" row that opens in place.
  const group = filter === 'all';
  const looking = shown.filter((r) => r.status === 'looking');

  // What an ID says about itself: its name, who made it and its status with the status color.
  const infoOf = ({ h, n, late, status }: typeof rows[number]) => {
    const t = byId(h.id);
    const v = seen(t);
    const known = v !== 'none' && t ? t : null;
    const name = !known ? 'Unknown track' : v === 'secret' ? 'Secret ID' : known.title;
    const by = !known ? "We'll tell you if it's found" : v === 'secret' ? known.label : known.artist;
    const onList = !!known && s.joined.includes(known.id);
    const [tag, color] = status === 'looking' ? ['Looking', P.grey]
      : status === 'out' ? ['Out now', P.yellow]
      : late ? ['Found', P.lime]
      : v === 'secret' ? ['Secret', P.lilac]
      : ['Unreleased', P.coral];
    const a11y = `${name}, ${by}, ${n > 1 ? `scanned ${n} times, last at` : 'scanned at'} ${h.time}, ${tag}${onList ? ', on the release list' : ''}`;
    return { known, v, name, by, onList, tag, color, a11y, where: (h.event && s.evs[h.event]?.name) || h.city };
  };
  const tile = (row: typeof rows[number]) => {
    const { known, v, name, by, onList, tag, color, a11y } = infoOf(row);
    if (!known) return null;
    return (
      <Press key={row.h.k} onPress={() => push({ k: 'track', id: known.id })} sink={0.97} accessibilityRole="button" accessibilityLabel={`${a11y}. Open`} style={{ width: side }}>
        <Art shape={v === 'secret' ? SECRET : shapeOf(known.id)} bg={seenColor[v]} size={side} radius={24} image={coverOf(known, true)} />
        <Text style={st.tileT} numberOfLines={1}>{name}</Text>
        <Text style={T.small} numberOfLines={1}>{by}</Text>
        <View style={st.tileS}>
          <View style={[st.tileDot, { backgroundColor: color }]} />
          <Text style={st.tileK} numberOfLines={1}>{onList ? `${tag}, on the list` : tag}</Text>
        </View>
      </Press>
    );
  };
  // A scan with no match has no picture: a line with its time and place.
  const line = (row: typeof rows[number]) => {
    const { name, a11y, where } = infoOf(row);
    return (
      <View key={row.h.k} style={st.look} accessible accessibilityLabel={a11y}>
        <Text style={st.lookAt}>{row.h.time}</Text>
        <Text style={st.lookT} numberOfLines={1}>{where || name}</Text>
      </View>
    );
  };
  const tiles = shown.filter((r) => r.status !== 'looking');

  return (
    <View>
      {rows.length > 0 && (
        <Chips
          items={[['all', 'All', rows.length], ['waiting', 'Waiting', count('waiting')], ['out', 'Out', count('out')], ['looking', 'Looking', count('looking')]]}
          value={filter}
          onChange={setFilter}
        />
      )}

      {rows.length === 0 ? (
        <Text style={T.empty}>Your IDs land here. Go to Scan and tap anywhere while a track plays.</Text>
      ) : (
        <>
          {tiles.length > 0 && <View style={st.grid}>{tiles.map(tile)}</View>}
          {group && looking.length > 0 && (
            <Press
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
                setOpenLook(!openLook);
              }}
              sink={0.985}
              accessibilityRole="button"
              accessibilityState={{ expanded: openLook }}
              accessibilityLabel={`Still looking: ${plural(looking.length, 'scan')} not matched yet. ${openLook ? 'Hide' : 'Show'} them`}
              style={st.bigRow}
            >
              <View style={{ flex: 1 }}>
                <Text style={st.bigRowT}>Still looking</Text>
                <Text style={T.small}>Checked again on every upload</Text>
              </View>
              <Text style={st.bigRowN}>{looking.length}</Text>
              <Chevron dir={openLook ? 's' : 'e'} size={16} />
            </Press>
          )}
          {(!group || openLook) && looking.map(line)}
          {shown.length === 0 && <Text style={T.empty}>Nothing here.</Text>}
        </>
      )}

      {filter === 'all' && news.length > 0 && (
        <>
          <Text style={T.lbl} accessibilityRole="header">New from who you follow</Text>
          {news.map((f) => <NewsRow key={f.k} f={f} />)}
        </>
      )}

      <Press onPress={() => push({ k: 'badges' })} sink={0.98} accessibilityRole="button" accessibilityLabel={`Badges, ${got} of ${bs.length}.${next ? ` Next: ${next.name}.` : ''} Open`} style={[st.bigRow, group && looking.length > 0 ? st.bigRowNext : null]}>
        <View style={{ flex: 1 }}>
          <Text style={st.bigRowT}>Badges</Text>
          <Text style={T.small} numberOfLines={1}>{next ? `Next: ${next.name}, ${next.have} of ${next.need}` : 'You have them all'}</Text>
        </View>
        <Text style={[st.bigRowN, got > 0 && { color: P.lime }]}>{`${got}/${bs.length}`}</Text>
        <Chevron dir="e" size={16} />
      </Press>
    </View>
  );
}

// A new ID or a release day from someone you follow.
function NewsRow({ f }: { f: FeedItem }) {
  const { byId, push } = useStore();
  const t = f.track !== undefined ? byId(f.track) : null;
  if (!t) return null;
  const v = seen(t);
  const out = f.kind === 'out';
  const who = v === 'secret' ? t.label : t.artist;
  const line = out ? `${t.title} is out` : v === 'secret' ? 'A new secret ID' : `New ID: ${t.title}`;
  return (
    <Press onPress={() => push({ k: 'track', id: t.id })} sink={0.98} accessibilityRole="button" accessibilityLabel={`${who}. ${line}. Open`} style={st.newsRow}>
      <Art shape={v === 'secret' ? SECRET : shapeOf(t.id)} bg={out ? P.yellow : seenColor[v]} size={56} image={coverOf(t)} />
      <View style={{ flex: 1 }}>
        <Text style={st.newsT} numberOfLines={1}>{who}</Text>
        <Text style={T.small} numberOfLines={1}>{`${line}${f.at ? `, ${sinceName(f.at)}` : ''}`}</Text>
      </View>
      <Chevron dir="e" size={14} />
    </Press>
  );
}

// For things that happened on this phone: "just now", "12 min ago", "3 h ago", then days.
function sinceName(iso: string) {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 2) return 'just now';
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.floor(min / 60)} h ago`;
  return agoName(Math.floor(min / (24 * 60))).toLowerCase();
}

// All the badges, and how early pre-order access works.
export function BadgesPage() {
  const { s, byId } = useStore();
  const bs = badges(s.hist, s.checkins, byId);
  const got = bs.filter((b) => b.have >= b.need).length;
  return (
    <View>
      <ScreenTitle title="Badges" sub={`${got} of ${bs.length}. They come from scanning, going out and finding IDs early.`} />
      <View style={st.badgeList}>
        {bs.map((b) => {
          const done = b.have >= b.need;
          return (
            <View key={b.key} style={st.badge} accessible accessibilityLabel={`${b.name}: ${b.how}. ${done ? 'Earned' : `${b.have} of ${b.need}`}`}>
              <View style={{ flex: 1 }}>
                <Text style={[st.bigRowT, done && { color: b.color }]} numberOfLines={1}>{b.name}</Text>
                <Text style={T.small} numberOfLines={2}>{b.how}</Text>
              </View>
              {done ? <Check size={24} color={b.color} /> : (
                <View style={st.badgeDots}>
                  {Array.from({ length: b.need }, (_, i) => (
                    <View key={i} style={[st.badgeDot, i < b.have && { backgroundColor: b.color }]} />
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </View>
      <Text style={[T.small, { marginTop: 18 }]}>{`The first ${EARLY} fans to scan an ID get early pre-order access when it comes out.`}</Text>
    </View>
  );
}

export const fanStyles = StyleSheet.create({
  lead: { marginTop: 10 },
  pair: { flexDirection: 'row', gap: 8 },
  half: { flex: 1 },
});

const st = StyleSheet.create({
  ...fanStyles,
  here: { marginTop: 12, flexDirection: 'row' },
  scan: { justifyContent: 'space-between' },
  top: { minHeight: 44, justifyContent: 'center' },
  stage: { flex: 1, justifyContent: 'flex-end', alignItems: 'center' },
  fill: { position: 'absolute' },
  // The caption's glass box. The progress line runs along its bottom.
  capBox: { alignItems: 'center', minWidth: 200, paddingHorizontal: 24, paddingTop: 15, paddingBottom: 19, marginBottom: 22, borderRadius: 20 },
  cap: { fontFamily: F.xb, fontSize: 17, letterSpacing: 4, color: C.text, textAlign: 'center' },
  prog: { position: 'absolute', left: 24, right: 24, bottom: 9, height: 2, borderRadius: 1, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.14)' },
  progFill: { height: 2, backgroundColor: P.lime },
  under: { minHeight: 56, alignItems: 'center', justifyContent: 'center', paddingBottom: 8 },
  pill: { alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%', minHeight: 40, paddingLeft: 14, paddingRight: 6, borderRadius: 20, marginTop: 4 },
  pillT: { fontFamily: F.b, fontSize: 14, color: C.text, flexShrink: 1 },
  pillS: { fontFamily: F.r, fontSize: 14, color: C.sub, flexShrink: 1 },
  pillCta: { height: 28, paddingHorizontal: 12, borderRadius: 999, backgroundColor: P.lime, justifyContent: 'center', marginLeft: 2 },
  pillCtaT: { fontFamily: F.b, fontSize: 13, color: P.ink },
  dotBox: { width: 10, height: 10, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: P.green },
  dotRing: { position: 'absolute' },
  last: { flexDirection: 'row', alignItems: 'center', gap: 10, maxWidth: '100%', height: 42, paddingLeft: 8, paddingRight: 16, borderRadius: 21 },
  stop: { height: 40, paddingHorizontal: 22, borderRadius: 20, justifyContent: 'center' },
  stopT: { fontFamily: F.b, fontSize: 14, color: C.text },
  lastT: { fontFamily: F.b, fontSize: 14, color: C.text, flexShrink: 1 },
  lastK: { fontFamily: F.sb, fontSize: 13, color: C.sub },
  field: { marginHorizontal: -20, alignItems: 'center', justifyContent: 'center' },
  mark: { fontFamily: F.xb, fontSize: 84, letterSpacing: -3, color: C.text, paddingHorizontal: 24 },
  resK: { fontFamily: F.b, fontSize: 15, color: C.sub, marginTop: 10 },
  resT: { fontFamily: F.xb, fontSize: 44, lineHeight: 45, letterSpacing: -2, color: C.text, marginTop: 4 },
  resX: { fontFamily: F.r, fontSize: 16, lineHeight: 22, color: C.sub, marginTop: 14 },
  againRow: { flexDirection: 'row', gap: 8, marginTop: 24 },
  again: { flex: 1, marginTop: 0 },
  done: { marginTop: 0, paddingHorizontal: 26 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 24, marginTop: 8 },
  tileT: { fontFamily: F.b, fontSize: 17, lineHeight: 21, letterSpacing: -0.2, color: C.text, marginTop: 10 },
  tileS: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  tileDot: { width: 7, height: 7, borderRadius: 4 },
  tileK: { fontFamily: F.sb, fontSize: 13, lineHeight: 18, color: C.sub, flexShrink: 1 },
  look: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 48, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.lineHi },
  lookAt: { width: 56, fontFamily: F.xb, fontSize: 17, letterSpacing: -0.4, color: C.text },
  lookT: { flex: 1, fontFamily: F.sb, fontSize: 15, color: C.sub },
  bigRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 72, marginTop: 20, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: C.lineHi },
  bigRowNext: { marginTop: 0, borderTopWidth: 0 },
  bigRowT: { fontFamily: F.xb, fontSize: 24, lineHeight: 28, letterSpacing: -0.8, color: C.text },
  bigRowN: { fontFamily: F.xb, fontSize: 24, letterSpacing: -0.8, color: C.sub },
  newsRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 8 },
  newsT: { fontFamily: F.b, fontSize: 17, letterSpacing: -0.2, color: C.text },
  badgeList: { marginTop: 24, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.lineHi },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 78, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.lineHi },
  badgeDots: { flexDirection: 'row', gap: 6 },
  badgeDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: C.glassHi },
});
