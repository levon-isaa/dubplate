import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { RouteMap } from '../components/RouteMap';
import { Arrow, Art, Avatar, Btn, Bullet, Check, Chevron, IconBtn, Pill, Plus, Press, Row, ShareIcon, Stats, Tag, TextBtn } from '../components/ui';
import { LABEL, Track, coverOf, dateName, plural, seen, seenColor, shapeOf, spotifyApp, spotifyWeb } from '../data';
import { Ev, LABEL_ID, colorOf, eventsOf, faceOf, findArtist, labelByName, loadArtist, loadLabel, raUrl, useLive } from '../live';
import { earlyRank } from '../rewards';
import { useStore } from '../store';
import { C, F, P, T, tone } from '../theme';
import { EventRow, Flyer } from './Events';
import { JoinBtn, ResultHero, ScanAgain, pitchLine } from './Fan';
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
            art={<Art shape={v === 'secret' ? 2 : shapeOf(t.id)} bg={seenColor[v]} size={48} image={coverOf(t)} />}
            right={<Arrow dir="e" size={18} color={C.sub} />}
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
          <Art shape={0} bg={P.yellow} size={128} radius={14} image={releaseCover(r)} />
          <Text style={st.coverT} numberOfLines={1}>{r.t}</Text>
          <Text style={st.coverS} numberOfLines={1}>{`${r.a}, ${yearOf(r.d)}`}</Text>
        </Press>
      ))}
    </ScrollView>
  );
}

