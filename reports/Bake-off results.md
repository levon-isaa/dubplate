# Bake-off: our engine against Panako

December 2026. Lab test on the Mac, step 3 ("lab sweep") of the plan in `Audio recognition for unreleased tracks.md`. ACRCloud was skipped for now (the owner's choice), but its script is ready (see "ACRCloud" below).

## Short answer

- **Our own engine wins overall.** It found 69% of the test clips, Panako 49%. False matches were about equal and rare in both. With the key-lock search added after the test, our engine finds 80%.
- **Panako cannot handle reverb.** In every room, hall and club condition it found nothing (0 of 40 each time). Crowd noise alone cut it to 38%. Looser match thresholds did not help.
- **Panako was better in one case: key lock at +/-8%.** It found 62% there, our engine 30-48%, because our pitch search assumed a CDJ changes speed and pitch together. With key lock (Master Tempo) only the tempo changes. A key-lock search fixed it: our engine now finds 92-95% there (see "Our engine with the key-lock search").
- **So Panako is not the fallback the research report hoped for.** The report's rule "if ACRCloud fails at +/-8%, move to Panako" does not hold, because Panako fails in rooms.
- **Next for our engine:** loud rooms remain the main gap, about 45% found with a phone mic in reverb and noise. The key-lock search is done.

## What was tested

- **References:** 436 released Death Bell tracks, stored in each engine: the app's catalog minus 49 left out, the same split as `mobile/scripts/catalog-test.ts`.
- **Clips:** one spot from each of 40 reference tracks, plus 20 left-out tracks as "distractors" that must not match anything. Every clip is 12 seconds, the length of an app scan.
- **14 conditions:** each track is played through every condition, so there are 840 clips per engine.
  - Clean.
  - CDJ pitch at -8, -4, +4 and +8%, with key lock off (speed and pitch change) and on (only tempo changes).
  - Crowd noise at 5 dB.
  - A room, a phone mic and 5 dB noise.
  - The same with a random pitch within +/-6% ("club"), with key lock off and on.
  - A diffuse hall reverb (0.8 s) with a phone mic and 5 dB noise.
- **Every engine gets the same WAV files and gives one answer per clip.**
  - Our engine runs exactly what the app does: tries at 4, 6, 8, 10 and 12 s, with the app's rules.
  - Panako 2.1 (built from source on 12 Dec 2026) runs unmodified, with its pitch-robust PANAKO strategy and default settings.

## Results

Found is out of 40 clips of reference tracks. Wrong is another track named for one of them. False is a distractor that matched, out of 20.

| Condition | Ours: found | Ours + key lock: found | Panako: found | Ours: wrong, false | Panako: wrong, false |
|---|---|---|---|---|---|
| Clean | 39 (98%) | 39 (98%) | 36 (90%) | 0, 0 | 0, 1 |
| Pitch -8%, key lock off | 38 (95%) | 38 (95%) | 25 (62%) | 0, 0 | 0, 1 |
| Pitch -4%, key lock off | 38 (95%) | 38 (95%) | 35 (88%) | 0, 0 | 0, 0 |
| Pitch +4%, key lock off | 38 (95%) | 38 (95%) | 32 (80%) | 0, 0 | 0, 0 |
| Pitch +8%, key lock off | 38 (95%) | 38 (95%) | 20 (50%) | 0, 1 | 0, 0 |
| Pitch -8%, key lock on | 12 (30%) | **37 (92%)** | 25 (62%) | 0, 0 | 0, 0 |
| Pitch -4%, key lock on | 36 (90%) | **38 (95%)** | 29 (72%) | 0, 0 | 0, 0 |
| Pitch +4%, key lock on | 33 (82%) | **38 (95%)** | 32 (80%) | 0, 0 | 0, 0 |
| Pitch +8%, key lock on | 19 (48%) | **38 (95%)** | 25 (62%) | 0, 0 | 0, 0 |
| Crowd noise 5 dB | 32 (80%) | 32 (80%) | 15 (38%) | 0, 0 | 0, 0 |
| Room, phone mic, noise 5 dB | 19 (48%) | 19 (48%) | 0 (0%) | 1, 0 | 0, 0 |
| Club, key lock off | 17 (42%) | 17 (42%) | 0 (0%) | 0, 0 | 0, 0 |
| Club, key lock on | 9 (22%) | **18 (45%)** | 0 (0%) | 0, 0 | 0, 0 |
| Hall reverb, phone mic, noise 5 dB | 18 (45%) | 18 (45%) | 0 (0%) | 0, 0 | 0, 0 |
| **All** | **386 of 560 (69%)** | **446 of 560 (80%)** | **274 of 560 (49%)** | **1, 1 of 280** | **0, 2 of 280** |

Ours + key lock is the same engine with the key-lock search added after the first run (see "Our engine with the key-lock search"). Its wrong track and false match are the same two clips as in the first run.

The mistakes:

- **Ours, wrong track:** in the room, Tøtal - You Got was named as Oculus - Folding.
- **Ours, false match:** at +8%, the distractor Förm - Unfurl matched Förm - Hamakarg.
- **Panako, false matches:**
  - KamavoSian - I was cold beside you (Tøtal remix) matched Tøtal - 07/04.
  - Tøtal - Drugs matched KamavoSian - Mental agony.

## Our engine with the key-lock search

Added after the first run (Dec 2026), to fix the one case where Panako was better. The results are in `bakeoff/results/ours-keylock.json`, from `bakeoff/scripts/ours-keylock.ts`. `ours.json` stays as the first run.

- **What changed.** The pitch search scales the clip's times and frequencies together, like a CDJ with key lock off. With key lock on (Master Tempo) only the tempo changes. So when the pitch search finds no sure match, a second search now scales only the clip's times: every 2% up to +/-8%, then 1% either side of the 2 best, then 0.5% either side of the best (`identify()` in `mobile/src/engine/matcher.ts`). A match is far less sensitive to time than to pitch, so wide steps work: a finer start (every 1%) found 1 more clip here and 2 more in the catalog test, for 8 more queries per search. Its matches need the same score as pitched ones.
- **Key lock now works.** It found 92-95% at -8, -4, +4 and +8%, against 30-90% before. In the club with key lock it found 45% against 22%, about the same as the club with key lock off (42%).
- **Nothing else changed.** Every other condition found the same clips. The one wrong track and the one false match are the same two clips as before.
- **Cost.** A search that finds nothing does about a third more work: 52 queries instead of 39, and 38% more votes to sort and count. On the phone that should be about 1.5 s at 12 s of audio instead of 1.1 s, within the 2 s between tries. This is counted, not timed on the phone.
- **Still a model.** The key-lock clips are a WSOLA time stretch, and the search was tuned on them. A CDJ's Master Tempo may move peaks differently, so the club test should include key lock on a real CDJ.

| Engine | All clips found | Key lock on (4 conditions) | Club, key lock on | Wrong | False |
|---|---|---|---|---|---|
| Ours, first run | 386 of 560 (69%) | 100 of 160 (62%) | 9 of 40 (22%) | 1 | 1 of 280 |
| **Ours with the key-lock search** | **446 of 560 (80%)** | **151 of 160 (94%)** | **18 of 40 (45%)** | **1** | **1 of 280** |
| Panako 2.1 | 274 of 560 (49%) | 111 of 160 (69%) | 0 of 40 (0%) | 0 | 2 of 280 |

The catalog test (`mobile/scripts/catalog-test.ts`) checks false matches on more tracks: 147 tracks left out of the index, in every condition. It now has two key-lock conditions too.

- **Key lock:** tempo within +/-6% with crowd noise, 148 of 200 found against 93. The club with key lock, 60 of 200 against 31.
- **The six other conditions** found the same or more (778 against 775). The same 4 left-out tracks matched, and it never named the wrong track.
- **Single tries:** an upload in the vault matches on one try, so single tries matter too. Left-out clips gave a candidate on 21 of 5,880 tries, against 19 before, and neither extra one became a match. Asking key-lock matches for 2 more hashes did not remove them and lost finds, so the rule stays the same as for pitched matches.

## Against the pass/fail gates

These use the gates from the research report. Lab clips are not club recordings, so read this as a first look.

| Gate | Pass / fail | Ours | Panako |
|---|---|---|---|
| False matches | 1% or less / over 3% | 0.4% overall: pass | 0.7% overall: pass |
| Wrong track | 2% or less / over 5% | 0.2% overall, 2.5% in the room: pass, borderline in rooms | 0%: pass |
| Found, no pitch, on the floor | 90% or more / under 80% | 45-48% in rooms: fail (98% clean) | 0% in rooms: fail (90% clean) |
| Found at +/-4% | 80% or more / under 65% | 95% key lock off, 82-90% on: pass. With the key-lock search 95% on | 80-88% off, 72-80% on: pass to borderline |
| Found at +/-8% | 70% or more / under 50% | 95% key lock off: pass. 30-48% on: fail. With the key-lock search 92-95% on: pass | 50-62% off and on: borderline |

With 20 distractors per condition, a single false match is 5%. So the 1% gate can only be judged overall here, not for each condition.

## Why Panako fails in rooms

Quick checks on 20 clean clips, adding one effect at a time:

| Effect | Panako found | Ours found |
|---|---|---|
| Phone mic filter only | 18 of 20 | - |
| Room echoes only | 4 of 20 | - |
| Diffuse hall reverb only (direct and reverb equal) | 3 of 20 | 16 of 20 |
| Hall reverb, reverb 5 dB louder than direct | 1 of 20 | 14 of 20 |
| Hall reverb, phone mic, noise 5 dB | 0 of 20 | 7 of 20 |
| Crowd noise 10 dB | 12 of 20 | - |

- **Reverb is what breaks it.** Panako's fingerprint uses very fine frequency steps (85 per octave), and reverb smears exactly that detail. The phone mic's narrower band barely matters.
- **Panako's published results did not hold up here.** The research quoted 85-95% at +/-8%, but that came from clean 20-second queries in the author's own test. On 12-second clips of this catalog, Panako found 50-62% at +/-8% and 90% clean.
- **Looser thresholds did not help.** A rerun with half its minimum hits and shorter matches found the same clips, with 4 false matches instead of 2 and 3 wrong tracks.

## Limits of this test

- **The club effects are models.** The crowd noise is synthetic, the reverbs are simulated, and key lock is a WSOLA time stretch (`tempo()` in `mobile/scripts/club.ts`). A CDJ's Master Tempo uses its own algorithm.
- **The sample is small.** It is one spot per track and 40 tracks per condition, so each clip is 2.5 points. Differences under about 10 points are noise.
- **The references are all from one label,** with shared samples between tracks. That makes false matches more likely than in a mixed catalog.
- **The real test is still the club playback (steps 4-6 of the plan):** the PA at night level, three phones at three spots, and a real DJ set.

## ACRCloud

- **Status:** skipped for now (owner's choice, Dec 2026). No account was made and nothing was uploaded. To run it later, make a trial account and save its console token in `bakeoff/acrcloud-token.txt`.
- **What the script does** (`bakeoff/scripts/acrcloud.mjs`):
  - Creates a private bucket and a "recorded audio" project in the EU (Ireland) region.
  - Uploads the 436 reference MP3s, about 2.3 GB. They are released tracks only, and nothing unreleased goes up.
  - Sends the same 840 clips at under 2 a second, so the queries take about 10 minutes once the uploads are fingerprinted.
- **A cut-short run still gives usable results.** If the trial has a daily request limit, the run stops and picks up where it left off the next day. It asks in an order that covers every condition early.
- **Pitch support is off by default.** ACRCloud's pitch and speed detection has to be switched on by their support team, so the first run shows the default engine. Ask support to switch it on, then rerun the pitch conditions.
- **The trial deletes everything when it ends,** after 14 days.

## How to rerun

See `bakeoff/README.md`. `python3 -I bakeoff/scripts/score.py` rebuilds the table in `bakeoff/results/score.md` from every engine's results. `bakeoff/scripts/ours-keylock.ts` tests the current engine without overwriting the first run in `ours.json`.
