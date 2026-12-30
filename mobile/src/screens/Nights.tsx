import React, { useEffect, useState } from 'react';
import { ActionSheetIOS, ActivityIndicator, Alert, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Avatar, Chevron, Chips, Pill, Plus, Press, TextBtn, WhereArrow } from '../components/ui';
import { dateName, dayOffset, plural, tonightKey } from '../data';
import { eventItems, followedNights, suggestions } from '../derive';
import { CITIES, Ev, cityEvents, colorOf, distanceTo, faceOf, followMe, labelByName, nearness, refreshCity, setCity, updatedName, useLive } from '../live';
import { kmName, locate, useWhere } from '../where';
import { useStore } from '../store';
import { C, F, P, T } from '../theme';
import { EventRow, LiveCard, PosterCard } from './Events';
import { useArtistRoute, useLabelRoute } from './Pages';

type Filter = 'all' | 'following' | 'weekend';

// The weekend coming up: Friday to Sunday, from tonight until Sunday.
const dow = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();
function isWeekend(date: string) {
  const off = dayOffset(date);
  const toSunday = (7 - dow(tonightKey())) % 7;
  return off >= 0 && off <= toSunday && [5, 6, 0].includes(dow(date));
}

const lineupLine = (e: Ev) => {
  const names = e.artists.slice(0, 3).map((a) => a.name).join(', ');
  return e.artists.length > 3 ? `${names}, +${e.artists.length - 3}` : names;
};