function Nights({ list, empty }: { list: Ev[]; empty: string }) {
  if (!list.length) return <Text style={T.sub}>{empty}</Text>;
  return <View style={st.list}>{list.map((e) => <EventRow key={e.id} e={e} sub={`${e.venue}, ${e.city}`} />)}</View>;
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

// The top of an artist or label page: a big avatar glowing in their color, the name, the city, the bio, follow.
function ProfileHead({ kind, name, sub, color, bio, image }: { kind: 'a' | 'l'; name: string; sub: string; color: string; bio?: string; image?: string }) {
  return (
    <View style={st.prof}>
      <View style={[st.profAv, { shadowColor: color }]}><Avatar name={name} color={color} size={104} image={image} /></View>
      <Text style={st.profT} accessibilityRole="header">{name}</Text>
      {!!sub && <Text style={[st.profS, { color: tone(color) }]}>{sub}</Text>}
      {!!bio && <Text style={st.profBio} numberOfLines={6}>{bio}</Text>}
      <View style={{ alignSelf: 'stretch', marginTop: bio ? 0 : 12 }}><FollowBtn kind={kind} name={name} /></View>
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
      <Stats items={[[a ? a.followers : '-', 'RA followers'], [tracks.filter((t) => seen(t) !== 'none').length, 'IDs'], [a ? next.length : '-', 'Coming up']]} />
      <Text style={T.lbl} accessibilityRole="header">IDs</Text>
      <IdRows tracks={tracks} />
      {released.length > 0 && <Text style={T.lbl} accessibilityRole="header">{`Released on ${CATALOG_LABEL}, ${released.length}`}</Text>}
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
              art={<Avatar name={l.name} color={colorOf(l.id, l.name)} image={L.labels[l.id]?.image} />} right={<Arrow dir="e" size={18} color={C.sub} />} />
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
              right={<Arrow dir="e" size={18} color={C.sub} />}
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

// The one page for an ID. After a scan (fresh) it leads with the result and offers Scan again.
// Back goes to wherever it was opened from: Tap to ID after a scan.
export function IdPage({ t, fresh }: { t: Track; fresh?: number }) {
  const { s, push, pop, scan, share } = useStore();
  const L = useLive();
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
  const text = rel
    ? `From ${rel.title}, out on ${t.label} in ${yearOf(rel.date)}.`
    : ext
    ? 'Identified by Shazam.'
    : out
    ? `Out now on ${t.label}.`
    : secret
      ? `The artist keeps this one secret. ${t.label} knows you heard it.`
      : where ? `Logged at ${where}.` : undefined;
  const pitch = pitchLine(h?.speed, h?.lock).trim();
  const cities = Object.keys(t.cities).length;

  // The nights you heard it at, newest first, with the DJ playing if you marked one.
  const heard = s.heard.filter((x) => x.id === t.id);
  const nights = [...new Set(heard.map((x) => x.event))].reverse().map((id) => ({ id, snap: s.evs[id], ev: L.events[id], dj: heard.find((x) => x.event === id && x.dj)?.dj }));

  const shareText = rel
    ? `"${t.title}" by ${t.artist} is out on ${t.label}. Found it with Dubplate. ${rel.url}`
    : out
    ? `"${t.title}" by ${t.artist} is out now. Found it with Dubplate.`
    : secret ? `I caught a secret ID from ${t.label} with Dubplate.` : `I'm waiting for "${t.title}" by ${t.artist}, an unreleased ID I found with Dubplate.`;
  const artistFace = faceOf(L, t.artist);
  const labelFace = labelByName(L, t.label)?.image;

  return (
    <View>
      <ResultHero
        small={fresh === undefined}
        shape={secret ? 2 : shapeOf(t.id)}
        image={coverOf(t, true)}
        color={color}
        kicker={out ? 'OUT NOW' : secret ? 'SECRET ID' : rising ? 'UNRELEASED ID - RISING' : 'UNRELEASED ID'}
        title={secret ? 'Secret ID' : t.title}
        sub={secret ? t.label : t.artist}
        tag={early && !out ? <Tag label={`You're #${early} to find it: early pre-order access`} color={P.lime} /> : undefined}
        text={[text, pitch].filter(Boolean).join(' ') || undefined}
      />
      <Text style={st.nums}>{rel || ext
        ? `${plural(t.scans, 'scan')} on Dubplate${cities ? `, ${plural(cities, 'city', 'cities')}` : ''}`
        : `${plural(t.scans, 'scan')}, ${t.wait} waiting, ${plural(cities, 'city', 'cities')}`}</Text>

      <View style={st.acts}>
        {rel
          ? <Btn style={st.main} label="Listen on Bandcamp" hint="Opens the release on Bandcamp" onPress={() => { Linking.openURL(rel.url).catch(() => {}); }} />
          : ext
          ? <Btn style={st.main} label="Find it on Spotify" hint="Opens a Spotify search" onPress={() => findOnSpotify(`${t.artist} ${t.title}`)} />
          : out
          ? <Btn style={st.main} label="Find it on Bandcamp" hint="Opens a Bandcamp search" onPress={() => { Linking.openURL(`https://bandcamp.com/search?q=${encodeURIComponent(`${t.artist} ${t.title}`)}`).catch(() => {}); }} />
          : <JoinBtn t={t} style={st.main} />}
        <IconBtn icon={<ShareIcon />} a11y="Share" onPress={() => share(shareText)} />
      </View>
      {((out && !ext) || ext?.apple || ext?.web) && (
        <View style={st.links}>
          {spotifyUrl
            ? <TextBtn label="Listen on Spotify" hint="Opens the track on Spotify" onPress={() => open(spotifyUrl)} />
            : !ext && <TextBtn label="Find it on Spotify" hint="Opens a Spotify search for this track" onPress={() => findOnSpotify(`${t.artist} ${t.title}`)} />}
          {ext?.apple && <TextBtn label="Open in Apple Music" hint="Opens the track in Apple Music" onPress={() => open(ext.apple!)} />}
          {ext?.web && <TextBtn label="Open in Shazam" hint="Opens the track's Shazam page" onPress={() => open(ext.web!)} />}
        </View>
      )}
      {fresh !== undefined && <View style={{ alignItems: 'center' }}><ScanAgain onPress={() => { pop(); scan(); }} /></View>}

      {nights.length > 0 && <Text style={T.lbl} accessibilityRole="header">You heard it at</Text>}
      {nights.map(({ id, snap, ev, dj }) => {
        const name = ev?.title ?? snap?.name ?? 'A night';
        const sub = [ev ? dateName(ev.date) : snap ? dateName(snap.date) : '', dj ? `in ${dj}'s set` : ev?.venue ?? snap?.venue].filter(Boolean).join(', ');
        return (
          <Row
            key={id}
            title={name}
            sub={sub}
            a11y={`${name}, ${sub}. Open the night.`}
            onPress={() => push({ k: 'event', id })}
            art={ev ? <Flyer e={ev} w={44} h={54} /> : <Art shape={4} bg={color} size={44} />}
            right={<Chevron dir="e" size={16} />}
          />
        );
      })}

      <Text style={T.lbl} accessibilityRole="header">Who's behind it</Text>
      {!secret && (rel ? artistsOf(t.artist) : [t.artist]).filter(Boolean).map((a) => (
        <Row
          key={a}
          title={a}
          sub="Artist"
          a11y={`${a}, artist. Open.`}
          onPress={() => push(artistRoute(a))}
          art={<Avatar name={a} color={colorOf(artistRoute(a).id, a)} image={a === t.artist ? artistFace : faceOf(L, a)} />}
          right={<FollowPill kind="a" name={a} />}
        />
      ))}
      {rel && (() => {
        const r = releaseByUrl(rel.url);
        return r ? (
          <Row
            title={r.t}
            sub={`Release, ${releaseDate(r.d)}`}
            a11y={`${r.t}, release. Open.`}
            onPress={() => push({ k: 'release', u: r.u })}
            art={<Art shape={0} bg={P.yellow} size={48} radius={12} image={releaseCover(r)} />}
            right={<Arrow dir="e" size={18} color={C.sub} />}
          />
        ) : null;
      })()}
      {!!t.label && (
        <Row
          title={t.label}
          sub="Label"
          a11y={`${t.label}, label. Open.`}
          onPress={() => push(labelRoute(t.label))}
          art={<Avatar name={t.label} color={colorOf(labelRoute(t.label).id, t.label)} image={labelFace} />}
          right={<FollowPill kind="l" name={t.label} />}
        />
      )}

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
      <ResultHero
        small
        shape={0}
        image={releaseCover(r, true)}
        color={P.yellow}
        kicker="OUT NOW"
        title={r.t}
        sub={r.a}
        text={`${releaseDate(r.d)} on ${CATALOG_LABEL}${r.c && r.c !== r.t ? `, ${r.c}` : ''}. ${plural(tracks.length, 'track')}.`}
      />
      <View style={st.acts}>
        <Btn style={st.main} label="Listen on Bandcamp" hint="Opens the release on Bandcamp" onPress={() => { Linking.openURL(releaseUrl(r)).catch(() => {}); }} />
        <IconBtn icon={<ShareIcon />} a11y="Share" onPress={() => share(`${r.t} by ${r.a}, out on ${CATALOG_LABEL}. ${releaseUrl(r)}`)} />
      </View>
      <View style={st.links}>
        {spotifyAlbumUrl(r.u)
          ? <TextBtn label="Listen on Spotify" hint="Opens the release on Spotify" onPress={() => { Linking.openURL(spotifyAlbumUrl(r.u)!).catch(() => {}); }} />
          : <TextBtn label="Find it on Spotify" hint="Opens a Spotify search for this release" onPress={() => findOnSpotify(various ? r.t : `${r.a} ${r.t}`)} />}
      </View>

      <Text style={T.lbl} accessibilityRole="header">Tracks</Text>
      {tracks.map((t, i) => {
        const n = mine.get(t.id);
        const sub = [t.artist !== r.a ? t.artist : '', minutes(lengthOf(t.id)), n ? `you scanned it ${n === 1 ? 'once' : `${n} times`}` : ''].filter(Boolean).join(', ');
        return (
          <Row
            key={t.id}
            title={t.title}
            sub={sub}
            a11y={`Track ${i + 1}, ${t.title}, ${sub}. Open.`}
            onPress={() => push({ k: 'track', id: t.id })}
            art={<Bullet label={String(i + 1)} color={n ? P.yellow : C.bg} size={40} />}
            right={<Arrow dir="e" size={18} color={C.sub} />}
          />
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
  prof: { alignItems: 'center', paddingTop: 8 },
  profAv: { width: 104, height: 104, borderRadius: 52, backgroundColor: C.bg, shadowOpacity: 0.6, shadowRadius: 36, shadowOffset: { width: 0, height: 8 } },
  profT: { fontFamily: F.xb, fontSize: 32, lineHeight: 36, letterSpacing: -1, color: C.text, textAlign: 'center', marginTop: 20 },
  profS: { fontFamily: F.b, fontSize: 16, marginTop: 4, textAlign: 'center' },
  profBio: { fontFamily: F.r, fontSize: 15, lineHeight: 21, color: C.sub, textAlign: 'center', marginTop: 12, marginBottom: 6, paddingHorizontal: 8 },
  list: { gap: 10 },
  btns: { marginTop: 10 },
  nums: { fontFamily: F.sb, fontSize: 14, color: C.sub, textAlign: 'center', marginTop: 14 },
  acts: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 18 },
  main: { flex: 1, marginTop: 0 },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 18, marginTop: 6 },
  source: { alignItems: 'center', gap: 4, marginTop: 26 },
  faces: { marginHorizontal: -20, marginTop: 4 },
  facesIn: { paddingHorizontal: 20, gap: 14 },
  face: { width: 64, alignItems: 'center', gap: 6 },
  cover: { width: 128, gap: 2 },
  credit: { textAlign: 'center', marginTop: 26, paddingHorizontal: 12 },
  coverT: { fontFamily: F.b, fontSize: 14, color: C.text, marginTop: 8 },
  coverS: { fontFamily: F.sb, fontSize: 12, color: C.sub },
  faceT: { fontFamily: F.sb, fontSize: 12, color: C.sub, maxWidth: 72, textAlign: 'center' },
});
