# Music recognition in real club conditions and on DJ mixes: evidence, DJ track-ID products, capture design

Research date: 2026-12-10. Items dated before 2024 are marked **[pre-2024, possibly outdated]**. "Measured" means a controlled test with stated numbers. "Anecdote/vendor" means user reports, marketing, or blogs from companies selling competing tools.

---

## 1. What tests, reviews and user reports say about Shazam and others in loud clubs and on DJ mixes

### Takeaway
No independent, published measurement of Shazam (or Beatport Track ID, Trakd, etc.) in a real club with a phone mic was found. The best measured evidence is academic. On real DJ mixes recorded **directly from the mixing desk** (no room noise), a Shazam-style landmark fingerprinter got only **42% to 64% of identifiable seconds right**, and when it did claim a match it was wrong about half the time on one dataset. Everything else (pitched tracks, blends, sub-bass, clipping) is anecdote or vendor content. Those sources agree that **mixing and pitching, not crowd noise, are the main failure causes**, and that unreleased "IDs" are simply absent from catalogs.

### Cited Findings

**Measured (academic, line-recorded mixes, not phone-in-club)**
- Sonnleitner, Arzt & Widmer (ISMIR 2016), "Landmark-based audio fingerprinting for DJ mix monitoring," tested three fingerprinters on real DJ mixes, using non-overlapping 20 s queries scored per second with **no temporal smoothing**. The systems were Audfprint (an open-source Shazam/Wang-style peak-pair landmark system), Panako (v1.4), and their quad-based "Qfp". - [Sonnleitner et al., ISMIR 2016 PDF](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/2/2294/files/2016/07/187_Paper.pdf) **[pre-2024, but still the main public benchmark on real DJ mixes]**
  - **"Disco set"**: 8 mixes performed in discotheques and recorded digitally from the DJ mixing desk, about 7 h 16 min in total, mixed genres (pop/rock/electronic/German folk), 296 reference tracks. Results: Audfprint (Shazam-style) **accuracy 0.419, precision 0.513, specificity 0.487**. Panako **0.247 / 0.452 / 0.746**. Qfp **0.741 / 0.917 / 0.942**. - [same](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/2/2294/files/2016/07/187_Paper.pdf)
  - **"Mixotic set"**: 10 CC-licensed mixes, 11 h 23 min in total. The artists describe them as Techno, Chicago House, Deep-Tech, Dub-Techno and Tech-House. There are 723 reference tracks, 118 of them actually played. Results: Audfprint **0.637 / 0.680 / 0.255**. Panako **0.360 / 0.432 / 0.349**. Qfp **0.876 / 0.959 / 0.927**. - [same](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/2/2294/files/2016/07/187_Paper.pdf)
  - The authors' words: on the disco set "just between 25% and 74% of detectable seconds were assigned to the correct reference track". Audfprint and Panako "claim a wrong track in around 50% of the cases where the correct track should be identifiable". Audfprint's low specificity "indicates that its fingerprints are too general". - [same](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/2/2294/files/2016/07/187_Paper.pdf)
  - Scaling the reference DB to **430,000 tracks** (Jamendo) dropped Qfp to acc 0.69 / prec 0.80 / spec 0.71 (disco) and 0.83 / 0.87 / 0.56 (mixotic). The conclusion was that larger catalogs bring more false positives on DJ mixes. - [same](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/2/2294/files/2016/07/187_Paper.pdf)
  - Song-border annotations "cannot be exact" because of "long fading regions and sometimes very homogeneous track transitions". - [same](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/2/2294/files/2016/07/187_Paper.pdf)
