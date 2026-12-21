import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, PanResponder, Platform, ScrollViewInstance, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { BlurView } from 'expo-blur';
import { Glass, TopEdge } from './components/Glass';
import { Logo } from './components/Logo';
import * as Haptics from 'expo-haptics';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { Arrow, Pal, Pill, Plus, Press } from './components/ui';
import { AccountBtn, AccountSheet } from './components/Account';
import { takeHello, useMe } from './auth';
import { useReduceMotion } from './components/motion';
import { HEADER_H, TABBAR_H } from './frame';
import { Track, seen, seenColor, statusColor } from './data';
import { LiveState, colorOf, evColor, useLive } from './live';
import { EventPage } from './screens/Events';
import { BadgesPage, FanIds, FanScan } from './screens/Fan';
import { CityPick, FanNights } from './screens/Nights';
import { LabDash, LabPlan, LabTrack, LabUpload, LabVault } from './screens/Label';
import { ArtistPage, IdPage, LabelPage, ReleasePage } from './screens/Pages';
import { releaseOf } from './catalog';
import { LabPromos, PromoNew, PromoPage } from './screens/Promos';
import { FanTab, LabTab, Route, State, useStore } from './store';
import { C, F, NEUTRAL, P, tone } from './theme';

type Icon = 'scan' | 'nights' | 'ids' | 'dash' | 'vault' | 'promos';
const FAN_TABS: [FanTab, string][] = [['scan', 'Scan'], ['nights', 'Nights'], ['ids', 'My IDs']];
const LAB_TABS: [LabTab, string][] = [['dash', 'Dashboard'], ['vault', 'Vault'], ['promos', 'Promos']];

const BEAT_MS = 60000 / 130;

// The color that glows behind a screen. Scanning is green; a scan result and a track page take the color of what fans see.
function screenAccent(s: State, route: Route | null, byId: (id: number | null | undefined) => Track | null) {
  if (route) {
    switch (route.k) {
      case 'track': return seenColor[seen(byId(route.id))];
      case 'artist':
      case 'label': return colorOf(route.id, route.name);
      case 'event': return evColor(route.id);
      case 'labTrack': { const t = byId(route.id); return t ? statusColor(t) : NEUTRAL; }
      case 'release': return seenColor.out;
      default: return NEUTRAL;
    }
  }
  if (s.mode === 'fan' && s.fanTab === 'scan') {
    const { phase } = s.scan;
    // Scan's own light is the dither; the glow from the top stays quiet until there is a result.
    if (phase === 'idle' || phase === 'listening') return NEUTRAL;
    if (phase === 'hit') return seenColor[seen(byId(s.scan.result))];
    if (phase === 'done' && !s.scan.quiet) return seenColor[seen(byId(s.scan.result))];
    return P.grey;
  }
  return NEUTRAL;
}

// The small title that appears in the header once the screen's big title scrolls away.
function headerTitle(s: State, route: Route | null, byId: (id: number | null | undefined) => Track | null, L: LiveState) {
  if (route) {
    switch (route.k) {
      case 'track': { const t = byId(route.id); const v = seen(t); return !t ? '' : v === 'secret' ? 'Secret ID' : v === 'none' ? 'ID' : t.title; }
      case 'artist':
      case 'label': return route.name;
      case 'event': return L.events[route.id]?.title ?? s.evs[route.id]?.name ?? '';
      case 'labTrack': return byId(route.id)?.title ?? '';
      case 'release': return releaseOf(route.u)?.t ?? '';
      case 'upload': return 'Add an ID';
      case 'promo': return 'Promo';
      case 'promoNew': return 'Send a promo';
      case 'plan': return 'Plans';
      case 'badges': return 'Badges';
    }
  }
  // Tabs show their title in the header all the time (see Shell), so no small title fades in.
  return '';
}

const tabName = (s: State) => (s.mode === 'fan'
  ? { scan: '', nights: 'Nights', ids: 'My IDs' }[s.fanTab]
  : { dash: 'Dashboard', vault: 'Vault', promos: 'Promos' }[s.labTab]);

function Page({ route }: { route: Route }) {
  const { byId } = useStore();
  switch (route.k) {
    case 'track': { const t = byId(route.id); return t ? <IdPage t={t} fresh={route.fresh} /> : null; }
    case 'artist': return <ArtistPage id={route.id} name={route.name} />;
    case 'label': return <LabelPage id={route.id} name={route.name} />;
    case 'event': return <EventPage id={route.id} />;
    case 'labTrack': { const t = byId(route.id); return t ? <LabTrack t={t} /> : null; }
    case 'release': return <ReleasePage u={route.u} />;
    case 'upload': return <LabUpload claim={route.claim} />;
    case 'promo': return <PromoPageFor id={route.id} />;
    case 'promoNew': return <PromoNew track={route.track} />;
    case 'plan': return <LabPlan />;
    case 'badges': return <BadgesPage />;
  }
}

