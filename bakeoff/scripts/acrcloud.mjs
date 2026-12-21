// ACRCloud in the bake-off (a trial account). Each step skips what is already done. Progress is kept in
// bakeoff/acrcloud/state.json, which also holds the project's keys: keep it private.
//   node bakeoff/scripts/acrcloud.mjs setup    a private File bucket and an AVR project for recorded (mic) audio, eu-west-1
//   node bakeoff/scripts/acrcloud.mjs upload   uploads the reference tracks in refs.json (title = Dubplate track id)
//   node bakeoff/scripts/acrcloud.mjs status   how many uploads ACRCloud has fingerprinted
//   node bakeoff/scripts/acrcloud.mjs query    identifies each clip, under 2 a second; results/acrcloud.json grows as it goes
// The console token is read from bakeoff/acrcloud-token.txt. Nothing secret is printed.
import { createHmac } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const B = join(dirname(fileURLToPath(import.meta.url)), '..');
const REGION = 'eu-west-1';
const HOSTS = ['https://api-v2.acrcloud.com/api', `https://api-${REGION}.acrcloud.com/api`];
const STATE = join(B, 'acrcloud', 'state.json');
const RESULTS = join(B, 'results', 'acrcloud.json');
mkdirSync(join(B, 'acrcloud'), { recursive: true });
const state = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : {};
const save = () => writeFileSync(STATE, JSON.stringify(state, null, 1), { mode: 0o600 });
const token = () => readFileSync(join(B, 'acrcloud-token.txt'), 'utf8').trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(method, path, body, host = HOSTS[state.host ?? 0]) {
  const headers = { Accept: 'application/json', Authorization: `Bearer ${token()}` };
  let payload = body;
  if (body && !(body instanceof FormData)) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  const r = await fetch(host + path, { method, headers, body: payload });
  const text = await r.text();
  let j;
  try { j = JSON.parse(text); } catch { j = { raw: text.slice(0, 200) }; }
  if (!r.ok) { const e = new Error(`${method} ${path}: HTTP ${r.status} ${JSON.stringify(j).slice(0, 300)}`); e.status = r.status; throw e; }
  return j;
}

async function setup() {
  if (!state.bucket) {
    const j = await api('POST', '/buckets', { name: 'dubplate-bakeoff', type: 'File', region: REGION, net_type: 1, labels: ['Dubplate bake-off'] });
    state.bucket = j.data.id; save();
    console.log(`bucket ${state.bucket} (${j.data.region}, ${j.data.access_permission ?? 'private'})`);
  }
  if (!state.project) {
    const j = await api('POST', '/base-projects', { name: 'dubplate-bakeoff', region: REGION, type: 'AVR', buckets: [state.bucket], audio_type: 'recorded' });
    state.project = { id: j.data.id, key: j.data.access_key, secret: j.data.access_secret, host: `identify-${REGION}.acrcloud.com` };
    save();
    console.log(`project ${j.data.id} (${j.data.region}, audio ${j.data.audio_type}, day limit ${j.data.day_limit})`);
  }
  console.log('setup done');
}

async function upload() {
  const { refs } = JSON.parse(readFileSync(join(B, 'refs.json'), 'utf8'));
  state.uploaded ??= {};
  const todo = refs.filter((r) => !state.uploaded[r.id]);
  console.log(`${refs.length - todo.length} uploaded before, ${todo.length} to go`);
  const t0 = Date.now();
  let bytes = 0, done = 0;
  const one = async (r) => {
    const buf = readFileSync(r.file);
    for (let attempt = 0; ; attempt++) {
      const form = new FormData();
      form.append('file', new Blob([buf], { type: 'audio/mpeg' }), basename(r.file));
      form.append('title', String(r.id));
      form.append('data_type', 'audio');
      form.append('user_defined', JSON.stringify({ dubplate_id: r.id }));
      try {
        const j = await api('POST', `/buckets/${state.bucket}/files`, form);
        state.uploaded[r.id] = j.data.id; save();
        bytes += buf.length; done++;
        const s = (Date.now() - t0) / 1000;
        process.stdout.write(`\r${done}/${todo.length} uploaded, ${(bytes / 1e6 / s).toFixed(1)} MB/s`);
        return;
      } catch (e) {
        if (done === 0 && state.host === undefined && e.status && e.status !== 429) { state.host = 1; save(); continue; } // try the regional host
        if (attempt >= 4) { console.log(`\nfailed: ${r.name}: ${e.message}`); return; }
        await sleep(3000 * (attempt + 1));
      }
    }
  };
  const queue = [...todo];
  await Promise.all([0, 1, 2].map(async () => { while (queue.length) await one(queue.shift()); }));
  console.log(`\n${Object.keys(state.uploaded).length} of ${refs.length} references in the bucket`);
}