- A JKU dissertation (Sonnleitner) reports that recognition accuracy "drops considerably" on DJ mixes compared with manually modified test signals. The exact numbers were not extracted because the PDF was too large to fetch. - [Sonnleitner dissertation, JKU](https://www.cp.jku.at/research/papers/Sonnleitner_Dissertation.pdf) (via search snippet) **[pre-2024]**

**Industry field report (radio monitoring with ACRCloud; anecdote from a vendor partner, not a controlled test)**
- Spinitron (a radio playlist service using ACRCloud recognition), staff post dated 27 Feb 2024: "one of their three CD players had a pitch set less than 1% off and that was enough to defeat recognition". Also: "recognition can fail if speed is very stable but just a percent off". And: "Either pitch shift or time stretch will affect recognition". Also suspects clipping from "improper gain staging" hurts recognition. - [Spinitron forum, 2024-02-27](https://forum.spinitron.com/t/poor-recognition-performance-in-specific-programs/1220)
- An earlier Spinitron staff post (3 Jun 2020) calls pitch shift "a likely suspect known to mess with fingerprint matching" for pre-recorded shows. - [Spinitron forum, 2020-06-03](https://forum.spinitron.com/t/recognition-fails-for-some-pre-recorded-shows-pitch-shift/169) **[pre-2024]**

**Press, anecdote and vendor blogs (not measured)**
- 2013: Spin wrote that Shazam is "notoriously spotty" with re-pitched records. - [Spin, Feb 2013](https://spinmagazine.com/2013/02/shazam-adds-15-million-dance-tracks-database/) (via search snippet) **[pre-2024]**
- 2013: Shazam said it could identify tracks "even if it has been sped up or slowed down" (NYT passage quoted by DJ TechTools). This is a marketing claim with no numbers. - [DJ TechTools, 2013-02-06](https://djtechtools.com/2013/02/06/shazam-to-integrate-beatports-catalog-for-during-mix-track-ids/) **[pre-2024]**
- Vendor blogs from 2025-26, all selling DJ-mix ID tools, give the same causes. Blends layer two pitched recordings; beatmatching changes tempo; EQ, loops and crossfades break fingerprints; unreleased "ID - ID" tracks have no catalog entry. One argues it is "rarely about background noise", meaning mixing matters more than the room. Advice includes using Shazam during clean single-track sections, and noting that broadcast or livestream recordings work better than phone-from-floor recordings. - [Setlist.ID](https://setlist.id/shazam-not-working); [Set79](https://set79.com/blog/why-shazam-doesnt-work-on-dj-mixes); [TrackRadar](https://trackradar.ai/blog/does-shazam-work-on-dj-mixes); [CrateWire](https://cratewire.com/compare/shazam-for-dj-sets)
- Fallback culture: posting a timestamp to r/DJs or r/EDM, or checking 1001Tracklists, is the common route for IDs, white labels and dubplates. - [arhfoundation guide (via search snippet)](https://www.arhfoundation.org/identify-dance-tune-dj-set); [DJ TechTools 2015 "trainspotting"](https://djtechtools.com/2015/10/08/dj-trainspotting-how-to-find-out-what-a-dj-is-playing/) **[pre-2024]**
- Beatport Track ID (launched May 2026): no independent hands-on accuracy test was found as of Dec 2026. Pages claiming "99% match rate" or "8.5/10 accuracy" (musicreview.site, swiftpath.site) give no methodology and look low-quality, so they were excluded. - [search check, see weraveyou critique, 2026-05-13](https://weraveyou.com/2026/05/beatport-track-id-music-recognition-dj-2026/)
- TrackSniff (DJ-mix scanner, launched Aug 2025): Digital DJ Tips "haven't had time to test it". London's On The Rise DJ Academy reported mixed results: it got well-known tracks right but misidentified several, "especially piano-heavy house". - [Digital DJ Tips, updated 2026-02-17](https://www.digitaldjtips.com/tracksniff-shazam-alternative/)
- MixesDB's tester note on ACRCloud File Scanning: "very detailed" output on a full set, but "a few false positives". - [MixesDB Help:Tracklist Generation Tools, modified 2025-04-23](https://www.mixesdb.com/w/Help:Tracklist_Generation_Tools)

### Inferences
- The ISMIR 2016 numbers are an **upper bound for phone-in-club conditions**. The mixes were captured from the desk, so there was no room reverb, crowd noise, mic clipping or sub-bass overload, and queries were 20 s long. In a club with a phone, a Shazam-style system will likely do worse than 42-64% per-second accuracy unless it votes across many queries.
- **False positives matter as much as misses** for Dubplate. On DJ mixes, landmark systems confidently returned the wrong track about 30-50% of the time they claimed a match. Repetitive techno also raises cross-track confusion. A fair test must score precision and specificity (correctly saying "not in DB"), not just hit rate.
- The Spinitron <1% anecdote suggests that a default commodity-ACR setup can break at pitch offsets far smaller than CDJ ranges (±6/8/16%). This is not proof that ACRCloud's pitch-tolerant modes fail.

### Gaps
- No published controlled test of Shazam, Beatport Track ID, Trakd, ACRCloud or seeqnc using **phone recordings in a live club** (SPL, distance, overlap) was found.
- No numbers for Shazam's own pitch/tempo tolerance; Apple does not publish them.
- Reddit threads (r/DJs, r/Beatmatch, r/Techno) and Hacker News were not surfaced directly by search, so community sentiment here is second-hand.

---

## 2. DJ-focused ID products: recognition provider, pitch/blend handling, unreleased/private support

### Takeaway
Most DJ-mix ID products are thin layers over **ACRCloud, Shazam (official ShazamKit or the unofficial ShazamIO), AudD or Gracenote**. Most add sliding-window scanning, community tracklists, or both. Beatport Track ID (May 2026, built with seeqnc) is the only major product explicitly marketed for pitch tolerance and multi-track blend detection, and it publishes no accuracy numbers. **Trakd** is the only consumer app found that explicitly handles unreleased IDs: it checks "trakd's own library of unreleased IDs first". The listing does not say whether labels upload audio, and it reads as community-driven. No product was found where **labels privately upload unreleased audio for fan scanning**, which is Dubplate's core proposition.

### Cited Findings

**Beatport Track ID (launched 12 May 2026)**
- It launched in the Beatport iOS and Android app on 12 May 2026. It is built with **seeqnc**, which describes itself as an AI-powered music recognition and analytics company focused on copyright transparency and monetisation, based in Vienna and Berlin. - [Bandwagon](https://www.bandwagon.asia/articles/beatport-launches-track-id-a-new-music-discovery-tool-built-for-djs-club-sets); [RouteNote, 2026-05-14](https://routenote.com/blog/beatport-music-recognition-feature-track-id/); [Billboard (via search snippet)](https://www.billboard.com/pro/beatport-track-id-music-recognition-tool-loud-environments/)
- Claims: "improved tolerance for pitch-shifted tracks", "multi-track detection during blends", recognition across versions (edits/remixes), and optimisation for loud venues and live recordings. **No accuracy figures**, no catalog size, and no statement on unreleased or promo tracks. Results go into a Track ID history linked to preview and purchase. - [RouteNote, 2026-05-14](https://routenote.com/blog/beatport-music-recognition-feature-track-id/)
- CRO Helen Sartory framed it as "building the foundations for accurate setlist reporting - helping pay out missing performance royalties", and as showing labels where their music is played live. This is future intent, not a current feature. - [RouteNote](https://routenote.com/blog/beatport-music-recognition-feature-track-id/)
- Critique: the main risk is adoption ("DJs already use Shazam"). The article also notes that DVS1's Aslice, a setlist-royalty platform, shut down in 2024. No hands-on tests. - [We Rave You, 2026-05-13](https://weraveyou.com/2026/05/beatport-track-id-music-recognition-dj-2026/)
- seeqnc's CEO/co-founder is listed as Bernhard Famler. This comes from a search snippet of an ADE speaker page and was not opened. - [ADE](https://www.amsterdam-dance-event.nl/en/artists-speakers/bernhard-famler/22852/)

**Trakd ("trakd - The Tracklist App", iOS)**
- Version 1.0 is dated "Apr 11" and 1.7.5 "Dec 1". The listing shows no year; the app ID range suggests 2025-26. It has 46 ratings, averaging 4.7. - [App Store (US)](https://apps.apple.com/us/app/trakd-the-tracklist-app/id6759996199)
- Recognition: one App Store listing and search summaries say "audio fingerprinting… powered by ACRCloud". - [App Store (CA), via search](https://apps.apple.com/ca/app/trakd-track-ids-sets/id6759996199). The current US listing does **not** name a vendor. Its v1.5 (Aug 19) notes say it "rebuilt track identification with a new matching engine and an additional recognition source", and v1.7 (Nov 14) says it "names edits and remixes correctly". - [App Store (US)](https://apps.apple.com/us/app/trakd-the-tracklist-app/id6759996199). *The listings conflict; the current provider mix is unverified.*
- Unreleased: "It checks trakd's own library of unreleased IDs first, then the full catalog". The developer says unreleased IDs are flagged rather than guessed. Users name unfound IDs and contributions are public. There are verified-artist badges and a DJ claim flow (v1.3.0), but **no explicit label/artist audio upload** is described. - [App Store (US)](https://apps.apple.com/us/app/trakd-the-tracklist-app/id6759996199); [trakthat.app guide](https://trakthat.app/guides/find-unreleased-track-id). An independent blog notes these unreleased-ID claims are untested. - [Tracknack](https://tracknack.com/blog/dj-set-id-tracks)
- Other features: it can record a whole set with the phone in a pocket and screen locked, building the tracklist as it plays, and can build a tracklist from a pasted YouTube or SoundCloud link. Pricing: Pro $6.99/mo or $49.99/yr; Unlimited $14.99/mo or $129.99/yr. - [App Store (US)](https://apps.apple.com/us/app/trakd-the-tracklist-app/id6759996199)

**1001Tracklists**
- Described by third parties as a community database where fans type tracklists by hand. **No evidence was found of its own audio-recognition or auto-tracklisting engine, or of an ACRCloud partnership.** - [TrackRadar](https://trackradar.ai/blog/how-to-identify-tracks-from-dj-mixes); [search check](https://tracksniff.com/blog/how-to-find-tracklists-from-dj-sets/)
- Its data was used for research: 1,557 mixes, 13,728 tracks and 20,765 transitions aligned to source tracks (Kim et al., ISMIR 2020). - [arXiv 2008.10267](https://arxiv.org/abs/2008.10267v1) **[pre-2024]**

**Mixcloud**
- Partnered with Gracenote to scan uploads and identify copyrighted audio for royalty reporting. The PR Newswire release ID suggests late 2017, and MixesDB calls these "~2018 reports, unverified". - [PR Newswire](https://prnewswire.com/news-releases/mixcloud-taps-gracenote-for-advanced-music-recognition-to-improve-royalty-payment-process-for-rights-holders-300573650.html); [RouteNote](https://routenote.com/blog/?p=13556); [MixesDB](https://www.mixesdb.com/w/Help:Tracklist_Generation_Tools) **[pre-2024]**
- Earlier, Mixcloud sent audio to Juno Download for identification, which returned tracklists with start/stop times ("Shazam for radio"; date not verified, likely early 2010s). - [Hypebot](https://www.hypebot.com/?p=21791) **[pre-2024]**
- Mixcloud Premium's sales page claims full tracklists; MixesDB says usability is "still to be checked". - [MixesDB](https://www.mixesdb.com/w/Help:Tracklist_Generation_Tools)

**SoundCloud / YouTube / hearthis.at**
- YouTube: Content ID claims give uploaders timestamps, and "Music in this video" lists tracks without timestamps. hearthis.at uses ACRCloud fingerprinting for Premium tracklists. - [MixesDB, 2025-04-23](https://www.mixesdb.com/w/Help:Tracklist_Generation_Tools)
- No source was found describing SoundCloud's own fan-facing DJ-set tracklist detection.

**Dubset / MixBANK / MixSCAN (now Pex)**
- MixSCAN works in three steps: audio fingerprinting, textual fingerprinting, and final oversight by Dubset production engineers. - [Wikipedia: Dubset](https://en.wikipedia.org/wiki/Dubset)
- Pex acquired Dubset in March 2020, with reported pricing of $25-50M. Dubset fingerprinted 45M tracks from more than 50,000 rights holders. - [TechCrunch, 2020-03-05](https://techcrunch.com/2020/03/05/legalizing-remix-culture/); [MBW](https://www.musicbusinessworldwide.com/an-acquisition-you-should-care-about-pex-buys-music-rights-platform-dubset-in-25m-deal/) **[pre-2024]**
- Claims that MixSCAN was folded into Pex's Attribution Engine for sped-up or mashed-up audio come only from a wiki-style source (Grokipedia) and are unverified. A possible later Vobile acquisition of Pex is also unverified.

**Shazam (Apple)**
- The basic algorithm is Wang's landmark peak-pair hashing (ISMIR 2003), described as robust to noise and D/A degradation. - cited in [Sonnleitner et al. 2016](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/2/2294/files/2016/07/187_Paper.pdf)
- In 2013 Shazam added Beatport's catalog, about 1.5M songs per the NYT quote, to improve dance-music coverage. - [DJ TechTools, 2013-02-06](https://djtechtools.com/2013/02/06/shazam-to-integrate-beatports-catalog-for-during-mix-track-ids/) **[pre-2024]**
- **ShazamKit custom catalogs**: developers can match against their own reference signatures, which makes them technically usable for private or unreleased audio. A developer reported iOS custom-catalog query limits of min 1.0 s and max 12.0 s, and a 3 s minimum on Android. - [Apple Developer Forums](https://developer.apple.com/forums/thread/725488); [SHSignature docs](https://developer.apple.com/documentation/shazamkit/shsignature.md)

**Other DJ-set ID tools (2025-26, mostly unaudited)**
- TrackSniff: paste a YouTube/Mixcloud/SoundCloud URL or upload a file; returns a timestamped tracklist with confidence tiers (Unknown/Unclear/Possible/Likely/Verified); about 10 minutes per set; provider not disclosed. Free tier 50 recognitions/mo, Pro $9/mo. - [Digital DJ Tips](https://www.digitaldjtips.com/tracksniff-shazam-alternative/)
- RipThatSet uses ShazamIO (unofficial, reverse-engineered Shazam endpoints, with a risk of rate limits or bans) and falls back to ACRCloud. FlairMax uses Shazam and ACRCloud. Audile uses AudD and ACRCloud. TrackId.net is paid (about £20/yr) with provider not stated. ACRCloud File Scanning costs about $2.50 for a 1 h 47 min set. - [MixesDB, 2025-04-23](https://www.mixesdb.com/w/Help:Tracklist_Generation_Tools)
- Traklyst and Setlist.ID say they match fragments with ACRCloud and Shazam (self-described). - [Traklyst](https://traklyst.com/); [Setlist.ID](https://setlist.id/track-id)
- ACRCloud markets "automatic tracklist generation for dj mixes, mashups, podcasts and shows, even with pitch shifts", and says it can recognise pitch-shifted and time-shifted audio. Tolerance figures are not published. - [ACRCloud blog](https://acrcloud.com/blog/avoid-copyright-infringement-generate-tracklist-mixes-mashups-music-streaming-services/); [ACRCloud pitch-shifting blog](https://acrcloud.com/blog/pitch-shifting-supported/)
- TrackID (Sony), "Mixed In Key Track ID" and generic "DJ ID" apps: no usable sources were found in this pass (see Gaps).

### Inferences
- The competitive gap Dubplate targets, label-uploaded private unreleased references, appears **unoccupied by a major player** as of Dec 2026. Trakd's unreleased-first lookup is the nearest analogue but appears community-sourced. Beatport is the most credible incumbent threat because of its label relationships and seeqnc's copyright-monitoring focus, but nothing shows it accepts unreleased or private uploads.
- Because many competitors resell ACRCloud or Shazam, their club and mix performance probably tracks those engines' tolerance to pitch and blends. Products differentiate mainly through scanning strategy (sliding windows, whole-set recording), community curation and catalog coverage.

### Gaps
- seeqnc's algorithm (pitch range, blend handling, query length) and Beatport Track ID's catalog scope are undisclosed.
- Trakd's current recognition vendor(s), and whether labels can upload unreleased audio, are unconfirmed.
- The 1001Tracklists recognition feature (if any), SoundCloud's in-house detection, TrackID by Sony's historic provider (widely believed to be Gracenote, but not verified here), and any "Mixed In Key Track ID" product were not found or verified.
- Resident Advisor tracklist features were not researched (no results surfaced).

---

## 3. Academic and industry results on identifying tracks in DJ mixes and on noisy phone queries

### Takeaway
Classic quantized-hash systems handle only small scale changes: about 5% at best for landmark-style variants, and about 8% for Panako. Scale-robust systems such as quad fingerprints (±30%) and 2025 neural or peak-neural fingerprints (time-stretch 0.7-1.4 at above 98% top-1 on 10 s queries) are far more robust **on synthetic modifications**. On real DJ mixes the best published system still got only about 74-88% of per-second decisions right. No published benchmark covers phone recordings in loud venues of DJ mixes.

### Cited Findings

**Measured**
- **Quad-based fingerprinting** (Sonnleitner & Widmer, IEEE/ACM TASLP 2016): 100,000-song database, about 450,000 queries, scale distortions from 70% to 130% in 5-point steps (speed = vinyl-style, tempo = time-stretch, pitch = pitch-shift). Accuracy averaged over all scale factors, by query length (precision about 0.95-0.99 throughout): - [TASLP preprint](https://www.cp.jku.at/research/papers/preprint_TASLP2509248.pdf) **[pre-2024]**
  - 20 s: speed 0.984 / tempo 0.980 / pitch 0.944
  - 15 s: 0.976 / 0.969 / 0.905
  - 10 s: 0.948 / 0.929 / 0.833
  - 7.5 s: 0.908 / 0.865 / 0.735
  - 5 s: 0.770 / 0.709 / 0.563
  - 2.5 s: 0.293 / 0.281 / 0.184
- Same paper, white noise: performance stays "stable and high" down to **+15 dB SNR**, tested from −10 to +50 dB. - [TASLP preprint](https://www.cp.jku.at/research/papers/preprint_TASLP2509248.pdf)
- Same paper, effects without scale change (accuracy): bandpass 0.993, echo 0.980, tremolo 0.977, flanger 0.827, chorus 0.687, **GSM codec 0.440**. - [TASLP preprint](https://www.cp.jku.at/research/papers/preprint_TASLP2509248.pdf)
- Same paper: the hardest false positives were "different versions of a song", i.e. scale-modified, highly repetitive snippets of long electronic remixes versus originals, "a problem which is equally hard for human listeners". - [TASLP preprint](https://www.cp.jku.at/research/papers/preprint_TASLP2509248.pdf)
- Same paper, on prior art: a triplet-hash reference system (which appears to be Panako 2014) had "a true positive rate of roughly 50% for scale distortions in the range of ±5% for 20s query snippets". Google's Waveprint is "very robust to tempo changes" within ±10% but "sensitive to moderate speed changes in the range of ±2%". A landmark system with pitch-offset preprocessing (Fenet et al.) is robust to about ±5% speed changes. - [TASLP preprint](https://www.cp.jku.at/research/papers/preprint_TASLP2509248.pdf) **[pre-2024]**
- **Panako** (Six & Leman, ISMIR 2014) uses constant-Q peaks in triplets. It handles time-scale and pitch modifications "of up to ten percent" on 30,000 songs and reports the estimated shift factor. - [ISMIR 2014](https://archives.ismir.net/ismir2014/paper/000122.pdf). The ISMIR 2016 summary of the same work says "up to around 8%". - [Sonnleitner et al. 2016](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/2/2294/files/2016/07/187_Paper.pdf). Citing another study, the 2025 PeakNetFP paper says Panako resolves fewer than one third of queries after an 8% stretch and "is not suitable for short queries or extreme time stretching". - [PeakNetFP, arXiv 2506.21086](https://arxiv.org/html/2506.21086v1) **[Panako pre-2024]**
- **PeakNetFP** (arXiv 2506.21086, June 2025; ISMIR 2025 per search listing, venue not confirmed on the page) is a neural fingerprint built on sparse spectral peaks. It reports above 98% HR@1 for **10 s queries across time-stretch 0.7-1.4** and above 90% at extreme factors (0.5-2.0). It needs queries of at least 5 s to stay "systematically above 0.9". Only time-stretch was tested: **no noise, reverb or pitch-shift tests** (pitch is listed as future work). It explicitly motivates the work with DJ tempo-syncing. - [arXiv 2506.21086](https://arxiv.org/html/2506.21086v1)
- **Robust Neural Audio Fingerprinting using Music Foundation Models** (arXiv 2511.05399, Nov 2025) trains with time-stretch in [0.7, 1.5] and pitch-shift of ±5 semitones, and finds that foundation-model backbones (MuQ, MERT) beat models trained from scratch. - [arXiv 2511.05399](https://arxiv.org/abs/2511.05399v1)
- arXiv 2506.22661 (2025) argues that neural fingerprint training "unrealistically" simulates real-world degradation. - [arXiv 2506.22661](https://arxiv.org/html/2506.22661v1)
- **Real DJ mixes**: see the ISMIR 2016 results in section 1 (best accuracy 0.74 disco and 0.88 mixotic; Shazam-style 0.42 and 0.64). - [Sonnleitner et al. 2016](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/2/2294/files/2016/07/187_Paper.pdf)
- **Datasets usable for Dubplate testing**: the **mixotic set** (10 CC-licensed techno/house mixes with reference tracks and song-border annotations) was published by JKU. - [Sonnleitner et al. 2016](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/2/2294/files/2016/07/187_Paper.pdf) (dataset at cp.jku.at/datasets/fingerprinting). Kim et al. (ISMIR 2020) aligned 1,557 real mixes to tracks with features "less sensitive to tempo and key changes". - [arXiv 2008.10267](https://arxiv.org/abs/2008.10267v1) **[pre-2024]**

### Inferences
- For a ±8% CDJ range, quantized landmark hashing (Shazam-style, Panako-era) is the wrong core. Scale-invariant peak structures (quads) or neural embeddings trained with tempo and pitch augmentation are needed. Note that 2025 neural results are on clean, synthetic stretches; club noise, clipping and overlap remain unbenchmarked.
- Pitch shift (no key lock) is consistently harder than tempo-only change, even for scale-robust methods (quad accuracy at 10 s: tempo 0.93 vs pitch 0.83).
- The low accuracy on GSM codec (0.44) and chorus (0.69) suggests heavy nonlinear or modulation processing hurts most. Phone mic AGC and limiting, clipping, and DJ chorus/flanger effects are likely the closest real-world analogues. This is inferred, not tested.

### Gaps
- No academic benchmark of **phone-mic recordings in loud clubs** (SPL, distance, reverb, crowd) of DJ mixes was found.
- No published results broken down **by mix overlap ratio** (e.g., accuracy during 2-track blends vs solo) were found. ISMIR 2016 notes the problem but does not break it down.
- Kim et al. (2020) transition-length and tempo-change distributions were not extracted (only the abstract was read).
- Sonnleitner dissertation DJ-mix numbers were not extracted (file too large).

---

## 4. How CDJ/turntable pitch changes affect Shazam-style landmark fingerprints; effect of key lock

### Takeaway
Shazam-style hashes quantize absolute frequency and time deltas, so even about 1% speed change can break exact-hash matches. Field reports say "<1% off" defeated a commodity ACR setup. Published landmark variants manage only about ±2-5%, and Panako about 8-10%. **Key lock (master tempo)** changes only tempo, which scale-robust methods handle better than pitch change, but it still shifts the time-delta part of landmark hashes and adds time-stretch artifacts. Neither mode is safe at CDJ's common ±6-8% unless the matcher is built for scale changes.

### Cited Findings
- Landmark hashes (Audfprint/Wang) encode "the time-frequency position of the first peak and its distance in time and frequency to the second peak", and matching relies on "a constant time offset". - [Sonnleitner et al. 2016](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/2/2294/files/2016/07/187_Paper.pdf)
- Quantized hashes suffer aliasing when peaks "migrate into a neighbouring bin". Even unmodified queries produce false negatives, which the authors call "strong robustness limitations of quantized hashes". - [TASLP preprint](https://www.cp.jku.at/research/papers/preprint_TASLP2509248.pdf)
- When Qfp's search neighbourhood was shrunk to roughly mimic quantized hashes, accuracy on real DJ mixes collapsed from 0.74 to **0.18** (disco) and from 0.88 to **0.57** (mixotic), while precision stayed high (0.96-0.98). Rigid hashing therefore produces mostly misses on DJ mixes. - [Sonnleitner et al. 2016](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/2/2294/files/2016/07/187_Paper.pdf)
- Measured tolerance thresholds: Waveprint is sensitive at ±2% speed; landmark with pitch-offset search is robust to about ±5%; Panako-style triplets show about 50% TPR at ±5% on 20 s queries; Panako handles up to about 8-10%. - [TASLP preprint](https://www.cp.jku.at/research/papers/preprint_TASLP2509248.pdf); [Panako ISMIR 2014](https://archives.ismir.net/ismir2014/paper/000122.pdf)
- Field report: a CD player pitched "less than 1% off" defeated ACRCloud-based recognition, and DJ apps with pitch or time-stretch controls should be turned off for recognition to work. - [Spinitron, 2024-02-27](https://forum.spinitron.com/t/poor-recognition-performance-in-specific-programs/1220)
- ACRCloud docs distinguish "speed" scaling (tempo and pitch change together) from pitch shift and time stretch. ACRCloud claims pitch-shift and time-shift recognition support but publishes no range. - [ACRCloud definition of terms](https://docs.acrcloud.com/faq/definition-of-terms); [ACRCloud blog](https://acrcloud.com/blog/pitch-shifting-supported/)
- Tempo-only versus pitch-only modification on a scale-robust system (quads, 10 s query, averaged over ±30%): tempo accuracy 0.929 vs pitch 0.833. Speed (vinyl-style, no key lock) 0.948. - [TASLP preprint](https://www.cp.jku.at/research/papers/preprint_TASLP2509248.pdf)
- Quads show lower robustness to pitch scaling than to speed or tempo because spectral peak locations "are not invariant to scale changes or introduced digital artifacts", and "relevant peaks leave the observable regions" under severe scaling. - [TASLP preprint](https://www.cp.jku.at/research/papers/preprint_TASLP2509248.pdf)

### Inferences
- **Without key lock** (vinyl-style speed change of x%), every spectral peak moves by x% in frequency and every time delta scales by x%. At a typical STFT resolution, a peak in the upper-mid band moves several bins at 2-3%, so Shazam-style exact-hash matching should degrade sharply from about 1-2%. This fits the Spinitron "<1%" anecdote and the ±2-5% literature limits. This is inference from the hash design, not measured on Shazam itself.
- **With key lock** (time-stretch, pitch preserved), frequencies stay put but time deltas scale by x%. Short-span peak pairs may survive small tempo changes, while long-span pairs and time-stretch artifacts (smeared transients, phase-vocoder distortion) cause misses. Key lock therefore likely helps a landmark system modestly at ±1-3% but not at ±6-8%. This is unmeasured for commercial engines.
- For the fair test, run separate conditions: no pitch, ±2%, ±4%, ±6%, ±8%, each with key lock on and off, because the failure curves differ by mode. Pitch-shift-only (key change) can be tested too, since some DJs use key-shift features.

### Gaps
- No published measurement of Shazam's or ACRCloud's actual accuracy as a function of % speed change, or of key-lock-on versus key-lock-off on CDJs (Pioneer/AlphaTheta "Master Tempo" algorithm artifacts), was found.

---

## 5. Practical capture design for a phone in a club

### Takeaway
Measured data favour **longer queries (about 10-15 s or more) and many queries per track with temporal voting**. Accuracy on scale-modified audio falls steeply below 7.5 s and collapses at 2.5 s. Phone-side, the main levers are disabling iOS AGC and voice processing (measurement mode), managing input gain to avoid clipping, and sampling during single-track sections rather than blends. Most of this capture advice is developer-forum or vendor guidance, not controlled study.

### Cited Findings

**Clip length (measured)**
- Quad fingerprinting accuracy averaged over ±30% scaling falls from 0.98 at 20 s to 0.95 at 10 s, 0.77 at 5 s and 0.29 at 2.5 s for speed changes. Pitch changes are worse: 0.94 at 20 s, 0.83 at 10 s, 0.56 at 5 s and 0.18 at 2.5 s. - [TASLP preprint](https://www.cp.jku.at/research/papers/preprint_TASLP2509248.pdf)
- PeakNetFP needs queries of at least 5 s to stay above 0.9 at extreme stretch, and reaches above 98% at 10 s within 0.7-1.4 (clean). - [arXiv 2506.21086](https://arxiv.org/html/2506.21086v1)
- The ISMIR 2016 DJ-mix benchmark used 20 s non-overlapping windows with no smoothing. The authors note that results depend on this, and that respecting the matched sub-range changed accuracy and precision. - [Sonnleitner et al. 2016](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/2/2294/files/2016/07/187_Paper.pdf)
- ShazamKit practicalities: one developer found Shazam-catalog matches only for clips of about 3-12 s. A custom catalog reported iOS limits of 1.0-12.0 s and a 3 s minimum on Android. Apple's API offers `slices(from:duration:stride:)` to cut long audio into valid overlapping windows. - [Apple Dev Forums 728326](https://developer.apple.com/forums/thread/728326); [Apple Dev Forums 725488](https://developer.apple.com/forums/thread/725488); [SHSignature slices docs](https://developer.apple.com/documentation/shazamkit/shsignature/slices(from:duration:stride:).md)

**Multiple clips and voting (product practice, not measured)**
- Trakd records an entire set from the pocket (screen locked) and builds the tracklist as it plays. - [App Store (US)](https://apps.apple.com/us/app/trakd-the-tracklist-app/id6759996199)
- TrackSniff reports per-ID confidence tiers rather than a single answer. - [Digital DJ Tips](https://www.digitaldjtips.com/tracksniff-shazam-alternative/)

**Microphone and AGC (developer reports, mostly older)**
- Setting the iOS audio session to **Measurement mode** turns off AGC and other built-in processing. Developers report it fixed clipping, and switching back to Default re-enables AGC. - [Core Audio mailing list, Feb 2013](https://lists.apple.com/archives/coreaudio-api/2013/Feb/msg00062.html); [JUCE forum](https://forum.juce.com/t/disable-agc-and-highpass-filter-on-ios/12812) **[pre-2024, verify on current iOS]**
- Input gain can be set via `AVAudioSession.setInputGain` when `isInputGainSettable` is true. Reports say it may not apply if set at app initialisation. Apple engineers note that the gain path "is actually very different across devices", and default levels have changed over time. - [Apple inputGain docs](https://developer.apple.com/documentation/avfaudio/avaudiosession/inputgain.md); [Apple Dev Forums 13964](https://developer.apple.com/forums/thread/13964)
- A 2025-26 developer report describes "metallic ringing artifacts" when recording on an iPhone 17 Pro Max, so measurement mode is not a guaranteed clean path on newest devices. - [Apple Dev Forums 814290](https://developer.apple.com/forums/thread/814290)
- Phone MEMS capsules are "spec'd to handle around 120-130 dB SPL" (unverified forum claim). Clipping can also occur at the preamp or ADC, and phones rely on gain control that is "not perfect". - [JUCE forum](https://forum.juce.com/t/recording-spl-operating-range-for-mobile-phone-microphones/28283)
- A smartphone sound-level-meter study identifies the internal MEMS mic as "one of the major limitations" and found inter-device standard deviation of 6.81 dB. - [via search summary; Applied Acoustics study referenced in PMC table](https://pmc.ncbi.nlm.nih.gov/articles/PMC8196774/table/ijerph-18-05529-t002)

**Filtering and effects tolerance (measured on quads)**
- A bandpass effect barely hurt identification (accuracy 0.993), echo 0.980, and white noise was fine down to +15 dB SNR. - [TASLP preprint](https://www.cp.jku.at/research/papers/preprint_TASLP2509248.pdf)

**Solo vs transition (vendor advice, not measured)**
- Vendor guides recommend scanning during clean single-track sections and say clean broadcast or stream recordings beat phone-from-floor recordings. - [Setlist.ID](https://setlist.id/shazam-not-working); [Set79](https://set79.com/blog/why-shazam-doesnt-work-on-dj-mixes)
- Real mixes have "long fading regions and sometimes very homogeneous track transitions". - [Sonnleitner et al. 2016](https://bpb-us-e1.wpmucdn.com/wp.nyu.edu/dist/2/2294/files/2016/07/187_Paper.pdf)

### Inferences (design suggestions derived from the above; not directly tested)
- **Clip length**: default to rolling 10-12 s windows (stay within the ShazamKit 12 s maximum if used), with a 50% stride. Accept early answers only at high confidence, and keep listening to about 20-30 s total before declaring "no match". Avoid relying on 5 s or shorter clips for pitched audio.
- **Voting**: aggregate per-window candidates over time (for example, the same track ID in at least 2-3 consecutive windows, with consistent offset and scale estimates) to suppress the high false-positive rates seen on DJ mixes.
- **Blends**: show "two tracks detected" when two IDs alternate across windows, and prompt the user to re-scan about 30-60 s later when the incoming track is likely to play solo.
- **Mic chain**: use measurement mode (no AGC, voice processing or noise suppression). Set input gain low in loud rooms, monitor peak level, and discard or flag windows with sustained full-scale samples. A high-pass around 80-150 Hz in software after capture removes sub-bass energy that dominates peak-picking, given bandpass tolerance of 0.993. This cannot undo ADC clipping, so preventing clipping is what matters. Telling users to point the phone's bottom mic away from subs and toward the room may also help (untested).
- **Fair test design**: (a) Use line-recorded mixes, e.g. the mixotic set, as an upper bound. (b) Re-record them through a PA at 100-115 dB SPL with phones at 2-10 m. (c) Apply pitch conditions of 0/±2/±4/±6/±8% with key lock on and off. (d) Test overlap conditions (solo, 50/50 blend, EQ-swapped bass). (e) Score per-window and per-track accuracy, precision and specificity, including tracks deliberately absent from the DB. (f) Include repetitive techno tracks and versions such as edits and remixes to measure confusion.

### Gaps
- No controlled study of phone clip length in clubs, of voting gains, or of the benefit of solo-section capture versus transitions was found.
- No current (2024+) Apple documentation statement confirming measurement-mode behaviour on recent iPhones, and no measured iPhone mic clipping SPL, was found.

---

## 6. Legal/ToS risk of automatically scanning SoundCloud, YouTube and radio streams (high level)

### Takeaway
Both SoundCloud's API terms and YouTube's ToS prohibit downloading or capturing content outside their permitted features. Server-side "paste a link, we scan the set" pipelines, which Trakd and TrackSniff advertise, therefore carry ToS risk, plus copyright reproduction questions. Unofficial Shazam endpoints risk bans.

### Cited Findings
- The SoundCloud API terms bar using the API to rip, capture or copy user content or to circumvent content protection, and SoundCloud may revoke access without notice. Its help page lists "downloading or storing of any content" among disallowed uses. - [SoundCloud API Terms](https://developers.soundcloud.com/docs/api/terms-of-use); [SoundCloud API usage policies](https://help.soundcloud.com/hc/en-us/articles/115003446727-API-usage-policies)
- YouTube's ToS bar accessing, reproducing or downloading content except as the service expressly permits. - [YouTube Terms](https://www.youtube.com/terms); [UWaterloo copyright FAQ (quotes 2022 version)](https://uwaterloo.ca/copyright-at-waterloo/catalogs/frequently-asked-questions/27-my-course-i-link-youtube-videos-some-students-are-not)
- ShazamIO uses reverse-engineered Shazam endpoints, and abuse can lead to rate limits or bans. - [MixesDB](https://www.mixesdb.com/w/Help:Tracklist_Generation_Tools)
- Trakd and TrackSniff both advertise building tracklists from pasted YouTube or SoundCloud links. - [App Store (US)](https://apps.apple.com/us/app/trakd-the-tracklist-app/id6759996199); [Digital DJ Tips](https://www.digitaldjtips.com/tracksniff-shazam-alternative/)

### Inferences
- Lower-risk options: on-device scanning of audio the user is legitimately playing or recording; official partner APIs or licensed monitoring feeds; DJ- or label-uploaded mix files; and on-the-fly fingerprinting without retaining audio. Counsel should still review these. Radio streams carry similar per-station terms and copyright issues.

### Gaps
- No source was found on radio-stream terms, on whether fingerprinting without storing audio is treated differently under these ToS, or on EU/US legal precedent specific to fingerprinting DJ sets. This needs legal review.