function PromoPageFor({ id }: { id: string }) {
  const { s } = useStore();
  const p = s.promos.find((x) => x.id === id);
  return p ? <PromoPage p={p} /> : null;
}

// The app frame: glow, frosted header with the account button, the current screen, floating tab bar and toast.
export function Shell() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reduce = useReduceMotion();
  const { s, byId, route, depth, setFanTab, setLabTab, pop, push, setMode, toast } = useStore();
  const L = useLive();
  const me = useMe();

  // Just signed in or up: say hello, and open on the side the account is for.
  useEffect(() => {
    const h = takeHello();
    if (!h) return;
    if (h.mode) setMode(h.mode);
    toast(h.msg);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // An account without an artist or label profile stays on the fan side.
  useEffect(() => {
    if (s.mode === 'lab' && !me?.label) setMode('fan');
  }, [s.mode, me?.label, setMode]);
  const [acct, setAcct] = useState(false);
  const scroller = useRef<ScrollViewInstance>(null);
  const scrollY = useRef(new Animated.Value(0)).current;

  const tab = s.mode === 'fan' ? s.fanTab : s.labTab;
  const navKey = `${s.mode}-${tab}-${route ? JSON.stringify(route) : ''}`;
  const phase = s.mode === 'fan' && s.fanTab === 'scan' ? s.scan.phase : '';

  // Page transitions: a pushed page slides in from the right, going back slides in from the left,
  // a new tab fades up. With Reduce Motion on, pages only fade.
  // Scan only rises, it does not fade: Liquid Glass does not draw if it appears under a fading parent.
  const enter = useRef(new Animated.Value(1)).current;
  const fade = useRef(new Animated.Value(1)).current;
  const from = useRef(new Animated.Value(0)).current; // x offset to come in from
  const rise = useRef(new Animated.Value(0)).current; // y offset to come in from
  const drag = useRef(new Animated.Value(0)).current; // the edge swipe back
  const prev = useRef({ navKey, depth, mode: s.mode, tab });
  useLayoutEffect(() => {
    const p = prev.current;
    prev.current = { navKey, depth, mode: s.mode, tab };
    if (p.navKey === navKey) return;
    scrollY.setValue(0);
    const sameTab = p.mode === s.mode && p.tab === tab;
    const dir = sameTab && depth > p.depth ? 1 : sameTab && depth < p.depth ? -1 : 0;
    from.setValue(reduce ? 0 : dir * Math.min(60, width * 0.15));
    rise.setValue(reduce || dir !== 0 ? 0 : 12);
    enter.setValue(0);
    fade.setValue(onScan ? 1 : 0);
    drag.setValue(0);
    const t = { toValue: 1, duration: reduce ? 160 : 280, easing: Easing.out(Easing.cubic), useNativeDriver: true };
    Animated.timing(enter, t).start();
    if (!onScan) Animated.timing(fade, t).start();
  }, [navKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { scroller.current?.scrollTo({ y: 0, animated: false }); }, [phase]);

  // Swipe from the left edge to go back, like a native page.
  const canBack = useRef(false);
  canBack.current = !!route;
  const past = useRef(false); // the swipe has gone far enough to go back
  const swipe = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => canBack.current && g.x0 < 40 && g.dx > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
    onPanResponderMove: (_, g) => {
      drag.setValue(Math.max(0, g.dx));
      // A light tick when the swipe crosses the point where letting go goes back.
      const over = g.dx > width * 0.28;
      if (over !== past.current) { past.current = over; if (over) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); }
    },
    onPanResponderRelease: (_, g) => {
      past.current = false;
      if (g.dx > width * 0.28 || g.vx > 0.6) {
        Animated.timing(drag, { toValue: width, duration: 160, useNativeDriver: true }).start(() => { pop(); });
      } else {
        Animated.spring(drag, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
      }
    },
    onPanResponderTerminate: () => Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start(),
  }), [drag, pop, width]);

  // The tab bar's sliding highlight.
  const tabIdx = s.mode === 'fan' ? FAN_TABS.findIndex(([k]) => k === s.fanTab) : LAB_TABS.findIndex(([k]) => k === s.labTab);
  const tabW = (width - 28 - 2 - 12 - 4 * 2) / 3;
  const ind = useRef(new Animated.Value(tabIdx)).current;
  useEffect(() => {
    if (reduce) { ind.setValue(tabIdx); return; }
    Animated.spring(ind, { toValue: tabIdx, useNativeDriver: true, speed: 16, bounciness: 6 }).start();
  }, [tabIdx, reduce, ind]);

  const accent = screenAccent(s, route, byId);
  const onScan = s.mode === 'fan' && s.fanTab === 'scan' && !route;
  const pal = useMemo(() => ({ accent, tone: tone(accent), bg: C.bg }), [accent]);
  const title = headerTitle(s, route, byId, L);

  let body: React.ReactNode;
  if (route) body = <Page route={route} />;
  else if (s.mode === 'fan') body = { scan: <FanScan />, nights: <FanNights />, ids: <FanIds /> }[s.fanTab];
  else body = { dash: <LabDash />, vault: <LabVault />, promos: <LabPromos /> }[s.labTab];

  const headerH = insets.top + HEADER_H;
  const tabBottom = Math.max(insets.bottom - 8, 12);
  const bar = scrollY.interpolate({ inputRange: [0, 24], outputRange: [0, 1], extrapolate: 'clamp' });
  const titleIn = scrollY.interpolate({ inputRange: [50, 90], outputRange: [0, 1], extrapolate: 'clamp' });
  // translateX = from * (1 - enter) + drag; translateY = rise * (1 - enter)
  const left = Animated.subtract(1, enter);
  const tx = Animated.add(Animated.multiply(from, left), drag);
  const ty = Animated.multiply(rise, left);

  return (
    <Pal.Provider value={pal}>
      <View style={st.root}>
        <StatusBar style="light" />
        <Glow color={accent} pulse={false} />

        <Animated.View style={[st.flex, { opacity: fade, transform: [{ translateX: tx }, { translateY: ty }] }]} {...swipe.panHandlers}>
          <KeyboardAvoidingView style={st.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <Animated.ScrollView
              key={navKey}
              ref={scroller}
              style={st.flex}
              contentContainerStyle={[st.content, { paddingTop: headerH + 6, paddingBottom: tabBottom + TABBAR_H + 32 }]}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="interactive"
              scrollEventThrottle={16}
              onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
            >
              {body}
            </Animated.ScrollView>
          </KeyboardAvoidingView>
        </Animated.View>

        {/* Header: clear at the top, frosted glass once the page scrolls under it.
            Scan has no bar: the logo and the account button float as Liquid Glass over the halftone,
            and the top edge dims softly under the status bar. */}
        <View style={[st.header, { height: headerH }]} pointerEvents="box-none">
          {onScan ? (
            <TopEdge height={insets.top + 18} />
          ) : (
            <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: bar }]}>
              <BlurView intensity={45} tint="systemChromeMaterialDark" style={StyleSheet.absoluteFill} />
              <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10,10,11,0.72)' }]} />
              <View style={st.headerLine} />
            </Animated.View>
          )}
          <View style={[st.headerRow, { marginTop: insets.top }]} pointerEvents="box-none">
            {/* One header for every tab: the tab's title (the logo on Scan), its action, and the account. */}
            {route ? <BackBtn onPress={pop} /> : onScan ? <Brand /> : <Text style={st.tabTitle} accessibilityRole="header" numberOfLines={1}>{tabName(s)}</Text>}
            {!!title && (
              <Animated.Text style={[st.headerTitle, route ? st.headerTitlePage : null, { opacity: titleIn }]} numberOfLines={1} accessibilityElementsHidden importantForAccessibility="no">
                {title}
              </Animated.Text>
            )}
            {/* Detail pages show back and a title only, like a native pushed page. */}
            {!route && (
              <View style={st.headerRight}>
                {s.mode === 'fan' && s.fanTab === 'nights' && <CityPick />}
                {s.mode === 'lab' && s.labTab === 'vault' && <Pill kind="lime" label="Add ID" icon={<Plus size={12} color={P.ink} />} a11y="Add an ID" onPress={() => push({ k: 'upload', claim: false })} />}
                {s.mode === 'lab' && s.labTab === 'promos' && <Pill kind="lime" label="New" icon={<Plus size={12} color={P.ink} />} a11y="Send a promo" onPress={() => push({ k: 'promoNew' })} />}
                <AccountBtn onPress={() => setAcct(true)} />
              </View>
            )}
          </View>
        </View>

        {/* Floating Liquid Glass tab bar. The highlight slides to the picked tab. */}
        <View style={[st.tabs, { bottom: tabBottom }]} accessibilityRole="tablist">
          <Glass radius={TABBAR_H / 2} />
          <Animated.View style={[st.tabInd, { width: tabW, transform: [{ translateX: ind.interpolate({ inputRange: [0, 1], outputRange: [0, tabW + 4] }) }] }, !!route && st.tabIndUnder]} />
          {s.mode === 'fan'
            ? FAN_TABS.map(([k, l]) => <Tab key={k} icon={k} label={l} on={s.fanTab === k && !route} sel={s.fanTab === k} onPress={() => setFanTab(k)} />)
            : LAB_TABS.map(([k, l]) => <Tab key={k} icon={k} label={l} on={s.labTab === k && !route} sel={s.labTab === k} onPress={() => setLabTab(k)} />)}
        </View>

        <Toast bottom={tabBottom + TABBAR_H + 12} />
        <AccountSheet open={acct} onClose={() => setAcct(false)} />
      </View>
    </Pal.Provider>
  );
}

