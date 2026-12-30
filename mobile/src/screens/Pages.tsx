import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { RouteMap } from '../components/RouteMap';
import { DotHero, Fade, PhotoDots, SECRET, seedOf } from '../components/Dots';
import { Glass } from '../components/Glass';
import { Logo } from '../components/Logo';
import { useFrame } from '../frame';
import { Art, Avatar, Btn, Check, Fact, IconBtn, Pill, Plus, Press, Row, ShareIcon, Stats, Tag, TextBtn } from '../components/ui';
import { LABEL, Track, coverOf, dateName, plural, seen, seenColor, shapeOf, spotifyApp, spotifyWeb } from '../data';
import { Ev, LABEL_ID, colorOf, eventsOf, faceOf, findArtist, labelByName, loadArtist, loadLabel, raUrl, useLive } from '../live';
import { earlyRank } from '../rewards';
import { useStore } from '../store';
import { C, F, P, T, tone } from '../theme';
import { EventRow } from './Events';
import { JoinBtn, pitchLine } from './Fan';
import { CATALOG_LABEL, RELEASES, type Release, artistsOf, catalogByArtist, lengthOf, minutes, releaseByUrl, releaseCover, releaseDate, releaseOf, releaseTracks, releaseUrl, spotifyAlbumUrl, spotifyTrackUrl, yearOf } from '../catalog';

// Routes to an artist or label we may know only by name. Their pages look the RA id up when it is missing.
export function useArtistRoute() {
  const L = useLive();
  return (name: string) => ({ k: 'artist' as const, id: L.names[name.toLowerCase().trim()] ?? '', name });
}
export function useLabelRoute() {
  const L = useLive();
  return (name: string) => ({ k: 'label' as const, id: name === LABEL ? LABEL_ID : labelByName(L, name)?.id ?? '', name });
}

// IDs a fan can see, as rows. Hidden tracks are left out; protected ones show as secret IDs.
// Released tracks from the catalog show their cover and release. limit: rows shown before "Show all".
function IdRows({ tracks, limit, artist }: { tracks: Track[]; limit?: number; artist?: string }) {
  const { push } = useStore();
  const [all, setAll] = useState(false);
  const list = tracks.filter((t) => seen(t) !== 'none');
  if (!list.length) return <Text style={T.sub}>No IDs in the vault yet.</Text>;
  const shown = limit && !all ? list.slice(0, limit) : list;
  return (
    <>
      {shown.map((t) => {
        const v = seen(t);
        const title = v === 'secret' ? 'Secret ID' : t.title;
        const by = artist && t.artist.toLowerCase() !== artist.toLowerCase() ? `${t.artist} - ` : '';
        const sub = t.release ? `${by}${t.release.title}, ${yearOf(t.release.date)}`
          : v === 'out' ? 'Out now' : v === 'secret' ? `Protected - ${t.label}` : `Unreleased - ${plural(t.scans, 'scan')}`;
        return (
          <Row
            key={t.id}
            title={title}
            sub={sub}
            a11y={`${title}, ${sub}`}
            onPress={() => push({ k: 'track', id: t.id })}
            art={<Art shape={v === 'secret' ? SECRET : shapeOf(t.id)} bg={seenColor[v]} size={56} image={coverOf(t)} />}
          />
        );
      })}
      {shown.length < list.length && <TextBtn label={`Show all ${list.length}`} onPress={() => setAll(true)} />}
    </>
  );
}

// The label's releases as a row of covers, newest first. Each opens its release page.
function Covers({ list }: { list: Release[] }) {
  const { push } = useStore();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.faces} contentContainerStyle={st.facesIn}>
      {list.map((r) => (
        <Press key={r.u} onPress={() => push({ k: 'release', u: r.u })} sink={0.95} accessibilityRole="button" accessibilityLabel={`${r.t} by ${r.a}, ${yearOf(r.d)}. Open release`} style={st.cover}>
          <Art shape={0} bg={P.yellow} size={156} radius={22} image={releaseCover(r, true)} />
          <Text style={st.coverT} numberOfLines={1}>{r.t}</Text>
          <Text style={st.coverS} numberOfLines={1}>{`${r.a}, ${yearOf(r.d)}`}</Text>
        </Press>
      ))}
    </ScrollView>
  );
}

