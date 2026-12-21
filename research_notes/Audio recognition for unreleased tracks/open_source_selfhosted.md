# Open-source and self-hosted audio fingerprinting for a private catalog of unreleased techno (Dubplate)

Research date: 2026-12-10. GitHub stats (stars, last commit, license, open issues) were pulled live with the GitHub API on this date. Where a number comes from a paper, the measurement conditions are given next to it.

## Panako (Joren Six): which versions handle pitch shift / time stretch, accuracy under speed change, license, stack, maintenance, DJ-mix evaluations

### Takeaway
Panako 2.x (2021+) is the only mature, maintained, self-hostable open-source system built to match audio after speed-up, time-stretch and pitch-shift. In the author's own FMA test it keeps roughly 85-93% top-1 true positives for 20 s queries across about ±8% modification (CDJ pitch-fader range). The old 1.x version did badly on real DJ mixes. It is AGPL-3.0 (plus an AGPL Gaborator dependency), Java/JNI, CLI-only with no HTTP API, and maintained "in bursts" by one academic.

### Cited Findings
- **Status (live GitHub, 2026-12-10):** JorenSix/Panako is AGPL-3.0, Java, 280 stars, 12 open issues, not archived. The last commit was 2026-09-17 (a merged external PR, #57). The only tag is "joss". - [GitHub API: JorenSix/Panako](https://github.com/JorenSix/Panako)
- **Version history:** 1.5 (2016) and 1.6 (2017, added a simplified Chromaprint and Haitsma-Kalker baselines). 2.0 (2021) was a major overhaul: storage moved from MapDB to LMDB, the constant-Q transform was replaced by a Gabor transform, and the UI was removed. 2.1 (2022) moved to Gradle and Java SE 17 and added Apple M1 support. - [Panako README](https://github.com/JorenSix/Panako)
- **Stack:** JDK 11+/Java 17, LMDB via lmdbjava, and JGaborator/The Gaborator (a native C++ library through JNI). ffmpeg is needed for decoding. Windows is not supported (use WSL or Docker). Docker is supported. - [Panako README](https://github.com/JorenSix/Panako)
- **Interface:** CLI subcommands store, query, monitor, stats, config, resolve, same and delete. "Monitor" mode works on a file or the microphone, processing 25 s chunks with 5 s overlap. The README describes no HTTP server or API. - [Panako README](https://github.com/JorenSix/Panako)
- **Dependency licenses:** The Gaborator is "AGPLv3 with commercial licenses available". LMDB uses the OpenLDAP Public License, lmdbjava Apache 2.0, and the trie library BSD. The README warns that some algorithms rely on patented techniques and advises consulting an IP specialist. - [Panako README](https://github.com/JorenSix/Panako)
- **Stated limitations:** Writes to the key-value store are effectively single-threaded. Deleting many entries may unbalance the B-tree. Development "happens in bursts", and responses to issues can take months. - [Panako README](https://github.com/JorenSix/Panako)
- **Panako 2.0 headline number (ISMIR 2021 late-breaking demo):** the top-1 true positive rate for 20 s queries sped up by 10% rose from 18% (Panako 2014) to 83% (Panako 2021). Setup: the evaluation indexes 80% of an FMA folder, and queries are random 10 s and 20 s fragments that are time-stretched, pitch-shifted, sped up or filtered. - [Six, "Panako 2.0", ISMIR 2021 LBD](https://archives.ismir.net/ismir2021/latebreaking/000039.pdf)
- **Panako 2.0 curve (Figure 2, 20 s queries, FMA; values read approximately from the plot):**
  - For time-stretch, pitch-shift and speed-up between about 92% and 108%, P2021 stays at roughly 85-95% top-1.
  - Time-stretch stays around 84-90% even at 84% and 116%.
  - At 84%, pitch-shift is about 72% and speed-up about 56%. Speed-up is about 74% at 116%.
  - The Shazam-style Wang 2003 baseline falls to roughly 0-5% beyond about ±4% speed change.
  - Panako 2014 falls steeply beyond about ±2-4%.
  - [Six 2021, Fig. 2](https://archives.ismir.net/ismir2021/latebreaking/000039.pdf)
- **What changed in 2.0:** a constant-Q non-stationary Gabor transform gives finer frequency resolution. Matching became near-exact (range queries on ordered hashes in an LMDB B-tree, so off-by-one bins still match). Hashes use triplets of spectral peaks. Δt matching uses a linear regression, which tolerates linear time-stretch. - [Six 2021](https://archives.ismir.net/ismir2021/latebreaking/000039.pdf)
- **Speed:** query and indexing ran at about 40x real time on a single thread of an early-2015 dual-core i5 MacBook Pro. The README sample run stored audio at about 47-81x real time. - [Six 2021](https://archives.ismir.net/ismir2021/latebreaking/000039.pdf); [Panako README](https://github.com/JorenSix/Panako)
- **Panako 2014 (v1.x) claim:** it handles time-scale and pitch modification of "up to around 8%" with perfect specificity on 30,000 songs, per Sonnleitner et al.'s summary of the 2014 paper. - [Sonnleitner, Arzt, Widmer, ISMIR 2016](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/2/2294/files/2016/07/187_Paper.pdf)
- **Independent test (search-result summary only; I did not open the thesis):** a TU Delft thesis on movie soundtracks found Panako handled only -4% to +8% linear speed change. For pitch shift it identified -6% to +6%, except at ±3%. The Panako version used is unknown. - [TU Delft repository](https://repository.tudelft.nl/file/File_e28b1eca-4dbc-45e3-922e-7392774cf595)
- **DJ-mix evaluation (Panako v1.4, 2016):** on real DJ mixes, cut into non-overlapping 20 s queries with no temporal smoothing:
  - "Disco" set (8 club mixes, 296 references): accuracy 0.247, precision 0.452, specificity 0.746.
  - "Mixotic" set (10 techno/house mixes, 723 references): accuracy 0.360, precision 0.432, specificity 0.349.
  - In other words, Panako 1.4 claimed the wrong track in about half the cases. - [Sonnleitner et al., ISMIR 2016, Table 2](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/2/2294/files/2016/07/187_Paper.pdf)
- **Motivation and patents:** the Panako 2.0 paper names DJ-set analysis as a motivating use case but includes no DJ-mix evaluation. It notes Panako was "later found to be conceptually similar to a patented method" (US 7,627,477). - [Six 2021](https://archives.ismir.net/ismir2021/latebreaking/000039.pdf)

### Inferences
- For Dubplate's ±8% CDJ range (with or without key lock), Panako 2.x is the strongest classical open-source option. The 2016 DJ-mix results (v1.4) predate the 2021 improvements and should not be read as current performance. No one has published a DJ-mix or club-recording evaluation of Panako 2.x, so Dubplate would need to run its own.
- The AGPL licensing of both Panako and The Gaborator is the main commercial obstacle (see the licensing section). A commercial Gaborator license exists, but Panako itself would need a separate arrangement with the author or a clean-room re-implementation.
- Wrapping the CLI behind a small HTTP service is simple, but Dubplate would be building and owning the API layer itself.

### Gaps
- I found no published Panako 2.x numbers under heavy additive noise or reverb, nor club or phone-mic results.
- I found no published Panako 2.x numbers for overlapping tracks (crossfades or two tracks at once).
- Whether Joren Six offers commercial (non-AGPL) licensing of Panako itself is not stated on the README.

## Olaf (Overly Lightweight Acoustic Fingerprinting): C/WebAssembly, embedded/mobile use, robustness, license, maintenance

### Takeaway
Olaf is a small, actively maintained (v3.3.3, Oct 2026) C implementation of Shazam-style peak-pair fingerprinting. It runs on ESP32 microcontrollers, in the browser as about 75 KB of WebAssembly, and on servers with LMDB, and it would be easy to embed in a phone app. However, it is AGPL-3.0, its own docs warn about Shazam patents (now expired), and it does not handle speed or tempo changes; Panako has that algorithm. It is a poor fit for pitch-faded DJ audio.

### Cited Findings
- **Status (live GitHub, 2026-12-10):** JorenSix/Olaf is AGPL-3.0, C, 429 stars, 1 open issue. The last commit was 2026-10-16. Recent releases: v3.3.3 (2026-10-16), v3.3.2 and v3.3.1 (2026-10-01). - [GitHub: JorenSix/Olaf](https://github.com/JorenSix/Olaf)
- **Components and platforms:** a portable C core, a Zig wrapper (CLI and REST), a Python wrapper, and JavaScript/WebAssembly browser demos. The WASM module is about 75 KB and runs in an AudioWorklet. Olaf is tested on ESP32 and targets 32-bit ARM boards (some Teensy and Arduino models). Desktop builds cover Linux, macOS and Windows via Zig cross-compile. Docker images exist for amd64 and arm64. iOS is not mentioned. - [Olaf README](https://github.com/JorenSix/Olaf)
- **Storage:** LMDB on desktop. On embedded and WASM targets, an in-memory hash list compiled into a header file. - [Olaf README](https://github.com/JorenSix/Olaf)
- **Scale numbers:** fingerprinting FMA-full (100,000 tracks, about 800 GB of MP3, over 340 days of audio) produced a 15 GB database. Queries ran at about 80x real time. Indexing reached "just under 2000 times real-time" on a 96-core machine and scales linearly. - [Olaf README](https://github.com/JorenSix/Olaf); [Olaf eval README](https://github.com/JorenSix/Olaf/tree/master/eval)
- **Memory:** a 20 s query uses a few MB on desktop and under 512 kB on embedded targets. - [Olaf eval README](https://github.com/JorenSix/Olaf/tree/master/eval)
- **Robustness:**
  - The Olaf eval docs say Panako "also contains an additional algorithm which is robust against speed changes", implying Olaf's own algorithm is not.
  - The recognition benchmark cuts 5-10 s segments but publishes no accuracy numbers.
  - No noise, pitch or tempo robustness numbers are published.
  - [Olaf eval README](https://github.com/JorenSix/Olaf/tree/master/eval); [Olaf README](https://github.com/JorenSix/Olaf)
- **Speed vs Panako:** Olaf stores about 2x faster than Panako, thanks to an optimisation in the max-filtering step. - [Olaf eval README](https://github.com/JorenSix/Olaf/tree/master/eval)
- **Limitations and intent:** whole files are read into memory, only one write process is allowed (LMDB), and the core is single-threaded. The README describes the project as "a learning platform on efficient (embedded) acoustic fingerprinting algorithms". It warns that patents US7627477 B2 and US6990453 (and possibly others) cover techniques Olaf uses. The author's time "goes in activity bursts". - [Olaf README](https://github.com/JorenSix/Olaf)
- **Underlying algorithm:** Panako 2.0's update came after "close inspection of an efficient implementation of a similar algorithm [Olaf] for embedded systems". - [Six 2021](https://archives.ismir.net/ismir2021/latebreaking/000039.pdf)

### Inferences
- Technically, Olaf's C core could be compiled into an iOS static library and exposed to React Native through a custom Expo native module (a dev build, not Expo Go). That would allow on-device fingerprint extraction, with only hashes sent to the server, never audio. But AGPL obligations would then apply to the distributed app binary, and Olaf's peak-pair hashes would still fail on pitch-faded audio.
- At Dubplate scale, scaling Olaf's 15 GB per 100K tracks linearly gives roughly 150 KB per track, or about 0.75 GB for 5,000 tracks. That is trivial for a small VPS.
- Olaf is useful as a reference or prototype for an exact-speed detector (for example, recorded sets played at 0% pitch), not as the main matcher.

### Gaps
- No published Olaf accuracy numbers under noise, reverb or speed change.
- No information on an official iOS or Android build.
- Commercial licensing for Olaf is not mentioned.

## Dejavu, audfprint, Chromaprint/AcoustID (plus SoundFingerprinting): robustness, license, maintenance, typical use

### Takeaway
All three are Shazam-style or "whole-file" designs that break under CDJ speed changes. Dejavu and audfprint are MIT-licensed but stale: no substantive commits since 2020 and 2019 respectively. Chromaprint/AcoustID is actively maintained, but it is built to identify clean, whole files (deduplication and tagging) and is officially unsuited to noisy phone-mic snippets. On real DJ mixes, audfprint claimed wrong tracks very often (low specificity). None of the three is a good primary engine for Dubplate. SoundFingerprinting (.NET, MIT) is well maintained but makes no tempo or pitch claims, and its persistent server (Emy) needs a commercial license.

### Cited Findings
- **Dejavu status:** worldveil/dejavu is MIT, Python, 6,793 stars, 133 open issues. The last commit on the default branch was 2020-06-03 ("README updates"); the last push was 2024-04-22. - [GitHub: worldveil/dejavu](https://github.com/worldveil/dejavu)
- **Dejavu's own accuracy claims:**
  - 100% recall from disk.
  - From the microphone, on 45 songs: 1 s 60.0% (27/45), 2 s 95.6%, 3-4 s 97.8%, 5-6 s 100%.
  - "1-2 seconds" sufficed for 160 kbit/s Spotify played through iPhone speakers.
  - It "excels at recognition of exact signals with reasonable amounts of noise".
  - No pitch or tempo claims.
  - [Dejavu README](https://github.com/worldveil/dejavu)
- **Dejavu storage and speed:** 377 MB of fingerprints for 45 songs (5.4M fingerprints, about 8.4 MB per song), larger than the MP3s (339 MB). MySQL (default) or Postgres. Matching runs at about 3x listening speed on a single thread, with peak finding as the bottleneck. - [Dejavu README](https://github.com/worldveil/dejavu)
- **Dejavu in independent tests:**
  - **NAFP paper:** 69.6% top-1 song-level hit rate with 6 s queries on a 10K-clip DB, with queries degraded by background noise at 0-10 dB SNR plus mic and room impulse responses. NAFP scored 99.5% under the same conditions. Dejavu's fingerprints took about 400 MB versus under 40 MB for NAFP. - [Chang et al., ICASSP 2021](https://arxiv.org/pdf/2010.11910)
  - **Foundation-model paper:** 49.18% overall top-1, 25% on time stretch (0.7-1.5x) and 3% on Encodec compression (5,000 FMA references, 1,000 10 s queries). It reports 91% for Dejavu on pitch shift, which is surprising for a peak-pair hash and should be treated with caution. - [Singh et al., arXiv 2511.05399](https://arxiv.org/html/2511.05399)
- **audfprint status:** dpwe/audfprint is MIT, Python, 626 stars, 42 open issues. The last commit was 2019-09-23 (stale). - [GitHub: dpwe/audfprint](https://github.com/dpwe/audfprint)
- **audfprint on DJ mixes:** run "as published" on 20 s queries.
  - Disco set: accuracy 0.419, precision 0.513, specificity 0.487.
  - Mixotic set: accuracy 0.637, precision 0.680, specificity 0.255.
  - The authors conclude its "fingerprints are too general" (low specificity means many false claims when the track isn't in the DB). - [Sonnleitner et al., ISMIR 2016](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/2/2294/files/2016/07/187_Paper.pdf)
- **Chromaprint status:** acoustid/chromaprint is C++, 1,446 stars, 32 open issues. Releases v1.6.0 (2025-08-28), v1.6.1 (2026-07-28) and v1.6.2 (2026-10-15) show active maintenance. - [GitHub: acoustid/chromaprint](https://github.com/acoustid/chromaprint)
- **Chromaprint license:** "Chromaprint's own source code is licensed under the MIT license, but we include some parts of the FFmpeg library, which is licensed under the LGPL 2.1… As a whole, Chromaprint should be therefore considered to be licensed under the LGPL 2.1." The license of the FFT library it is built with also matters. - [Chromaprint LICENSE.md](https://github.com/acoustid/chromaprint/blob/master/LICENSE.md)
- **AcoustID server stack:** acoustid-server is MIT, Python, with commits in December 2026. acoustid-index (Zig) has no license file in the repo metadata and was last committed 2026-11-27. - [GitHub: acoustid/acoustid-server](https://github.com/acoustid/acoustid-server); [GitHub: acoustid/acoustid-index](https://github.com/acoustid/acoustid-index)
- **Chromaprint robustness:**
  - An AcoustID developer on the project mailing list says the algorithm "is not designed to handle the kind of additional noise you get when recording something using a phone/laptop microphone"; the filter training data contained only transcoded samples. - [AcoustID Google Group](https://groups.google.com/g/acoustid/c/OQ4332mbhF0/m/L8XHAMaBuI8J)
  - AcoustID identifies whole songs, not short snippets. - [Wikipedia: AcoustID](https://en.wikipedia.org/wiki/AcoustID)
  - Chromaprint is designed for clean audio, works poorly on very short snippets, and analyses only the first two minutes of a track (forum statement). - [F-Droid forum](https://forum.f-droid.org/t/music-recognition-app/15017/15)
- **SoundFingerprinting:**
  - AddictedCS/soundfingerprinting is MIT, C#/.NET, 1,047 stars, last push 2026-11-29. The latest line is 17.x. - [GitHub: soundfingerprinting](https://github.com/AddictedCS/soundfingerprinting)
  - The in-memory index needs about 5 GB of RAM per 100 hours of content. The persistent Emy server (Docker) Community Edition is "free for evaluation, development, CI and non-commercial use".
  - Speed changes of the vinyl kind can be compensated only when the percentage is known (`sourcePlaybackSpeedPercentage`). Fingerprint granularity is about 1.46 s. No accuracy numbers are given. - [SoundFingerprinting README](https://github.com/AddictedCS/soundfingerprinting)

### Inferences
- Dejavu's MySQL storage (about 8 MB per track) would mean roughly 40 GB of fingerprints for 5,000 tracks. That is workable but wasteful, and with no maintenance since 2020 and no speed or pitch handling, it is only suitable as a weekend prototype.
- Chromaprint suits upload-time deduplication (catching a label uploading the same master twice, or an unreleased track that later appears on a store). It does not suit club scans.
- SoundFingerprinting's known-percentage speed compensation could in principle be brute-forced (query at -8…+8% in steps). That multiplies query cost, and Emy's non-commercial terms rule it out without a paid license.

### Gaps
- No independent club-noise benchmark of Dejavu, audfprint or Chromaprint under a ±8% speed change was found. Their weakness there is inferred from the Wang-2003 baseline curve in the Panako 2.0 paper and from the DJ-mix study.
- I did not verify current pricing for Emy commercial licenses.

## Neural audio fingerprinting (2021-2026): methods, robustness to noise/reverb/pitch/tempo, benchmark results, hardware, pretrained-model licensing

### Takeaway
Neural fingerprints (NAFP 2021 and its successors NMFP, GraFPrint, PeakNetFP, and foundation-model fingerprints) are clearly more robust to heavy noise and reverb than peak-hash systems. Robustness to tempo and pitch comes only when those changes are included in training augmentation. The original NAFP drops to 39% under 0.7-1.5x time stretch. PeakNetFP solves time stretch (above 90% top-1 from 0.5x to 2.0x) but is untested on pitch, ignores noise in evaluation, and is licensed non-commercial. The best published all-round result (MuQ backbone: 96% time stretch, 94% pitch shift, 88% overall) has no released code. The best commercially usable starting points are GraFPrint (MIT, pretrained weights) and NMFP (GPL-3.0, pretrained weights, best real-venue robustness, actively maintained). Dubplate would almost certainly need to fine-tune or retrain with ±8% speed, time-stretch and club-noise augmentation, which takes about one day on a 24 GB GPU.

### Cited Findings
- **NAFP / "Neural Audio Fingerprint" (Chang et al., Cochlear.ai/SNU/SK Telecom, ICASSP 2021):**
  - **Method:** contrastive learning on 1 s segments (0.5 s hop), with 64- or 128-dimensional embeddings searched by FAISS IVF-PQ. Input is 8 kHz audio, 300-4000 Hz, as a log-Mel spectrogram.
  - **Training augmentations:** ±200 ms time offset, background noise at 0-10 dB SNR (AudioSet subway/metro plus pub/café recordings), mic and room impulse responses, and SpecAugment/Cutout. No pitch or tempo augmentation.
  - **Results on a 100K-song DB (about 56M segments), d=128, batch 640, exact match:** top-1 hit rate 62.2% (1 s), 83.2% (2 s), 87.4% (3 s), 92.0% (5 s), 93.3% (6 s), 95.6% (10 s). Queries were degraded with noise at 0-10 dB SNR plus impulse responses. Without augmentation the score was 0%.
  - **Cost:** DB size about 5.8 GB for 100K songs. Search takes about 1.5 s on CPU (i9-10980XE, in memory) or 0.02 s on GPU for a 10 s query. Training took about 30 h on one RTX 6000.
  - [Chang et al., arXiv 2010.11910](https://arxiv.org/pdf/2010.11910)
- **NAFP code:** mimbres/neural-audio-fp is MIT-licensed TensorFlow 2.2-2.5 code, 214 stars. The last commit (2025-08-21) is a README update. Datasets: mini 11.2 GB, full 443 GB. The README mentions no official pretrained checkpoints, and the PyTorch port is unofficial. Reproduction needs an 11 GB+ GPU and 500 GB+ of SSD. - [GitHub: mimbres/neural-audio-fp](https://github.com/mimbres/neural-audio-fp)
- **NAFP under tempo change:** 39% top-1 on time stretch (0.7-1.5x), 91% on pitch shift, 10% on Encodec, 96% on low-pass. - [Singh et al., arXiv 2511.05399](https://arxiv.org/html/2511.05399)
- **NMFP (Araz, Cortès-Sebastià, Molina, Serrà, Serra, Mitsufuji, Bogdanov; ISMIR 2025):**
  - Proposes "realistic" degradation simulation (musical signal properties, realistic room acoustics) and finds that a self-supervised triplet loss works best. Claims state-of-the-art results on synthetic degradations and on "a real-world dataset recorded with microphones in diverse music venues". - [arXiv 2506.22661](https://arxiv.org/abs/2506.22661)
  - **Code:** raraz15/neural-music-fp is GPL-3.0, last push 2026-10-28, 48 stars. Python 3.11, TensorFlow 2.13, FAISS 1.7.4, with a Docker GPU image. Pretrained models are on Zenodo, and the test audio and database were published on CSUC Dataverse in August 2026. Full training takes under a day on a 24 GB GPU. Audio is 8 kHz only. - [neural-music-fp README](https://github.com/raraz15/neural-music-fp)
  - **Scalability:** the README cites an independent ICASSP 2026 evaluation (Bhattacharjee, Pasini, Benetos) that found NMFP "the most scalable" of the systems tested. - [neural-music-fp README](https://github.com/raraz15/neural-music-fp)
- **GraFPrint (Bhattacharjee, Singh, Benetos; QMUL; ICASSP 2025):**
  - Uses a graph neural network over spectral-peak constellations, with about 18M parameters. - [arXiv 2410.10994](https://arxiv.org/pdf/2410.10994)
  - **Code:** chymaera96/GraFP is MIT, 41 stars, last commit 2025-03-31. Pretrained checkpoints and a dummy DB are on Hugging Face (chymaera96/grafp_db). It was trained on FMA-small with MUSAN noise and Aachen impulse responses, and search uses FAISS. - [GitHub: chymaera96/GraFP](https://github.com/chymaera96/GraFP)
  - **Results:** 67.82% overall top-1, 58% on time stretch (0.7-1.5x), 97% on pitch shift (±5 semitones), 17% on Encodec, 95% on low-pass. - [Singh et al., arXiv 2511.05399](https://arxiv.org/html/2511.05399)
- **PeakNetFP (Cortès-Sebastià, Martin, Molina, Serra, Hennequin; ISMIR 2025):**
  - Applies PointNet++ to sparse spectral peaks (256 3D peaks) with contrastive training on FMA-medium (10K 30 s clips), and is tested against 100K-track distractors.
  - **Results:** HR@1 above 98% for 10 s queries at 0.7-1.4x stretch, and above 90% at the extremes from 0.5x to 2.0x (5 s+ queries needed at the extremes). It is within ±0.7% of NeuralFP between 0.7 and 1.4x.
  - **Cost:** about 169k parameters versus 16.9M for NeuralFP (100x fewer), and 800 MiB versus 2,338 MiB of inference memory at batch 125 on an RTX 3090.
  - **Untested:** noise, reverb and pitch shift (pitch is named as future work). The system always returns a match (no out-of-vocabulary rejection).
  - [arXiv 2506.21086](https://arxiv.org/html/2506.21086v1)
  - **Code license:** guillemcortes/peaknetfp is **CC BY-NC-SA 4.0 (non-commercial)**, 14 stars, last commit 2025-12-05. - [GitHub: guillemcortes/peaknetfp LICENSE](https://github.com/guillemcortes/peaknetfp)
- **Foundation-model fingerprints (Singh, Bhat, Riley, Resnick, Thickstun, De Brouwer; SoundPatrol and Cornell; arXiv Nov 2025):**
  - **Method:** MuQ, MERT or BEATs backbones with a 256-dimensional projection. Trained on 300K Disco-10M samples. Augmentations: time stretch 0.7-1.5x, pitch shift ±5 semitones, MUSAN noise, Aachen reverb, filters, echo and Encodec.
  - **Test:** 5,000 FMA references and 1,000 10 s queries.
  - **Results (top-1):**
    - MuQ-unfrozen: 88.18% overall (time stretch 96, pitch shift 94, Encodec 96, low-pass 74).
    - MERT-unfrozen: 74.27% overall (time stretch 100, pitch shift 92).
    - On the segment-level Pexeso hard-medium set, MuQ-unfrozen scored track-F1 87.3, versus 81.3 for GraFPrint and 80.6 for NAFP.
  - **Not reported:** code, weights, inference cost.
  - [arXiv 2511.05399](https://arxiv.org/html/2511.05399)
- **Lightweight GNN fingerprint (arXiv 2506.14684, 2025):** mAP 44.2% with about 9% of the state-of-the-art system's trainable parameters. It reports a 16.3 percentage-point drop under large tempo changes: "large changes in tempo fundamentally alter the temporal relationships". - [arXiv 2506.14684](https://arxiv.org/pdf/2506.14684)
- **Unified track and version ID (Araz, Serrà, Mitsufuji, Serra, Bogdanov; ISMIR 2026; arXiv Aug 2026):** of seven existing models tested, none was "both accurate and robust" on both track and version identification. NMFP remained one of the strongest track-ID baselines. Code is at raraz15/unified-track-and-version-id. - [arXiv 2608.19919](https://arxiv.org/abs/2608.19919); [neural-music-fp README](https://github.com/raraz15/neural-music-fp)
- **Deezer-affiliated augmentation and denoising for peak-based fingerprinting (Akesbi, Desblancs, Martin; arXiv Oct 2023):** a realistic noise-augmentation pipeline plus a spectrogram-denoising model that improves classical peak-based fingerprinting under noise. The authors say they release both. No numbers in the abstract. - [arXiv 2310.13388](https://arxiv.org/abs/2310.13388)
- **Sample identification under pitch and tempo change (Cheston, Van Balen, Durand; arXiv Feb 2025):** a CNN trained on source-separated stems with heavy transformations recognises samples that are both pitch-shifted and time-stretched. It reports 13% higher precision than a landmark fingerprinting system on real hip-hop samples. No code link on arXiv. - [arXiv 2502.06364](https://arxiv.org/abs/2502.06364)
- **Other repo:** stdio2016/pfann (an alternative neural fingerprint implementation) has 63 stars, no license, and its last commit was 2023-03-05 (stale). - [GitHub: stdio2016/pfann](https://github.com/stdio2016/pfann)

### Inferences
- **Training data licensing:** every pretrained model above was trained on FMA, Disco-10M or similar data. The weights' own license (GraFPrint on Hugging Face, NMFP on Zenodo) must be checked separately from the code license. Training on Dubplate's own uploads is possible, but contrastive training only needs clean audio plus augmentation, so a small in-house model fine-tuned with ±8% speed, time-stretch, bass-heavy club noise and club impulse responses is realistic.
- **Hardware:** for 5,000 tracks, a NAFP-style index is tiny. Scaling 5.8 GB per 100K songs linearly gives about 0.3 GB, so brute-force inner-product search on CPU is fast without a GPU. Fingerprint extraction for 1-2 hour DJ sets is the heavier load but still manageable on CPU at this volume. A GPU is mainly needed for training or fine-tuning.
- **Rejection:** neural methods return a nearest neighbour for every query. Dubplate must add a calibrated threshold or sequence-consistency check so that tracks not in the catalogue (most of a DJ set) are not mislabelled. PeakNetFP's authors explicitly flag this as missing.

### Gaps
- No neural fingerprint paper evaluates combined ±8% speed change plus club-level noise plus two overlapping tracks.
- No neural paper evaluates on real DJ mixes (Mixotic or similar) with published numbers.
- Licenses of the MuQ and MERT backbone weights were not checked. If they are non-commercial, the foundation-model approach is blocked for a commercial product without retraining.
- Licenses of the pretrained weights for GraFPrint (Hugging Face) and NMFP (Zenodo) were not individually verified.
- Full-text numbers for NMFP (ISMIR 2025) were not extracted. Only abstract-level claims are reported here.

## Academic work on identifying tracks in DJ mixes (Sonnleitner & Widmer quads, Mixotic, UnmixDB, Kim et al.) and code availability

### Takeaway
The key DJ-mix result is Sonnleitner, Arzt and Widmer (ISMIR 2016). On real club mixes, their quad-based fingerprinter ("Qfp", robust to ±30% time and pitch scaling) reached 0.74-0.88 per-second accuracy and over 0.92 precision. audfprint and Panako 1.4 sat at 0.25-0.64 accuracy, with about 50% wrong claims. Their Mixotic dataset (CC-licensed techno and house mixes) is public and directly relevant. There is no official open-source Qfp; only an unlicensed, stale third-party Python port exists. UnmixDB and Kim et al. focus on alignment and DJ analytics more than identification.

### Cited Findings
- **Datasets in the ISMIR 2016 study:**
  - Disco set: 8 club mixes recorded from the mixing desk, 7 h 16 min, 296 reference tracks. Not public.
  - Mixotic set: 10 CC-licensed mixes from the Mixotic netlabel, 11 h 23 min, 723 reference tracks (118 actually played). Genres include Techno, Chicago House, Deep-Tech, Dub-Techno and Tech-House, with song borders annotated. Published at cp.jku.at/datasets/fingerprinting.
  - [Sonnleitner, Arzt, Widmer, ISMIR 2016](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/2/2294/files/2016/07/187_Paper.pdf)
- **Protocol:** non-overlapping 20 s queries, scored per second, with no smoothing over time. Specificity measures correct abstention on unreferenced audio. - [Sonnleitner et al. 2016](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/2/2294/files/2016/07/187_Paper.pdf)
- **Results (accuracy / precision / specificity):**

  | Set | Qfp | audfprint | Panako 1.4 |
  |---|---|---|---|
  | Disco | 0.741 / 0.917 / 0.942 | 0.419 / 0.513 / 0.487 | 0.247 / 0.452 / 0.746 |
  | Mixotic | 0.876 / 0.959 / 0.927 | 0.637 / 0.680 / 0.255 | 0.360 / 0.432 / 0.349 |

  - [Sonnleitner et al. 2016, Table 2](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/2/2294/files/2016/07/187_Paper.pdf)
- **Qfp ablations:**
  - Removing verification: Mixotic specificity falls to 0.65.
  - Shrinking the range-query neighbourhood (roughly equivalent to quantised hashes): Disco accuracy collapses to 0.18. This shows that tolerance in hash matching is what makes DJ-mix ID work.
  - With 430,000 Jamendo distractor tracks added: Disco 0.69 / 0.80 / 0.71 and Mixotic 0.83 / 0.87 / 0.56. When the reported match time ranges are respected: Disco 0.60 / 0.88 / 0.89 and Mixotic 0.76 / 0.93 / 0.80.
  - [Sonnleitner et al. 2016](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/2/2294/files/2016/07/187_Paper.pdf)
- **Qfp design:** quads of spectral peaks, inspired by astrometry.net, with continuous scale-invariant descriptors, range queries in a spatial index and a verification stage. Prior evaluation: over 95% accuracy and 99% precision on queries modified by up to ±30% in pitch and/or time, on 100,000 songs, with under 2 s per 20 s query. - [Sonnleitner et al. 2016](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/2/2294/files/2016/07/187_Paper.pdf); [DAFx-14 paper](https://www.dafx14.fau.de/papers/dafx14_reinhard_sonnleitner_quad_based_audio_fingerpr.pdf); [TASLP preprint](https://www.cp.jku.at/research/papers/preprint_TASLP2509248.pdf)
- **Qfp code availability:**
  - The PeakNetFP authors state that "QuadFP had no public implementation", so they wrote their own. In their test, their re-implementation scored about 3.6% at 0.5x stretch and about 94% for 20 s queries in its normal range. - [PeakNetFP, arXiv 2506.21086](https://arxiv.org/html/2506.21086v1)
  - The third-party mbortnyck/qfp ("Quad-based audio fingerprinting… in Python") has 43 stars, no license, and its last commit was 2018-04-13. - [GitHub: mbortnyck/qfp](https://github.com/mbortnyck/qfp)
- **Background reading:** Sonnleitner's 2017 dissertation, "Audio Identification via Fingerprinting", covers DJ-mix monitoring. - [JKU dissertation PDF](https://www.cp.jku.at/research/papers/Sonnleitner_Dissertation.pdf)
- **UnmixDB (Schwarz & Fourer, ISMIR 2018 late-breaking demo):** automatically generated beat-synchronous mixes of three CC-licensed EDM excerpts (from Sonnleitner et al.'s curation), with ground-truth placement and variants for effects and time-stretch method. Hosted on Zenodo. - [Zenodo 10.5281/zenodo.1422385](https://dx.doi.org/10.5281/zenodo.1422385); [HAL: UnmixDB](https://hal.archives-ouvertes.fr/hal-02010431)
- **Methods and datasets for DJ-mix reverse engineering (Schwarz & Fourer):** two-stage alignment (rough start and stretch-factor estimate, then a sample-precise offset), evaluated on UnmixDB. - [HAL hal-02172427](https://hal.archives-ouvertes.fr/hal-02172427)
- **André, Fourer, Schwarz (arXiv 2410.04198, 2024):** treats identification as "well handled by fingerprinting" and focuses on alignment and fade-curve estimation via multi-pass NMF. - [arXiv 2410.04198](https://arxiv.org/abs/2410.04198v1)
- **Kim, Choi, Sacks, Yang, Nam (ISMIR 2020):** 1,557 real DJ mixes from 1001Tracklists (13,728 tracks, 20,765 transitions), using mix-to-track subsequence alignment with features "less sensitive to the tempo or key change". Code is mir-aidj/djmix-analysis (66 stars, no license, last push 2020-10). The dataset is mir-aidj/djmix-dataset (last push 2022-09). - [arXiv 2008.10267](https://arxiv.org/abs/2008.10267); [GitHub: mir-aidj/djmix-analysis](https://github.com/mir-aidj/djmix-analysis); [GitHub: mir-aidj/djmix-dataset](https://github.com/mir-aidj/djmix-dataset)
- **Panako 2.0 citations:** the paper cites [5]-[7] (Sonnleitner 2016, UnmixDB, Kim et al. 2020) as DJ-set analysis use cases for speed-robust fingerprinting. - [Six 2021](https://archives.ismir.net/ismir2021/latebreaking/000039.pdf)

### Inferences
- The Mixotic set is an ideal free benchmark for Dubplate: same genre, real DJ mixes, public references. Before committing, the team should run Panako 2.x, NMFP or GraFPrint (fine-tuned) and any custom system on it, using the same 20 s, per-second protocol, so the results compare directly with the 2016 numbers.
- The 2016 study shows that specificity (not claiming a wrong track) is the hard part in DJ mixes. For Dubplate, a false "ID" of an unreleased track is worse than "no match", so verification and temporal smoothing matter as much as the hash type.

### Gaps
- I found no source for "Schweiger et al." in the DJ-mix identification literature. The name may be a confusion with Sonnleitner or Schwarz.
- No published identification accuracy on UnmixDB was found.
- No official Qfp code, and no indication of whether the JKU group would license it.

## Self-hosting reality: cost, index size, query time at 1,000-5,000 tracks, build effort, risks

### Takeaway
At 1,000-5,000 tracks and a few thousand scans a month, any of these systems fits on a single small server. Index sizes run from hundreds of MB to a few GB, and queries take well under a second for 10-20 s clips. A 1-2 hour DJ set takes minutes per file on one core. The real cost is engineering: none of the classical systems ships a production upload and match API, the neural ones ship research code (TensorFlow/PyTorch plus FAISS), and none is validated on club phone-mic audio with pitch-faded overlapping tracks. Expect to build your own evaluation set and tune thresholds.

### Cited Findings
- **Index size per track (published measurements):**

  | System | Published measurement | Source |
  |---|---|---|
  | Olaf | 15 GB for 100K FMA tracks | [Olaf README](https://github.com/JorenSix/Olaf) |
  | NAFP (d=128) | 5.8 GB for 100K songs (56M 1 s segments) | [Chang et al. 2021](https://arxiv.org/pdf/2010.11910) |
  | NAFP (d=64, quantised) | under 40 MB, vs about 400 MB for Dejavu, on 10K 30 s clips | [Chang et al. 2021](https://arxiv.org/pdf/2010.11910) |
  | Dejavu | 377 MB for 45 songs | [Dejavu README](https://github.com/worldveil/dejavu) |
  | SoundFingerprinting (in memory) | about 5 GB RAM per 100 h of audio | [SoundFingerprinting README](https://github.com/AddictedCS/soundfingerprinting) |

- **Query and indexing speed (published measurements):**

  | System | Published measurement | Source |
  |---|---|---|
  | Panako 2.x | about 40x real time single-thread on a 2015 dual-core laptop | [Six 2021](https://archives.ismir.net/ismir2021/latebreaking/000039.pdf) |
  | Olaf | about 80x real time at 100K tracks; indexing under 2000x real time on 96 cores | [Olaf README](https://github.com/JorenSix/Olaf) |
  | NAFP | about 1.5 s CPU / 0.02 s GPU per 10 s query at 100K songs; on-disk search about 2x slower than in-memory | [Chang et al. 2021](https://arxiv.org/pdf/2010.11910) |
  | Qfp | under 2 s per 20 s query at 100K songs | [Sonnleitner et al. 2016](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/2/2294/files/2016/07/187_Paper.pdf) |
  | Dejavu | about 3x listening speed | [Dejavu README](https://github.com/worldveil/dejavu) |

- **Operational constraints:**
  - Panako and Olaf use LMDB, which allows one writer only. Their cores are single-threaded or have single-threaded writes. Deletion can unbalance the B-tree. - [Panako README](https://github.com/JorenSix/Panako); [Olaf README](https://github.com/JorenSix/Olaf)
  - Panako has no HTTP API. Olaf has a Zig REST wrapper. - [Panako README](https://github.com/JorenSix/Panako); [Olaf README](https://github.com/JorenSix/Olaf)
- **Maintenance risk:**
  - Panako and Olaf are maintained by one person, in bursts, with months-long issue latency. - [Panako README](https://github.com/JorenSix/Panako); [Olaf README](https://github.com/JorenSix/Olaf)
  - Dejavu (last commit 2020) and audfprint (2019) are stale. - [GitHub: worldveil/dejavu](https://github.com/worldveil/dejavu); [GitHub: dpwe/audfprint](https://github.com/dpwe/audfprint)
  - Neural repos are research code. NAFP pins TF 2.2-2.5 and FAISS 1.6.5. NMFP warns about TensorFlow multiprocessing hangs. - [mimbres/neural-audio-fp](https://github.com/mimbres/neural-audio-fp); [raraz15/neural-music-fp](https://github.com/raraz15/neural-music-fp)
- **Neural training cost:** NAFP took about 30 h on one RTX 6000. NMFP takes under a day on a 24 GB GPU. - [Chang et al. 2021](https://arxiv.org/pdf/2010.11910); [neural-music-fp README](https://github.com/raraz15/neural-music-fp)

### Inferences
- **Sizing for 5,000 tracks (about 500 h of audio at 6 min average; linear extrapolation):**

  | System | Estimated index for 5,000 tracks |
  |---|---|
  | Olaf / Panako | about 0.75 GB (LMDB) |
  | NAFP d=128 | about 0.3 GB |
  | SoundFingerprinting | about 25 GB RAM |
  | Dejavu | about 40 GB (MySQL) |

  A single 4-8 vCPU / 8-16 GB RAM VPS (tens of USD per month) would handle a few thousand phone scans a month for Panako, Olaf or neural search. A neural fine-tune needs a GPU for a day; renting a 24 GB cloud GPU (tens of USD per run) beats buying one.
- **DJ-set processing:** a 2-hour set at Panako's about 40x real time is about 3 minutes single-threaded. At Olaf's about 80x it is about 1.5 minutes. A neural extractor on CPU is likely in the same order of magnitude, but unmeasured here. Sets can be chunked (Panako's monitor uses 25 s windows with 5 s overlap) and parallelised across cores.
- **Build effort:** for a 1-3 person team, expect roughly:
  1. An upload pipeline (decode, fingerprint, store; audio kept encrypted or deleted after fingerprinting).
  2. A match API (accepting fingerprints or short audio from the phone).
  3. Long-file segmentation and temporal smoothing for sets.
  4. Threshold calibration for false-positive control.
  5. A private test set of club recordings and DJ sets.

  The fourth and fifth items are where the accuracy risk sits. These are engineering estimates, not sourced.
- **Privacy:** with self-hosting, audio never leaves Dubplate's servers. If the phone extracts fingerprints (hashes or embeddings) on-device, query audio need not leave the phone either.

### Gaps
- No public benchmark gives server cost for these systems specifically. The figures above are extrapolations.
- No published phone-mic-in-club evaluation exists for any open-source system.

## Could fingerprinting run on the phone (React Native/Expo, iOS first)?

### Takeaway
Yes, in principle. Olaf's C core already runs on microcontrollers and as about 75 KB of WASM, and compact neural fingerprinters (PeakNetFP at about 169k parameters) are small enough for on-device inference. However, the options that are both robust and license-clean for a closed-source app are limited: Olaf and Panako are AGPL and Olaf is not speed-robust, PeakNetFP is non-commercial, and NMFP is GPL. In practice, a team would ship either a self-written peak or triplet extractor, or a self-trained small neural model (for example via Core ML) inside an Expo native module.

### Cited Findings
- **Olaf:** runs on ESP32 and ARM microcontrollers with under 512 kB of memory, and in browsers as about 75 KB of WebAssembly in an AudioWorklet. iOS and Android are not mentioned. - [Olaf README](https://github.com/JorenSix/Olaf); [Olaf eval README](https://github.com/JorenSix/Olaf/tree/master/eval)
- **Compact neural models:** PeakNetFP has about 169k parameters and NeuralFP about 16.9M. - [PeakNetFP, arXiv 2506.21086](https://arxiv.org/html/2506.21086v1)
- **Precedent:** Google's "Now Playing: continuous low-power music recognition" (NeurIPS 2017 workshop) is the on-device neural fingerprinting precedent that NAFP builds on. - [Chang et al. 2021, refs](https://arxiv.org/pdf/2010.11910)
- **Chromaprint:** a C/C++ library under LGPL 2.1 as a whole (MIT own code). - [Chromaprint LICENSE.md](https://github.com/acoustid/chromaprint/blob/master/LICENSE.md)

### Inferences
- On-device extraction means only compact fingerprints are uploaded. That saves bandwidth and strengthens privacy, but it ties the fingerprint version to the app version, so server-side reindexing must stay in sync. A pragmatic first version sends a 10-20 s compressed clip to the self-hosted server, with on-device extraction later.
- Distributing an AGPL or GPL library inside the iOS app binary triggers source-disclosure obligations for the app. App Store distribution of GPL code is also historically contentious. Keep copyleft code server-side only, or avoid it.

### Gaps
- I found no published iOS or React Native integration of Olaf, Panako, NMFP or GraFPrint.
- I found no on-device latency figures for these neural models.

## Licensing traps: AGPL/GPL for a closed-source commercial backend and app; Shazam-style landmark patents

### Takeaway
The two core Shazam/Landmark patents cited by Olaf and Panako are now expired: US 6,990,453 (adjusted expiration 2024-01-07) and US 7,627,477 (adjusted expiration 2025-03-31), per Google Patents. The remaining trap is copyleft. Panako, Olaf and The Gaborator are AGPL-3.0, so running modified versions as a network service obliges offering source to users. NMFP is GPL-3.0. PeakNetFP is CC BY-NC-SA, which bars commercial use. Chromaprint is effectively LGPL-2.1. MIT-licensed options include Dejavu, audfprint, NAFP code, GraFPrint code and SoundFingerprinting core, though Emy is non-commercial.

### Cited Findings
- **US 6,990,453 B2** ("System and methods for recognizing sound and music signals in high noise and distortion"): priority 2000-07-31, filed 2001-04-20. Status "Expired - Lifetime", adjusted expiration 2024-01-07. Current assignee Apple Inc. (originally Landmark Digital Services). - [Google Patents US6990453B2](https://patents.google.com/patent/US6990453B2/en)
- **US 6,990,453 continuations:** US7346512, US7865368, US8190435, US8386258, US8700407, US9401154, US9899030 and US10497378. Their individual status was not shown. - [Google Patents US6990453B2](https://patents.google.com/patent/US6990453B2/en)
- **US 7,627,477 B2** ("Robust and invariant audio pattern matching"): priority 2002-04-25, filed 2004-10-21. "Expired - Lifetime", adjusted expiration 2025-03-31. Assignees listed as Shazam Investments Ltd and Apple Inc. Google notes its status data is not a legal conclusion. - [Google Patents US7627477B2](https://patents.google.com/patent/US7627477B2/en)
- **Patent warnings in the projects:** Olaf's README warns that US7627477 B2 and US6990453 cover techniques it uses. Panako's README warns about patents generally. Panako 2.0's paper says Panako is "conceptually similar" to the method in US 7,627,477. - [Olaf README](https://github.com/JorenSix/Olaf); [Panako README](https://github.com/JorenSix/Panako); [Six 2021](https://archives.ismir.net/ismir2021/latebreaking/000039.pdf)
- **Project licenses (live GitHub metadata or license files):**

  | Project | License | Source |
  |---|---|---|
  | Panako | AGPL-3.0 | [Panako](https://github.com/JorenSix/Panako) |
  | Olaf | AGPL-3.0 | [Olaf](https://github.com/JorenSix/Olaf) |
  | The Gaborator | AGPLv3, commercial license available | [Panako README](https://github.com/JorenSix/Panako) |
  | NMFP | GPL-3.0 | [neural-music-fp](https://github.com/raraz15/neural-music-fp) |
  | PeakNetFP | CC BY-NC-SA 4.0 | [peaknetfp](https://github.com/guillemcortes/peaknetfp) |
  | Chromaprint | LGPL-2.1 as a whole | [Chromaprint](https://github.com/acoustid/chromaprint/blob/master/LICENSE.md) |
  | Dejavu | MIT | [Dejavu](https://github.com/worldveil/dejavu) |
  | audfprint | MIT | [audfprint](https://github.com/dpwe/audfprint) |
  | NAFP code | MIT | [neural-audio-fp](https://github.com/mimbres/neural-audio-fp) |
  | GraFPrint code | MIT | [GraFP](https://github.com/chymaera96/GraFP) |
  | SoundFingerprinting core | MIT | [SoundFingerprinting](https://github.com/AddictedCS/soundfingerprinting) |
  | Emy Community Edition | non-commercial | [SoundFingerprinting](https://github.com/AddictedCS/soundfingerprinting) |
  | pfann, qfp port, djmix-analysis | no license (all rights reserved by default) | [pfann](https://github.com/stdio2016/pfann); [qfp](https://github.com/mbortnyck/qfp); [djmix-analysis](https://github.com/mir-aidj/djmix-analysis) |

- **AGPL-3.0 Section 13 ("Remote Network Interaction"):** if you modify the program, users interacting with it remotely over a network must be offered the Corresponding Source of your modified version. - [GNU AGPL-3.0 text](https://www.gnu.org/licenses/agpl-3.0.html)

### Inferences
- **Using Panako or Olaf server-side:** running them unmodified as separate processes (invoked via CLI) from a proprietary API is a common pattern for limiting AGPL scope, but it is legally debated. Any modification (tuning hashes, adding an HTTP layer inside the program) would need to be published to users who query it. Linking AGPL code into the closed backend or the iOS app would extend obligations to that code. Get legal review, or ask Joren Six for a commercial license (plus a Gaborator commercial license for Panako).
- **Re-implementation:** with the core Landmark patents expired, a clean-room re-implementation of Shazam-style or Panako-style triplet hashing, informed by the published papers rather than the AGPL source, is a realistic licence-clean path. Patent risk from other, later patents (continuations, Philips/Haitsma-Kalker, quad-based methods) was not assessed.
- **GPL-3.0 (NMFP):** GPL has no network clause, so running NMFP only on Dubplate's own servers without distributing it likely creates no source-release duty. Shipping it in the app would. This is a standard reading, not legal advice.
- **PeakNetFP:** under CC BY-NC-SA, it is usable only for internal research or prototyping, not production, unless the authors grant a license. Its authors include Deezer and BMAT-affiliated researchers per the copyright line, so a commercial conversation might be possible.

### Gaps
- Expiration status of the US 6,990,453 continuations (for example US 8,190,435, US 9,899,030, US 10,497,378) was not individually verified. As continuations of a 2001 filing they are likely expired or near expiry (20 years from the earliest non-provisional filing plus any term adjustment), but this is unconfirmed.
- Non-US counterparts (EP1504445B1 and others) and patents on quad-based or neural fingerprinting were not checked.
- Licenses of pretrained weights (GraFPrint on Hugging Face, NMFP on Zenodo, MuQ/MERT backbones) were not verified.