// Nights in Yerevan or Tbilisi from Resident Advisor, the night you're at, and nights of who you follow.
export function FanNights() {
  const { s } = useStore();
  const L = useLive();
  const [filter, setFilter] = useState<Filter>('all');
  const [allSoon, setAllSoon] = useState(false);
  const [allPast, setAllPast] = useState(false);
  const loaded = !!L.byCity[L.city];
  // Nights opens on the nights near you. The first time, the iPhone asks if Dubplate may use your location.
  const w = useWhere();
  const { near, far } = nearness(L, w);
  useEffect(() => { if (L.auto !== false) locate(true); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const dist = (e: Ev) => (near ? distanceTo(e, w) : undefined);
  const snap = s.here ? s.evs[s.here] : undefined;
  const here: Ev | undefined = s.here
    ? L.events[s.here] ?? (snap && { id: snap.id, title: snap.name, venue: snap.venue, city: snap.city, date: snap.date, artists: [] })
    : undefined;

  const followed = followedNights(L, s.follows);
  const whoOf = new Map(followed.map((f) => [f.e.id, f.who]));
  const base = filter === 'following' ? followed.map((f) => f.e) : cityEvents(L, L.city);
  const list = filter === 'weekend' ? base.filter((e) => isWeekend(e.date)) : base;
  // Tonight, nearest first when you're in the city.
  const tonight = list.filter((e) => dayOffset(e.date) === 0 && e.id !== s.here)
    .sort((a, b) => (dist(a) ?? 1e9) - (dist(b) ?? 1e9));
  const soon = list.filter((e) => dayOffset(e.date) > 0);
  const past = filter === 'all' ? list.filter((e) => dayOffset(e.date) < 0).reverse() : [];
  const subOf = (e: Ev) => (filter === 'following'
    ? `${whoOf.get(e.id)} - ${e.venue}, ${e.city}`
    : [e.venue, lineupLine(e)].filter(Boolean).join(' - '));
  // The nights shown as posters: everything on tonight, or the next three with a flyer.
  const posters = tonight.length ? tonight : soon.filter((e) => e.flyer).slice(0, 3);
  const [lead, ...rest] = posters;
  const pairs = rest.length % 2 ? rest.slice(0, -1) : rest; // two in a row, so a lone one goes to the list
  const shown = new Set([lead, ...pairs].filter(Boolean).map((e) => e.id));
  const later = [...tonight, ...soon].filter((e) => !shown.has(e.id));
  const kickLine = (e: Ev, d?: number) => [dayOffset(e.date) === 0 ? 'Tonight' : dateName(e.date), e.venue, d !== undefined ? kmName(d) : ''].filter(Boolean).join(', ');
  const nothing = !tonight.length && !soon.length && !past.length;

  return (
    <View>
      <Chips items={[['all', near ? 'Near you' : 'All'], ['following', 'Following'], ['weekend', 'Weekend']]} value={filter} onChange={setFilter} />
      <Status loaded={loaded} />
      {far && filter !== 'following' && (
        <Text style={[T.small, st.far]}>{`You're ${kmName(far.km)} from ${far.city}. Dubplate covers Yerevan and Tbilisi for now.`}</Text>
      )}

      {here && <LiveCard e={here} />}
      {filter === 'following' && <Following />}

      {/* Tonight as posters: the first one big, the rest two in a row. With nothing on tonight, the next night leads. */}
      {lead && <PosterCard e={lead} big kick={kickLine(lead, dist(lead))} />}
      {pairs.length > 0 && (
        <View style={st.grid}>
          {pairs.map((e) => <PosterCard key={e.id} e={e} kick={kickLine(e, dist(e))} />)}
        </View>
      )}

      {later.length > 0 && (
        <>
          <Text style={T.lbl} accessibilityRole="header">Coming up</Text>
          {(allSoon ? later : later.slice(0, 10)).map((e) => <EventRow key={e.id} e={e} sub={subOf(e)} />)}
          {later.length > 10 && <TextBtn label={allSoon ? 'Show fewer' : `Show all ${later.length}`} onPress={() => setAllSoon(!allSoon)} />}
        </>
      )}

      {past.length > 0 && (
        <>
          <Text style={T.lbl} accessibilityRole="header">Last two weeks</Text>
          {(allPast ? past : past.slice(0, 5)).map((e) => {
            const n = new Set(eventItems(e.id, s.heard).map((i) => i.id)).size;
            return <EventRow key={e.id} e={e} sub={e.venue} badge={n ? `${plural(n, 'ID')} you scanned` : undefined} />;
          })}
          {past.length > 5 && <TextBtn label={allPast ? 'Show fewer' : `Show all ${past.length}`} onPress={() => setAllPast(!allPast)} />}
        </>
      )}

      {nothing && (loaded || filter === 'following') && (
        <Text style={T.empty}>
          {filter === 'following'
            ? (s.follows.length ? 'No nights coming up with who you follow.' : 'Follow artists and labels to see their nights here.')
            : filter === 'weekend' ? `Nothing listed in ${L.city} this weekend.` : `Nothing listed in ${L.city} yet.`}
        </Text>
      )}

      {filter === 'following' && <Suggestions title={s.follows.length ? 'More to follow' : 'Artists and labels'} />}
      <Text style={[T.small, st.src]}>{`Nights from Resident Advisor. ${updatedName(L.byCity[L.city]?.at)}`}</Text>
    </View>
  );
}

// Which city's nights: a menu on iPhone. It sits in the header on Nights.
// "Near me" follows your location (the default); picking a city stays on that city.
export function CityPick() {
  const L = useLive();
  const w = useWhere();
  const { near } = nearness(L, w);
  const nearMe = () => {
    if (w.status === 'denied') {
      Alert.alert('Location is off for Dubplate', 'Turn it on in Settings to see the nights near you.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Settings', onPress: () => { Linking.openSettings().catch(() => {}); } },
      ]);
      return;
    }
    followMe();
  };
  const open = () => {
    if (Platform.OS === 'ios') {
      const options = ['Near me', ...CITIES, 'Cancel'];
      ActionSheetIOS.showActionSheetWithOptions(
        { title: 'Nights in', options, cancelButtonIndex: options.length - 1, userInterfaceStyle: 'dark' },
        (i) => { if (i === 0) nearMe(); else if (i <= CITIES.length) setCity(CITIES[i - 1]); },
      );
    } else {
      setCity(CITIES[(CITIES.indexOf(L.city) + 1) % CITIES.length]);
    }
  };
  return (
    <Press onPress={open} haptic sink={0.95} hitSlop={6} accessibilityRole="button" accessibilityLabel={`City: ${L.city}${near ? ', near you' : ''}. Change city`} style={st.city}>
      <Text style={st.cityT}>{L.city}</Text>
      {near ? <WhereArrow size={13} /> : null}
      <Chevron size={18} />
    </Press>
  );
}