function Nights({ list, empty }: { list: Ev[]; empty: string }) {
  if (!list.length) return <Text style={T.sub}>{empty}</Text>;
  return <View>{list.map((e) => <EventRow key={e.id} e={e} sub={`${e.venue}, ${e.city}`} />)}</View>;
}

// A small Follow pill for rows: it pops and turns into "Following".
function FollowPill({ kind, name }: { kind: 'a' | 'l'; name: string }) {
  const { follow, following } = useStore();
  const on = following(kind, name);
  return (
    <Pill
      kind="glass"
      label={on ? 'Following' : 'Follow'}
      icon={on ? <Check size={12} color={P.lime} /> : <Plus size={12} color={P.lime} />}
      a11y={on ? `Following ${name}. Tap to unfollow` : `Follow ${name}`}
      onPress={() => follow(kind, name)}
    />
  );
}

function FollowBtn({ kind, name }: { kind: 'a' | 'l'; name: string }) {
  const { follow, following } = useStore();
  const on = following(kind, name);
  return (
    <Btn
      kind={on ? 'white' : 'ink'}
      icon={on ? <Check size={18} /> : undefined}
      label={on ? 'Following' : `Follow ${name}`}
      hint={on ? 'Tap to unfollow' : 'New IDs, drops and gigs show up in your feed'}
      onPress={() => follow(kind, name)}
    />
  );
}

// The top of a page: a picture from edge to edge that melts into the page, with a big title on it.
export function Hero({ picture, height, kicker, color, title, lines }: { picture: React.ReactNode; height: number; kicker?: string; color: string; title: string; lines?: React.ReactNode }) {
  return (
    <View>
      <View style={{ height, marginHorizontal: -20 }}>{picture}<Fade from={0.4} solid={0.88} /></View>
      <View style={st.head}>
        {kicker ? <Text style={[st.kick, { color }]}>{kicker}</Text> : null}
        <Text style={[st.big, title.length > 16 && st.bigLong]} accessibilityRole="header" numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.6}>{title}</Text>
        {lines}
      </View>
    </View>
  );
}

// A cover from edge to edge, or the track's own shape in dots when there is none.
function Cover({ image, seed, color, height }: { image?: string; seed: number; color: string; height: number }) {
  const { width, headerH } = useFrame();
  const [broken, setBroken] = useState(false);
  if (image && !broken) {
    return <Image source={{ uri: image }} onError={() => setBroken(true)} resizeMode="cover" style={{ width, height }} accessibilityIgnoresInvertColors accessibilityElementsHidden importantForAccessibility="no" />;
  }
  return <DotHero seed={seed} color={color} width={width} height={height} midY={headerH + width * 0.37} radius={width * 0.38} />;
}

// The top of an artist or label page: their photo printed in dots of their color, the name, the city, follow, the bio.
function ProfileHead({ kind, name, sub, color, bio, image }: { kind: 'a' | 'l'; name: string; sub: string; color: string; bio?: string; image?: string }) {
  const { width } = useFrame();
  const [more, setMore] = useState(false);
  const h = Math.round(width * 1.12);
  const c = color.length === 7 && color !== C.bg ? color : P.white;
  return (
    <View>
      <Hero
        height={h}
        picture={<PhotoDots uri={image} color={c} width={width} height={h} seed={seedOf(name)} />}
        color={tone(c)}
        title={name}
        lines={sub ? <Text style={st.by}>{sub}</Text> : null}
      />
      <View style={{ marginTop: 10 }}><FollowBtn kind={kind} name={name} /></View>
      {!!bio && <Text style={st.bio} numberOfLines={more ? undefined : 4}>{bio}</Text>}
      {!!bio && bio.length > 190 && <TextBtn label={more ? 'Show less' : 'Read more'} onPress={() => setMore(!more)} />}
    </View>
  );
}

// Where the data on a page comes from, whether it is loading, and a link to the source.
function Source({ path, loading, error }: { path?: string; loading: boolean; error: string }) {
  return (
    <View style={st.source}>
      {loading ? <ActivityIndicator color={C.sub} /> : null}
      <Text style={[T.small, { textAlign: 'center' }]}>{error || (loading ? 'Loading from Resident Advisor' : 'Live from Resident Advisor')}</Text>
      {path ? <TextBtn label="Open on Resident Advisor" onPress={() => { Linking.openURL(raUrl(path)).catch(() => {}); }} /> : null}
    </View>
  );
}