// A soft radial glow at the top of the screen in the screen's accent. It fades between colors,
// and breathes on the beat (130 BPM) while the mic is listening.
function Glow({ color, pulse }: { color: string; pulse: boolean }) {
  const [layers, setLayers] = useState([{ c: color, k: 0 }]);
  const fade = useRef(new Animated.Value(1)).current;
  const beat = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const top = layers[layers.length - 1];
    if (top.c === color) return;
    setLayers([top, { c: color, k: top.k + 1 }]);
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 520, easing: Easing.out(Easing.quad), useNativeDriver: true })
      .start(({ finished }) => { if (finished) setLayers((l) => [l[l.length - 1]]); });
  }, [color]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!pulse) { beat.stopAnimation(); beat.setValue(1); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(beat, { toValue: 0.62, duration: BEAT_MS * 0.85, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(beat, { toValue: 1, duration: BEAT_MS * 0.15, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulse, beat]);

  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: beat }]}>
      {layers.map((l, i) => (
        <Animated.View key={l.k} style={[StyleSheet.absoluteFill, layers.length > 1 && i === layers.length - 1 && { opacity: fade }]}>
          <GlowLayer color={l.c} />
        </Animated.View>
      ))}
    </Animated.View>
  );
}

function GlowLayer({ color }: { color: string }) {
  const { width, height } = useWindowDimensions();
  const id = `g${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const r = Math.max(width * 1.1, height * 0.62);
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id={id} cx={width * 0.5} cy={-height * 0.06} r={r} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={color} stopOpacity={0.5} />
          <Stop offset="0.45" stopColor={color} stopOpacity={0.16} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id={`${id}b`} cx={width * 0.1} cy={height * 1.02} r={width * 0.9} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={color} stopOpacity={0.12} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={width} height={height} fill={C.bg} />
      <Rect width={width} height={height} fill={`url(#${id})`} />
      <Rect width={width} height={height} fill={`url(#${id}b)`} />
    </Svg>
  );
}