function Status({ loaded }: { loaded: boolean }) {
  const L = useLive();
  if (!loaded && L.busy > 0) {
    return (
      <View style={st.status}>
        <ActivityIndicator color={C.sub} />
        <Text style={T.small}>{`Loading ${L.city} nights from Resident Advisor`}</Text>
      </View>
    );
  }
  if (L.error) {
    return (
      <View style={st.status}>
        <Text style={[T.small, { flex: 1 }]}>{loaded ? `${L.error} Showing the nights saved on this phone.` : L.error}</Text>
        <TextBtn label="Try again" onPress={() => refreshCity(L.city, true)} />
      </View>
    );
  }
  return null;
}

// Who you follow, as a row of avatars you can scroll sideways.
function Following() {
  const { s, push } = useStore();
  const L = useLive();
  const artistRoute = useArtistRoute();
  const labelRoute = useLabelRoute();
  if (!s.follows.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.fRow} contentContainerStyle={st.fIn}>
      {s.follows.map((k) => {
        const [kind, name] = [k.slice(0, 1), k.slice(2)];
        const route = kind === 'a' ? artistRoute(name) : labelRoute(name);
        const image = kind === 'a' ? faceOf(L, name) : labelByName(L, name)?.image;
        return (
          <Press key={k} onPress={() => push(route)} sink={0.95} accessibilityRole="button" accessibilityLabel={`${name}, open page`} style={st.fItem}>
            <Avatar name={name} color={colorOf(route.id, name)} size={56} image={image} />
            <Text style={st.fName} numberOfLines={2}>{name}</Text>
          </Press>
        );
      })}
    </ScrollView>
  );
}

// The label, its roster and artists playing soon in the selected city, from Resident Advisor.
function Suggestions({ title }: { title: string }) {
  const { s, follow, push } = useStore();
  const L = useLive();
  const list = suggestions(L, s.follows);
  if (!list.length) return null;
  return (
    <>
      <Text style={T.lbl} accessibilityRole="header">{title}</Text>
      {list.map((x) => (
        <View key={`${x.kind}${x.name}`} style={st.sug}>
          <Pressable
            style={st.sugMid}
            onPress={() => push(x.kind === 'a' ? { k: 'artist', id: x.id, name: x.name } : { k: 'label', id: x.id, name: x.name })}
            accessibilityRole="button"
            accessibilityLabel={`${x.name}, ${x.sub}. Open page.`}
          >
            <Avatar name={x.name} color={colorOf(x.id, x.name)} image={x.image} />
            <View style={{ flex: 1 }}>
              <Text style={st.sugT} numberOfLines={1}>{x.name}</Text>
              <Text style={T.small} numberOfLines={1}>{x.sub}</Text>
            </View>
          </Pressable>
          <Pill kind="glass" label="Follow" icon={<Plus size={12} color={P.lime} />} a11y={`Follow ${x.name}`} onPress={() => follow(x.kind, x.name)} />
        </View>
      ))}
    </>
  );
}

const st = StyleSheet.create({
  far: { marginTop: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 },
  city: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44 },
  cityT: { fontFamily: F.xb, fontSize: 34, letterSpacing: -1.4, color: C.text },
  status: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  src: { textAlign: 'center', marginTop: 28 },
  fRow: { marginHorizontal: -20, marginTop: 18, marginBottom: 2 },
  fIn: { paddingHorizontal: 20, gap: 14 },
  fItem: { width: 72, alignItems: 'center', gap: 6 },
  fName: { fontFamily: F.sb, fontSize: 12, lineHeight: 15, color: C.sub, textAlign: 'center' },
  sug: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  sugMid: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  sugT: { fontFamily: F.b, fontSize: 17, letterSpacing: -0.2, color: C.text },
});