// Faces in a row you can scroll sideways: related artists, a roster.
function Faces({ list, onOpen }: { list: { id: string; name: string; image?: string }[]; onOpen: (x: { id: string; name: string }) => void }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={st.faces} contentContainerStyle={st.facesIn}>
      {list.map((x) => (
        <Press key={x.id} onPress={() => onOpen(x)} sink={0.95} accessibilityRole="button" accessibilityLabel={`${x.name}, open page`} style={st.face}>
          <Avatar name={x.name} color={colorOf(x.id, x.name)} size={56} image={x.image} />
          <Text style={st.faceT} numberOfLines={1}>{x.name}</Text>
        </Press>
      ))}
    </ScrollView>
  );
}

export function ArtistPage({ id, name }: { id: string; name: string }) {
  const { s, push } = useStore();
  const L = useLive();
  const labelRoute = useLabelRoute();
  const [rid, setRid] = useState(id || L.names[name.toLowerCase().trim()] || '');
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    if (rid) { loadArtist(rid); return; }
    let live = true;
    findArtist(name).then((x) => { if (!live) return; if (x) setRid(x); else setMissing(true); });
    return () => { live = false; };
  }, [rid, name]);

  const a = rid ? L.people[rid] : undefined;
  const shown = a?.name ?? name;
  const color = colorOf(rid, shown);
  // A protected ID never shows on its artist's page: that would give away who made it.
  const tracks = s.tracks.filter((t) => t.artist.toLowerCase() === shown.toLowerCase() && seen(t) !== 'secret' && !t.release);
  const ids = tracks.filter((t) => seen(t) !== 'none').length;
  const released = catalogByArtist(shown);
  const next = eventsOf(L, a?.next ?? []);
  const past = eventsOf(L, a?.past ?? []);
  const onLabel = L.labels[LABEL_ID]?.roster.some((r) => r.id === rid) || shown === 'Förm';
  const labels = [...(onLabel ? [{ id: LABEL_ID, name: LABEL }] : []), ...(a?.labels ?? []).filter((l) => l.id !== LABEL_ID)];
  const sub = [a?.country, labels[0]?.name].filter(Boolean).join(' - ') || (missing ? 'Not on Resident Advisor' : '');
  const loading = !a && !missing;

  return (
    <View>
      <ProfileHead kind="a" name={shown} sub={sub} color={color} bio={a?.bio} image={a?.image} />
      <Stats items={[[a ? a.followers : '-', 'RA followers'], [ids, 'IDs'], [a ? next.length : '-', 'Coming up']]} />
      {(ids > 0 || !released.length) && <Text style={T.lbl} accessibilityRole="header">IDs</Text>}
      {(ids > 0 || !released.length) && <IdRows tracks={tracks} />}
      {released.length > 0 && <Text style={T.lbl} accessibilityRole="header">{`Released, ${released.length}`}</Text>}
      {released.length > 0 && <IdRows tracks={released} limit={6} artist={shown} />}
      {a && (
        <>
          <Text style={T.lbl} accessibilityRole="header">Coming up</Text>
          <Nights list={next} empty="No gigs listed on Resident Advisor." />
          {past.length > 0 && <Text style={T.lbl} accessibilityRole="header">Recent nights</Text>}
          {past.length > 0 && <Nights list={past} empty="" />}
          {labels.length > 0 && <Text style={T.lbl} accessibilityRole="header">Labels</Text>}
          {labels.map((l) => (
            <Row key={l.id} title={l.name} a11y={`${l.name}. Open label.`} onPress={() => push({ ...labelRoute(l.name), id: l.id })}
              art={<Avatar name={l.name} color={colorOf(l.id, l.name)} image={L.labels[l.id]?.image} />} />
          ))}
          {a.related.length > 0 && <Text style={T.lbl} accessibilityRole="header">Plays with</Text>}
          {a.related.length > 0 && <Faces list={a.related} onOpen={(x) => push({ k: 'artist', id: x.id, name: x.name })} />}
        </>
      )}
      <Source path={a?.url} loading={loading && L.busy > 0} error={!a && !missing ? L.error : ''} />
    </View>
  );
}