async function status() {
  const count = {};
  for (let page = 1; ; page++) {
    const j = await api('GET', `/buckets/${state.bucket}/files?per_page=100&page=${page}`);
    for (const f of j.data) count[f.state] = (count[f.state] ?? 0) + 1;
    if (!j.data.length || page >= (j.meta?.last_page ?? page)) break;
  }
  console.log(`files by state (1 ready, 0 processing, -1 error): ${JSON.stringify(count)}`);
}

function sign(p, ts) {
  const s = ['POST', '/v1/identify', p.key, 'audio', '1', ts].join('\n');
  return createHmac('sha1', p.secret).update(s).digest('base64');
}

async function query() {
  const p = state.project;
  const man = JSON.parse(readFileSync(join(B, 'clips', 'manifest.json'), 'utf8'));
  const res = existsSync(RESULTS) ? JSON.parse(readFileSync(RESULTS, 'utf8')) : {};
  // Interleave tracks (two references, then a distractor), so a run cut short by a daily limit still covers
  // every condition and both kinds of clip.
  const tracks = [...new Set(man.clips.map((c) => c.file.split('/')[1].split('-')[0]))];
  const ins = tracks.filter((k) => man.clips.find((c) => c.file.endsWith(`/${k}-${c.id}.wav`)).inside);
  const outs = tracks.filter((k) => !ins.includes(k));
  const order = [];
  while (ins.length || outs.length) { order.push(...ins.splice(0, 2), ...outs.splice(0, 1)); }
  const clips = order.flatMap((k) => man.clips.filter((c) => c.file.split('/')[1].startsWith(`${k}-`)));
  const todo = clips.filter((c) => !(c.file in res));
  console.log(`${clips.length - todo.length} clips done before, ${todo.length} to go`);
  let last = 0, n = 0, ms = 0;
  for (const c of todo) {
    const buf = readFileSync(join(B, 'clips', c.file));
    for (let attempt = 0; ; attempt++) {
      await sleep(Math.max(0, last + 600 - Date.now()));
      last = Date.now();
      const ts = String(Math.floor(Date.now() / 1000));
      const form = new FormData();
      form.append('sample', new Blob([buf], { type: 'audio/wav' }), 'clip.wav');
      form.append('sample_bytes', String(buf.length));
      form.append('access_key', p.key);
      form.append('data_type', 'audio');
      form.append('signature_version', '1');
      form.append('signature', sign(p, ts));
      form.append('timestamp', ts);
      let j;
      try {
        const r = await fetch(`https://${p.host}/v1/identify`, { method: 'POST', body: form });
        j = await r.json();
      } catch (e) {
        if (attempt < 4) { await sleep(2000); continue; }
        throw e;
      }
      const code = j.status?.code;
      if (code === 0 || code === 1001) {
        const m = j.metadata?.custom_files?.[0];
        res[c.file] = m ? { id: Number(m.title), score: m.score ?? null, at: (m.db_begin_time_offset_ms ?? 0) / 1000, n: j.metadata.custom_files.length } : null;
        writeFileSync(RESULTS, JSON.stringify(res, null, 1));
        ms += Date.now() - last; n++;
        process.stdout.write(`\r${n}/${todo.length} clips, ${(ms / n).toFixed(0)} ms per request`);
        break;
      }
      if (code === 3015 && attempt < 10) { await sleep(2000); continue; }
      if (code === 3003) { console.log(`\nACRCloud's request limit is reached (code 3003): ${n} clips done this run. Run "query" again later.`); return; }
      console.log(`\nstopped on ${c.file}: code ${code} ${j.status?.msg}`);
      return;
    }
  }
  console.log(`\nall ${clips.length} clips done`);
}

const step = process.argv[2];
const steps = { setup, upload, status, query };
if (!steps[step]) { console.log('steps: setup, upload, status, query'); process.exit(1); }
await steps[step]();
