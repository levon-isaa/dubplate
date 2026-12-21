# Bake-off

Our engine, Panako and ACRCloud on the same test clips. Results and what they mean: `reports/Bake-off results.md`.

## Files

- `refs.json`: the 436 reference tracks (released Death Bell tracks) and the 49 left out.
- `clips/`: 840 test clips (12 s WAV), 60 per condition. `clips/manifest.json` is the answer sheet.
- `results/<engine>.json`: each engine's answer per clip. `results/score.md`: the table.
  - `ours.json` is our engine as tested first. `ours-keylock.json` is the same engine with the key-lock search (Dec 2026), from `scripts/ours-keylock.ts`.
- `panako/`: Panako's settings, its index of the references (432 MB) and logs.
- `acrcloud/state.json`: the ACRCloud bucket, project and its keys (private, made by the script).
- `acrcloud-token.txt`: the ACRCloud console token (private, you add it).

The clips and the Panako index are made from `catalog-audio/` and stay on this Mac.

## Run

From `mobile/`:

```bash
node --import ./scripts/ts-hook.mjs ../bakeoff/scripts/make-set.ts
```

```bash
node --import ./scripts/ts-hook.mjs ../bakeoff/scripts/ours.ts
```

The first builds the clips (about 2 minutes). The second runs our engine (about 3 minutes). It writes `results/ours.json`, the baseline in the report. To keep that baseline, test the current engine with the copy that writes `results/ours-keylock.json`:

```bash
node --import ./scripts/ts-hook.mjs ../bakeoff/scripts/ours-keylock.ts
```

Panako (Java 25 in `~/.local/jdk-25`, Panako built in `~/.local/src/Panako`). It decodes with macOS's afconvert through `scripts/pcm.py`, so ffmpeg is not needed. From `bakeoff/`:

```bash
scripts/panako.sh store panako/refs.txt
```

```bash
python3 -I scripts/panako-query.py
```

Storing takes about 6 minutes, the queries about 30 seconds.

ACRCloud (not run yet: skipped in Dec 2026), from `bakeoff/`, once `acrcloud-token.txt` is in place:

```bash
node scripts/acrcloud.mjs setup
```

```bash
node scripts/acrcloud.mjs upload
```

```bash
node scripts/acrcloud.mjs status
```

```bash
node scripts/acrcloud.mjs query
```

Run `status` until every file is ready (state 1) before `query`.

Then score everything:

```bash
python3 -I scripts/score.py
```