export function LabelPage({ id, name }: { id: string; name: string }) {
  const { s, push } = useStore();
  const L = useLive();
  const lid = id || (name === LABEL ? LABEL_ID : labelByName(L, name)?.id ?? '');
  useEffect(() => { if (lid) loadLabel(lid); }, [lid]);
  const l = lid ? L.labels[lid] : undefined;
  const shown = l?.name ?? name;
  const color = colorOf(lid, shown);
  const tracks = s.tracks.filter((t) => t.label === shown && !t.release);
  const releases = shown === CATALOG_LABEL ? RELEASES : [];
  const roster = (l?.roster ?? []).slice().sort((a, b) => (b.followers ?? 0) - (a.followers ?? 0));
  const next = eventsOf(L, l?.next ?? []);
  const past = eventsOf(L, l?.past ?? []);
  const sub = [l ? `Label - ${l.city || 'Yerevan'}` : 'Label', l?.since ? `since ${l.since}` : ''].filter(Boolean).join(', ');

  return (
    <View>
      <ProfileHead kind="l" name={shown} sub={sub} color={color} bio={l?.bio} image={l?.image} />
      <Stats items={[[l ? l.followers : '-', 'RA followers'], [tracks.filter((t) => seen(t) !== 'none').length, 'IDs'], [l ? roster.length : '-', 'Artists']]} />
      <Text style={T.lbl} accessibilityRole="header">IDs</Text>
      <IdRows tracks={tracks} />
      {releases.length > 0 && <Text style={T.lbl} accessibilityRole="header">{`Releases, ${releases.length}`}</Text>}
      {releases.length > 0 && <Covers list={releases} />}
      {l && (
        <>
          {roster.length > 0 && <Text style={T.lbl} accessibilityRole="header">{`Artists, ${roster.length}`}</Text>}
          {roster.slice(0, 12).map((a) => (
            <Row
              key={a.id}
              title={a.name}
              sub={a.followers ? `${a.followers.toLocaleString('en-US')} RA followers` : undefined}
              a11y={`${a.name}. Open artist.`}
              onPress={() => push({ k: 'artist', id: a.id, name: a.name })}
              art={<Avatar name={a.name} color={colorOf(a.id, a.name)} image={a.image} />}
              />
          ))}
          {roster.length > 12 && <Faces list={roster.slice(12)} onOpen={(x) => push({ k: 'artist', id: x.id, name: x.name })} />}
          {(next.length > 0 || past.length > 0) && <Text style={T.lbl} accessibilityRole="header">Their nights</Text>}
          {next.length > 0 && <Nights list={next} empty="" />}
          {past.length > 0 && <View style={{ marginTop: next.length ? 10 : 0 }}><Nights list={past} empty="" /></View>}
        </>
      )}
      <Source path={lid ? `/labels/${lid}` : undefined} loading={!l && L.busy > 0} error={!l ? L.error : ''} />
    </View>
  );
}

// The picture and the words of a track on its page, its dock and its share button.
function useShareText(t: Track) {
  const v = seen(t);
  const rel = t.release;
  return rel
    ? `"${t.title}" by ${t.artist} is out on ${t.label}. Found it with Dubplate. ${rel.url}`
    : v === 'out'
    ? `"${t.title}" by ${t.artist} is out now. Found it with Dubplate.`
    : v === 'secret' ? `I caught a secret ID from ${t.label} with Dubplate.` : `I'm waiting for "${t.title}" by ${t.artist}, an unreleased ID I found with Dubplate.`;
}

