#!/usr/bin/env python3
# Scores every engine in bakeoff/results/*.json against the answer sheet (clips/manifest.json) and writes
# results/score.md. Per condition: found = the right track named for a reference clip (of 40); wrong = another
# track named; false = a distractor (not in the references, of 20) matched anything.
# Run: python3 -I bakeoff/scripts/score.py
import json, os, sys
B = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
man = json.load(open(os.path.join(B, 'clips', 'manifest.json')))
names = {c['id']: c['name'] for c in man['clips']}
refs = {r['id']: r['name'] for r in json.load(open(os.path.join(B, 'refs.json')))['refs']}
order = ['ours', 'ours-keylock', 'panako', 'panako-loose', 'acrcloud']
engines = sorted([f[:-5] for f in os.listdir(os.path.join(B, 'results')) if f.endswith('.json')],
                 key=lambda e: order.index(e) if e in order else 99)
res = {e: json.load(open(os.path.join(B, 'results', e + '.json'))) for e in engines}
lines, notes = [], []
head = '| Condition | ' + ' | '.join(f'{e}: found / wrong / false' for e in engines) + ' |'
lines += [head, '|' + '---|' * (len(engines) + 1)]
tot = {e: [0, 0, 0, 0, 0] for e in engines}  # found, inN, wrong, false, outN
for c in man['conds']:
    row = [c['label']]
    for e in engines:
        f = w = fa = n_in = n_out = 0
        for clip in (x for x in man['clips'] if x['cond'] == c['key']):
            if clip['file'] not in res[e]:
                continue
            got = res[e][clip['file']]
            if clip['inside']:
                n_in += 1
                if got and got['id'] == clip['id']: f += 1
                elif got:
                    w += 1; notes.append(f"{e}, {c['key']}: {clip['name']} -> wrong track {refs.get(got['id'], got['id'])}")
            else:
                n_out += 1
                if got:
                    fa += 1; notes.append(f"{e}, {c['key']}: distractor {clip['name']} -> {refs.get(got['id'], got['id'])}")
        t = tot[e]; t[0] += f; t[1] += n_in; t[2] += w; t[3] += fa; t[4] += n_out
        row.append(f'{f}/{n_in} ({round(100 * f / max(1, n_in))}%) / {w} / {fa}/{n_out}' if n_in + n_out else 'not run')
    lines.append('| ' + ' | '.join(row) + ' |')
lines.append('| **All** | ' + ' | '.join(
    f'**{t[0]}/{t[1]} ({round(100 * t[0] / max(1, t[1]))}%) / {t[2]} / {t[3]}/{t[4]}**' for t in tot.values()) + ' |')
out = '\n'.join(lines) + '\n\n' + '\n'.join('- ' + n for n in notes) + '\n'
open(os.path.join(B, 'results', 'score.md'), 'w').write(out)
print(out)