function Brand() {
  return (
    <View style={st.brand} accessible accessibilityRole="header" accessibilityLabel="Dubplate">
      <Glass radius={20} />
      <Logo size={22} />
      <Text style={st.brandT}>Dubplate</Text>
    </View>
  );
}


function BackBtn({ onPress }: { onPress: () => void }) {
  return (
    <Press onPress={onPress} haptic accessibilityRole="button" accessibilityLabel="Back" hitSlop={10} style={st.back}>
      <Arrow dir="w" size={18} />
    </Press>
  );
}

// on: this tab's own screen is showing. sel: a page opened from this tab is showing.
function Tab({ icon, label, on, sel, onPress }: { icon: Icon; label: string; on: boolean; sel: boolean; onPress: () => void }) {
  const color = sel ? P.lime : C.sub;
  const reduce = useReduceMotion();
  // The icon pops a little when its tab is picked.
  const pop = useRef(new Animated.Value(1)).current;
  const was = useRef(sel);
  useEffect(() => {
    if (sel && !was.current && !reduce) { pop.setValue(0.78); Animated.spring(pop, { toValue: 1, useNativeDriver: true, speed: 14, bounciness: 14 }).start(); }
    was.current = sel;
  }, [sel, reduce, pop]);
  void on;
  return (
    <Press
      onPress={() => { Haptics.selectionAsync().catch(() => {}); onPress(); }}
      sink={0.92}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: sel }}
      style={st.tab}
    >
      <Animated.View style={{ transform: [{ scale: pop }] }}><TabIcon name={icon} color={color} filled={sel} /></Animated.View>
      <Text style={[st.tabT, { color }]} numberOfLines={1}>{label}</Text>
    </Press>
  );
}