// Share, top right on an ID's page.
export function IdShare({ t }: { t: Track }) {
  const { share } = useStore();
  const text = useShareText(t);
  return (
    <Press glass haptic onPress={() => share(text)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Share" style={st.share}>
      <Glass radius={21} />
      <ShareIcon size={20} />
    </Press>
  );
}

// The dock at the bottom of an ID's page: its one main button, and Scan again when you come from a scan.
export function IdDock({ t, fresh }: { t: Track; fresh?: number }) {
  const { pop, scan } = useStore();
  const out = seen(t) === 'out';
  const rel = t.release;
  const open = (url: string) => { Linking.openURL(url).catch(() => {}); };
  return (
    <>
      {fresh !== undefined && (
        <Press glass haptic sink={0.92} onPress={() => { pop(); scan(); }} accessibilityRole="button" accessibilityLabel="Scan again" style={st.dockScan}>
          <Logo size={28} />
        </Press>
      )}
      {rel
        ? <Btn style={st.dockBtn} label="Listen on Bandcamp" hint="Opens the release on Bandcamp" onPress={() => open(rel.url)} />
        : t.ext
        ? <Btn style={st.dockBtn} label="Find it on Spotify" hint="Opens a Spotify search" onPress={() => findOnSpotify(`${t.artist} ${t.title}`)} />
        : out
        ? <Btn style={st.dockBtn} label="Find it on Bandcamp" hint="Opens a Bandcamp search" onPress={() => open(`https://bandcamp.com/search?q=${encodeURIComponent(`${t.artist} ${t.title}`)}`)} />
        : <JoinBtn t={t} style={st.dockBtn} />}
    </>
  );
}

// The one page for an ID: its cover or its shape in dots, the title, then an index of what we know.
// After a scan (fresh) the dock also has Scan again. Back goes to wherever it was opened from.
export function IdPage({ t, fresh }: { t: Track; fresh?: number }) {
  const { s, push } = useStore();
  const L = useLive();
  const { width, headerH } = useFrame();
  const artistRoute = useArtistRoute();
  const labelRoute = useLabelRoute();
  const v = seen(t);
  const secret = v === 'secret';
  const out = v === 'out';
  const color = seenColor[v];
  const h = fresh !== undefined ? s.hist.find((x) => x.k === fresh) : undefined;
  const early = earlyRank(s.hist, t.id);
  const rising = (t.week[7] ?? 0) > (t.week[6] ?? 0);
  const where = h?.event ? s.evs[h.event]?.name : undefined;
  const rel = t.release;
  const ext = t.ext; // named by Shazam, not on a Dubplate label
  const spotifyUrl = rel ? spotifyTrackUrl(t.id) : undefined;
  const open = (url: string) => { Linking.openURL(url).catch(() => {}); };
  const text = ext
    ? 'Identified by Shazam.'
    : secret
    ? `The artist keeps this one secret. ${t.label} knows you heard it.`
    : where && !out ? `Logged at ${where}.` : undefined;
  const pitch = pitchLine(h?.speed, h?.lock).trim();
  const line = [text, pitch].filter(Boolean).join(' ');
  const cities = Object.keys(t.cities).length;
  const release = rel ? releaseByUrl(rel.url) : undefined;

  // The nights you heard it at, newest first, with the DJ playing if you marked one.
  const heard = s.heard.filter((x) => x.id === t.id);
  const nights = [...new Set(heard.map((x) => x.event))].reverse().map((id) => ({ id, snap: s.evs[id], ev: L.events[id], dj: heard.find((x) => x.event === id && x.dj)?.dj }));

  const image = coverOf(t, true);
  const height = image ? Math.round(width * 1.1) : headerH + Math.round(width * 0.86);

  return (
    <View>
      <Hero
        height={height}
        picture={<Cover image={image} seed={secret ? SECRET : shapeOf(t.id)} color={color} height={height} />}
        kicker={out ? 'Out now' : secret ? 'Unreleased, protected' : rising ? 'Unreleased, rising' : 'Unreleased'}
        color={color}
        title={secret ? 'Secret ID' : t.title}
        lines={<Text style={st.by}>{secret ? t.label : t.artist}</Text>}
      />
      {early && !out ? <View style={{ marginTop: 14 }}><Tag label={`You're #${early} to find it: early pre-order access`} color={P.lime} /></View> : null}
      {line ? <Text style={st.lineT}>{line}</Text> : null}
      <Stats items={[[t.scans, t.scans === 1 ? 'scan' : 'scans'], ...(rel || ext ? [] : [[t.wait, 'waiting'] as [number, string]]), ...(cities || !(rel || ext) ? [[cities, cities === 1 ? 'city' : 'cities'] as [number, string]] : [])]} />

      <View style={st.facts}>
        {!secret && (rel ? artistsOf(t.artist) : [t.artist]).filter(Boolean).map((a) => (
          <Fact key={a} k="Artist" v={a} a11y={`${a}, artist. Open.`} onPress={() => push(artistRoute(a))} right={<FollowPill kind="a" name={a} />} />
        ))}
        {!!t.label && <Fact k="Label" v={t.label} a11y={`${t.label}, label. Open.`} onPress={() => push(labelRoute(t.label))} right={<FollowPill kind="l" name={t.label} />} />}
        {release && <Fact k="Release" v={release.t} a11y={`${release.t}, release. Open.`} onPress={() => push({ k: 'release', u: release.u })} />}
        {release && <Fact k="Date" v={releaseDate(release.d)} />}
        {nights.map(({ id, snap, ev, dj }) => {
          const name = ev?.title ?? snap?.name ?? 'A night';
          const date = ev?.date ?? snap?.date;
          return <Fact key={id} k="Heard at" v={[name, dj ? `in ${dj}'s set` : date ? dateName(date) : ''].filter(Boolean).join(', ')} onPress={() => push({ k: 'event', id })} />;
        })}
        {out && !ext && (spotifyUrl
          ? <Fact k="Spotify" v="Listen on Spotify" a11y="Listen on Spotify" onPress={() => open(spotifyUrl)} />
          : <Fact k="Spotify" v="Find it on Spotify" a11y="Find it on Spotify" onPress={() => findOnSpotify(`${t.artist} ${t.title}`)} />)}
        {ext?.apple && <Fact k="Apple" v="Open in Apple Music" a11y="Open in Apple Music" onPress={() => open(ext.apple!)} />}
        {ext?.web && <Fact k="Shazam" v="Open in Shazam" a11y="Open in Shazam" onPress={() => open(ext.web!)} />}
      </View>

      {(!(rel || ext) || cities > 0) && <Text style={T.lbl} accessibilityRole="header">Where it gets scanned</Text>}
      {(!(rel || ext) || cities > 0) && <RouteMap data={t.cities} />}
    </View>
  );
}

// A Spotify search for these words: in the Spotify app when it is installed, else on Spotify's web page.
function findOnSpotify(q: string) {
  Linking.openURL(spotifyApp(q)).catch(() => { Linking.openURL(spotifyWeb(q)).catch(() => {}); });
}

// A release from the label's catalog: its cover, the tracks (each opens its ID page) and a link to Bandcamp.
export function ReleasePage({ u }: { u: string }) {
  const { s, push, share } = useStore();
  const { width } = useFrame();
  const labelRoute = useLabelRoute();
  const artistRoute = useArtistRoute();
  const L = useLive();
  const r = releaseOf(u);
  if (!r) return null;
  const tracks = releaseTracks(u);
  // A compilation is credited to Various Artists or the label: list the artists of its tracks instead.
  const various = /^various( artists)?$/i.test(r.a) || r.a === CATALOG_LABEL;
  const people = [...new Set((various ? tracks.map((t) => t.artist) : [r.a]).flatMap(artistsOf))];
  const mine = new Map(s.tracks.filter((t) => t.release).map((t) => [t.id, t.scans]));
  return (
    <View>
      <Hero
        height={Math.round(width * 1.1)}
        picture={<Cover image={releaseCover(r, true)} seed={seedOf(r.u)} color={P.yellow} height={Math.round(width * 1.1)} />}
        kicker={`Out now, ${releaseDate(r.d)}`}
        color={P.yellow}
        title={r.t}
        lines={<Text style={st.by}>{r.a}</Text>}
      />
      <View style={st.acts}>
        <Btn style={st.main} label="Listen on Bandcamp" hint="Opens the release on Bandcamp" onPress={() => { Linking.openURL(releaseUrl(r)).catch(() => {}); }} />
        <IconBtn icon={<ShareIcon />} a11y="Share" onPress={() => share(`${r.t} by ${r.a}, out on ${CATALOG_LABEL}. ${releaseUrl(r)}`)} />
      </View>
      <View style={st.facts}>
        <Fact k="Label" v={CATALOG_LABEL} onPress={() => push(labelRoute(CATALOG_LABEL))} />
        {r.c && r.c !== r.t ? <Fact k="Number" v={r.c} /> : null}
        {spotifyAlbumUrl(r.u)
          ? <Fact k="Spotify" v="Listen on Spotify" a11y="Listen on Spotify" onPress={() => { Linking.openURL(spotifyAlbumUrl(r.u)!).catch(() => {}); }} />
          : <Fact k="Spotify" v="Find it on Spotify" a11y="Find it on Spotify" onPress={() => findOnSpotify(various ? r.t : `${r.a} ${r.t}`)} />}
      </View>

      <Text style={T.lbl} accessibilityRole="header">{plural(tracks.length, 'track')}</Text>
      {tracks.map((t, i) => {
        const n = mine.get(t.id);
        const sub = [t.artist !== r.a ? t.artist : '', minutes(lengthOf(t.id)), n ? `you scanned it ${n === 1 ? 'once' : `${n} times`}` : ''].filter(Boolean).join(', ');
        return (
          <Press key={t.id} onPress={() => push({ k: 'track', id: t.id })} sink={0.985} accessibilityRole="button" accessibilityLabel={`Track ${i + 1}, ${t.title}, ${sub}. Open.`} style={st.track}>
            <Text style={[st.trackN, n ? { color: P.yellow } : null]}>{i + 1}</Text>
            <View style={{ flex: 1 }}>
              <Text style={st.trackT} numberOfLines={1}>{t.title}</Text>
              <Text style={T.small} numberOfLines={1}>{sub}</Text>
            </View>
          </Press>
        );
      })}

      <Text style={T.lbl} accessibilityRole="header">Who's behind it</Text>
      {people.map((a) => (
        <Row
          key={a}
          title={a}
          sub="Artist"
          a11y={`${a}, artist. Open.`}
          onPress={() => push(artistRoute(a))}
          art={<Avatar name={a} color={colorOf(artistRoute(a).id, a)} image={faceOf(L, a)} />}
          right={<FollowPill kind="a" name={a} />}
        />
      ))}
      <Text style={[T.small, st.credit]}>{`Titles, dates and cover from ${CATALOG_LABEL} on Bandcamp. Dubplate knows these tracks by their fingerprints only.`}</Text>
    </View>
  );
}

const st = StyleSheet.create({
  head: { marginTop: -76 },
  kick: { fontFamily: F.b, fontSize: 15 },
  big: { fontFamily: F.xb, fontSize: 60, lineHeight: 61, letterSpacing: -2.9, color: C.text, marginTop: 2 },
  bigLong: { fontSize: 44, lineHeight: 46, letterSpacing: -1.9 },
  by: { fontFamily: F.b, fontSize: 20, lineHeight: 26, letterSpacing: -0.4, color: C.text, marginTop: 8 },
  bio: { fontFamily: F.r, fontSize: 16, lineHeight: 23, color: C.sub, marginTop: 18 },
  lineT: { fontFamily: F.r, fontSize: 15, lineHeight: 21, color: C.sub, marginTop: 12 },
  facts: { marginTop: 26, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.lineHi },
  share: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  dockBtn: { flex: 1, marginTop: 0, minHeight: 52 },
  dockScan: { width: 56, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  track: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.lineHi },
  trackN: { width: 34, fontFamily: F.xb, fontSize: 24, letterSpacing: -1, color: C.sub },
  trackT: { fontFamily: F.b, fontSize: 17, lineHeight: 22, letterSpacing: -0.2, color: C.text },
  acts: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18 },
  main: { flex: 1, marginTop: 0 },
  source: { alignItems: 'center', gap: 4, marginTop: 26 },
  faces: { marginHorizontal: -20, marginTop: 4 },
  facesIn: { paddingHorizontal: 20, gap: 12 },
  face: { width: 64, alignItems: 'center', gap: 6 },
  cover: { width: 156, gap: 2 },
  credit: { textAlign: 'center', marginTop: 26, paddingHorizontal: 12 },
  coverT: { fontFamily: F.b, fontSize: 14, color: C.text, marginTop: 8 },
  coverS: { fontFamily: F.sb, fontSize: 12, color: C.sub },
  faceT: { fontFamily: F.sb, fontSize: 12, color: C.sub, maxWidth: 72, textAlign: 'center' },
});
