#!/usr/bin/env python3
# Panako on the bake-off clips: the PANAKO strategy (built for speed, tempo and pitch changes) with its default
# thresholds, against the references stored with `scripts/panako.sh store panako/refs.txt`.
# Writes results/panako.json. Run: python3 -I bakeoff/scripts/panako-query.py
# Other settings: python3 -I bakeoff/scripts/panako-query.py <name> KEY=VALUE ... writes results/panako-<name>.json.
import json, os, subprocess, sys
B = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
CLIPS = os.path.join(B, 'clips')
man = json.load(open(os.path.join(CLIPS, 'manifest.json')))
ref_id = {r['file']: r['id'] for r in json.load(open(os.path.join(B, 'refs.json')))['refs']}
lst = os.path.join(B, 'panako', 'queries.txt')
open(lst, 'w').write(''.join(os.path.join(CLIPS, c['file']) + '\n' for c in man['clips']))
tag = '-' + sys.argv[1] if len(sys.argv) > 1 else ''
run = subprocess.run([os.path.join(B, 'scripts', 'panako.sh'), 'query', 'NUMBER_OF_QUERY_RESULTS=1', *sys.argv[2:], lst],
                     capture_output=True, text=True)
open(os.path.join(B, 'panako', f'query{tag}.log'), 'w').write(run.stdout + run.stderr)
res = {}
for line in run.stdout.splitlines():
    p = [x.strip() for x in line.split(';')]
    if len(p) < 13 or not p[0].isdigit():
        continue
    q = os.path.relpath(p[2], CLIPS)
    path = ';'.join(p[5:-7])  # a reference path may hold a semicolon
    if path in ('null', ''):
        res[q] = None
    else:
        res[q] = {'id': ref_id.get(path, path), 'score': int(p[-4]), 'time': float(p[-3].rstrip(' %')),
                  'freq': float(p[-2].rstrip(' %')), 'sec': float(p[-1])}
json.dump(res, open(os.path.join(B, 'results', f'panako{tag}.json'), 'w'), indent=1)
print(f'panako{tag}: {len(res)} of {len(man["clips"])} clips answered, {sum(1 for v in res.values() if v)} matched')