// Line icons drawn for Dubplate. A selected tab's icon fills in.
function TabIcon({ name, color, filled }: { name: Icon; color: string; filled: boolean }) {
  const sw = 1.9;
  const common = { stroke: color, strokeWidth: sw, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  const fill = filled ? color : 'none';
  // Scan is the app's mark, the dot sphere: its dots grow a little when the tab is picked (never touching).
  if (name === 'scan') return <Logo size={24} color={color} weight={filled ? 0.94 : 0.8} />;
  let g: React.ReactNode;
  switch (name) {
    case 'nights': // a crescent moon and a star
      g = <>
        <Path d="M19 14.6A7.6 7.6 0 0 1 9.4 5a7.6 7.6 0 1 0 9.6 9.6z" fill={fill} {...common} />
        <Path d="M16.5 3.5v3M15 5h3" fill="none" {...common} />
      </>;
      break;
    case 'ids':
      g = <Path d="M6.5 3.5h11v17l-5.5-3.8-5.5 3.8z" fill={fill} {...common} />;
      break;
    case 'dash':
      g = <Path d="M5 20v-7M12 20V5M19 20v-10" fill="none" {...common} strokeWidth={filled ? 3.2 : sw} />;
      break;
    case 'vault':
      g = <>
        <Rect x={4.5} y={10.5} width={15} height={10} rx={2.5} fill={fill} {...common} />
        <Path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" fill="none" {...common} />
      </>;
      break;
    case 'promos':
      g = <Path d="M20.5 3.5 3.5 10.5l7 2.6 2.6 7.4zM10.5 13.1l10-9.6" fill={fill} {...common} />;
      break;
  }
  return <Svg width={24} height={24} viewBox="0 0 24 24">{g}</Svg>;
}

function Toast({ bottom }: { bottom: number }) {
  const { toastMsg } = useStore();
  const o = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!toastMsg.key) return;
    Animated.spring(o, { toValue: 1, useNativeDriver: true, speed: 18, bounciness: 6 }).start();
    const t = setTimeout(() => Animated.timing(o, { toValue: 0, duration: 220, useNativeDriver: true }).start(), 3000);
    return () => clearTimeout(t);
  }, [toastMsg.key, o]);
  // Screen readers hear the message through announceForAccessibility in the store.
  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[st.toast, { bottom, opacity: o, transform: [{ translateY: o.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }, { scale: o.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }] }]}
    >
      <BlurView intensity={60} tint="systemThickMaterialDark" style={StyleSheet.absoluteFill} />
      <View style={st.toastRow}>
        <View style={st.toastDot} />
        <Text style={st.toastT}>{toastMsg.msg}</Text>
      </View>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  flex: { flex: 1 },
  content: { paddingHorizontal: 20 },
  header: { position: 'absolute', top: 0, left: 0, right: 0 },
  headerLine: { position: 'absolute', left: 0, right: 0, bottom: 0, height: StyleSheet.hairlineWidth, backgroundColor: C.lineHi },
  headerRow: { height: HEADER_H, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  headerTitle: { position: 'absolute', left: 140, right: 140, textAlign: 'center', fontFamily: F.b, fontSize: 16, color: C.text },
  headerTitlePage: { left: 64, right: 64 },
  // On Scan the logo floats on a Liquid Glass capsule.
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 40, paddingLeft: 10, paddingRight: 14, borderRadius: 20 },
  brandT: { fontFamily: F.xb, fontSize: 18, letterSpacing: -0.5, color: C.text },
  back: { width: 38, height: 38, borderRadius: 19, backgroundColor: C.glassHi, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  tabs: {
    position: 'absolute', left: 14, right: 14, height: TABBAR_H, borderRadius: TABBAR_H / 2,
    flexDirection: 'row', padding: 6, gap: 4,
  },
  tab: { flex: 1, borderRadius: (TABBAR_H - 12) / 2, alignItems: 'center', justifyContent: 'center', gap: 2 },
  tabInd: { position: 'absolute', left: 6, top: 6, height: TABBAR_H - 14, borderRadius: (TABBAR_H - 14) / 2, backgroundColor: C.glassHi },
  tabIndUnder: { backgroundColor: C.glass },
  tabTitle: { fontFamily: F.xb, fontSize: 28, letterSpacing: -0.9, color: C.text, flexShrink: 1 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tabT: { fontFamily: F.sb, fontSize: 11, letterSpacing: 0.1 },
  toast: { position: 'absolute', left: 16, right: 16, borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: C.lineHi, backgroundColor: 'rgba(24,24,27,0.6)' },
  toastRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 16 },
  toastDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: P.lime },
  toastT: { flex: 1, fontFamily: F.sb, fontSize: 14, lineHeight: 19, color: C.text },
});
