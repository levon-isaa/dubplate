# Enterprise audio-ID / content-ID vendors as private-catalog backends for Dubplate

Research date: 2026-12-10. Every date is noted. Items from before 2024 are marked **[pre-2024, possibly outdated]**. **No vendor in scope publishes prices.** Where a "price signal" appears, it is an indirect public figure, not a quote.

## Q1. Vendor profiles: products, access model, pricing, private catalog, data terms, robustness, latency, mobile SDK

### Takeaway
Only **Pex (owned by Vobile since April 2025)** publicly documents a true private reference catalog: "Search: Custom Database", "a private registry only accessible to you". Audible Magic's registry is built for the opposite purpose. Registered fingerprints drive Block/Allow decisions on UGC platforms, and to be identified a rights holder needs at least five commercially released recordings. Gracenote, BMAT, YACAST and KUVO/DJ Monitor serve CMOs, broadcasters, automakers and platforms through sales-only, enterprise deals. None publishes pricing, a self-serve tier, data-retention terms or an iOS/React Native SDK.

### Cited Findings

**Pex, now Vobile (US/HK)**
- Vobile completed its acquisition of Pex on **April 14, 2025**, and the Pex team joined Vobile. Financial terms were not disclosed. - [Newswire.ca press release](https://newswire.ca/news-releases/vobile-completes-acquisition-of-pex-862808624.html); [PR Newswire](https://www.prnewswire.com/in/news-releases/vobile-completes-acquisition-of-pex-302427435.html)
- A deal database lists it as an add-on acquisition with Layline Partners (PE) as seller. This comes from a third-party aggregator and is not confirmed by Vobile. - [Mergr](https://mergr.com/transaction/vobile-group-acquires-pex)
- The Pex developer docs (current, ©2026) say: "In April 2025, Vobile acquired Pex and its music solutions, including Search and Discovery." The current music products are Search, Discovery and AI Song Detector. - [docs.pex.com](https://docs.pex.com)
- Search is "an Automated Content Recognition (ACR) solution that enables you to identify music (via an audio or melody search)". It offers two registries:
  - **Vobile Music Registry**: commercially distributed catalogs from majors and indies.
  - **Custom Database**: "This is a private registry only accessible to you."
  - [docs.pex.com Search overview](https://docs.pex.com/search/overview/)
- Custom Database supports "an audio or melody search against your own private registry". The documented workflow is: Authenticate, Generate Fingerprint, Initiate Search, Retrieve Search Results, Add Assets to Custom Database, Archive Assets, List Assets. The API endpoints include Ingest Asset, Archive Asset, Get Catalog Entry and List Catalog Entries. - [docs.pex.com Custom Database SDK](https://docs.pex.com/search/sdk-integration/search-custom-database/)
- The integration model is a native "Core Library (SDK)" plus language bindings and a CLI (`pexsearch`). The SDK version follows the bindings version. The pages I fetched do not list supported OSes or mobile platforms, and the language-bindings page returned 404 at fetch time. - [docs.pex.com Getting started](https://docs.pex.com/search/sdk-integration/getting-started/); [docs.pex.com](https://docs.pex.com)
- Vendor marketing claims (2026 page):
  - Identifies content "down to one second of use".
  - Matches "despite speed and pitch changes, mashups, multi-track mixes, or noisy environments".
  - Melody matching finds "cover versions, live performances".
  - Search gives "real time results and ownership metadata".
  - No accuracy figures are given. - [pex.com rightsholders](https://pex.com/use-cases/rightsholders/)
- Access: the page's call to action is "Contact us". Joining the Vobile Music Registry is free for rights holders. No pricing or self-serve tier is published. - [pex.com rightsholders](https://pex.com/use-cases/rightsholders/)
- Vobile's own site (VideoTracker, RightsID, API "computing-power" service, VDNA fingerprinting, watermarking) lists clients as "global premium production companies, TV networks, streaming platforms, sports leagues, music labels, and publishers". It shows no pricing and no self-serve offer. - [vobile.com](http://www.vobile.com/home)

**Audible Magic (US)**
- Current products: Audio ID (master recordings); **Broad Spectrum** ("Catch tempo and pitch shifted tracks"); **Version ID** (covers, live versions, mashups); GenAI ID; Video ID. "An identification response will be returned in real-time" after a fingerprint is sent to the hosted service. Access is through "Talk to our team", with no published pricing and no mention of a mobile SDK. - [audiblemagic.com/identification](https://www.audiblemagic.com/identification/)
- Standard Audio ID "was designed from the beginning to easily handle pitch shifts and time scalings in the range of a few percent". It resists "ambient noise, EQ and other channel effects", and Broad Spectrum covers larger changes. The same post (Jun 6, 2024) says:
  - "as much as 50% of the music on UGC platforms is transformed in pitch and/or tempo".
  - A "significant number are altered by 20% or more".
  - Large alterations are about 4x more often sped up than slowed down. - [Audible Magic blog, 2024-06-06](https://www.audiblemagic.com/2024/06/06/audible-magics-broad-spectrum-detecting-transformed-audio/)
- Registration model:
  - "There is no cost to copyright owners for content registration or any subsequent services."
  - Registered owners set **Block or Allow** policies that are sent to the UGC platforms integrating Audible Magic.
  - **Eligibility for identification requires "at least five commercially released sound recordings"** on services such as Spotify, Apple or Amazon. Personal YouTube or SoundCloud channels do not count. - [Audible Magic support](https://support.audiblemagic.com/benefits-of-registering-your-content-with-audible-magic-1)
- A 2014 datasheet says Audible Magic licensed Windows/Linux tools free of charge for bulk fingerprinting and upload by rights holders. **[pre-2024, possibly outdated]** - [Content Registration datasheet (2014)](https://www.audiblemagic.com/wp-content/uploads/2014/02/AudibleMagic_ContentRegistration_Datasheet1.pdf)
- Live-stream use: AWS published a guide on integrating Audible Magic with Amazon IVS to identify copyrighted content in live streams. - [AWS M&E blog](https://aws.amazon.com/blogs/media/how-to-integrate-audible-magic-with-amazon-ivs-to-identify-copyrighted-content)

**Gracenote (Nielsen)**
- Gracenote is "a Nielsen company" and "the content data business unit of Nielsen". It says its music recognition "now powers more than 300 million cars globally". Its 2025 timeline entry is a Video MCP Server (AI/LLM data), not a music product. - [gracenote.com About](https://gracenote.com/?p=47)
- Music recognition = stream, file and CD recognition ("Gracenote MusicID proprietary audio fingerprints..."). Stated customer groups:
  - Consumer electronics and auto manufacturers.
  - Streaming platforms ("Identify commercial works included within user-generated and third party content uploads").
  - Collection societies and publishers.
  - Broadcasters.
  The page does not mention custom or private reference content, a mobile SDK, noise robustness or pricing. Access is "Contact us" / "Book a demo". - [Nielsen/Gracenote music recognition](https://www.nielsen.com/solutions/content-metadata/music-recognition/)

**BMAT (Spain)**
- Current product lineup: DSP Processing, VOD Processing, UGC Tracking, DSP Reporting, BackOffice, Vericast, Reportal, Music Charts, ReSol, Workspace. Use-case pages target CMOs, publishers, labels, broadcasters, DSPs, AI companies, venues and artists. No pricing is shown; the call to action is "contact". Recent headlines (undated on the page) include a **KODA (Denmark) data-services partnership** and AI-training-data certification with Voice-Swap. - [bmat.com](https://www.bmat.com)
- **Vericast** monitors TV and radio across about 8,000 channels with "proprietary audio-fingerprinting and matching technologies". It lists a Vericast API ([vericast.bmat.me/docs/api](https://vericast.bmat.me/docs/api)). There is no pricing and no statement that clients can upload their own reference audio. Calls to action are "Talk to one of our experts" / "Sign up now" (Typeform). BMAT cites "Best Music Detection algorithm 2018 & 2019 by MIREX" **[pre-2024 award]**. Company-wide client claims: "over 2000 indie and major labels", "1000 venues", 100-140 CMOs (the figure differs within the same page). - [bmat.com/vericast](https://www.bmat.com/vericast/)
- BMAT for Venues claims it "cuts through ambient noise and unpredictable acoustics". Client logos appear to include SGAE, SIAE and others; this is inferred from image file names, so it is uncertain. The page gives no accuracy figures, DJ-mix handling or pricing. - [bmat.com/venues](https://www.bmat.com/venues/)

**KUVO powered by DJ Monitor (AlphaTheta / Pioneer DJ)**
- **May 21, 2026**: AlphaTheta acquired DJ Monitor B.V.'s "technology, intellectual property, related contracts, and business assets in full". It is forming **AlphaTheta KUVO Technology B.V.** to "further strengthen KUVO's technological independence". Stated plans: "Expanding services for rights organizations, rights holders, and DJs" and "Accelerating expansion into the global market". No API or third-party licensing is mentioned. - [AlphaTheta announcement](https://alphatheta.com/en/information/kuvo-technology-b-v/)
- djmonitor.com now redirects global enquiries to kuvo.com. A US entity, DJ Monitor LLC, remains for "non-KUVO business" (usa@djmonitor.com). - [djmonitor.com](http://djmonitor.com/)
- Nov 28, 2024 launch of "KUVO powered by DJ Monitor":
  - **Direct Metadata Capture** from CDJ-3000/CDJ-2000, plus **Music Recognition Technology**: "an encrypted fingerprint of the performance audio" compared against a track database.
  - Pilots with PRS/PPL (UK), BUMA (NL) and APRA AMCOS/PPCA (AU).
  - Free for venues.
  - It does not record who played which songs.
  - [AlphaTheta, 2024-11-28](https://alphatheta.com/en/information/djs-and-clubs-back-kuvo-powered-by-dj-monitor-for-fair-royalties/)
- E1 London install (Oct 27, 2023): the fingerprint is matched against "more than 110 million songs" and "The whole process takes a few seconds". No accuracy figure is given. **[pre-2024, possibly outdated]** - [Mixmag](https://mixmag.net/read/e1-kuvo-dj-monitor-track-identification-technology-artists-royalties-pioneer-news)
- AlphaTheta took a strategic stake in DJ Monitor in 2022. DJ Monitor was founded in 2005. - [ADE speaker page](https://www.amsterdam-dance-event.nl/speakers/yuri-dokter/21184); founding year from the Japanese version of the [AlphaTheta announcement](https://alphatheta.com/ja/information/kuvo-technology-b-v/), via search summary

**YACAST (France)**
- YACAST runs GEMA's club/discotheque monitoring and also works with SACEM and SUISA. A monitoring box "taps the output signal from the DJ booth" on a statistical sample. The stated identification rate is "97% (as of June 2017)" **[pre-2024, possibly outdated]**. Unidentified tracks go to manual identification. GEMA pays clubs on the panel an annual €595 credit. - [GEMA discotheque monitoring](https://www.gema.de/en/music-creators/monitoring/discotheque-monitoring)

**seeqnc (Austria/Germany)**
- seeqnc is a "music recognition and content intelligence" provider with offices in Vienna, Berlin and Sacramento. Offerings:
  - "Detect music in noisy environments and user-generated content".
  - GenAI detection.
  - Licence checks.
  - "Real-time, cloud-scale" detection.
  - Music separation.
  Audiences: brands, rights holders, platforms, music events and festivals. No pricing; blog posts are dated Jan-Mar 2026. The site says nothing about private catalogs, pitch/tempo or overlaps. - [seeqnc.com](https://www.seeqnc.com/)

**Soundmouse (Orfium)**
- Orfium acquired Soundmouse in January 2023 **[pre-2024]**. Soundmouse's focus is broadcast/film cue sheets with audio recognition for studios such as Paramount and Disney, which is not relevant to club ID. - [Digital Music News, 2023-01-16](https://www.digitalmusicnews.com/2023/01/16/orfium-acquires-soundmouse/); [Orfium: What is Soundmouse](https://orfium.com/what-is-soundmouse-by-orfium)

**Indirect price signals (no vendor prices found)**
- KUVO: participation is free for venues (Nov 2024). - [AlphaTheta](https://alphatheta.com/en/information/djs-and-clubs-back-kuvo-powered-by-dj-monitor-for-fair-royalties/)
- BumaStemra pays fingerprinting costs for events with ticket turnover ≥ €100,000 (since 2021). Dance-event tariffs are 3%, 5% or 7% of receipts, depending on repertoire share. - [BumaStemra fingerprinting](https://bumastemra.nl/en/buma-stemra-global/fingerprinting/)
- Free rights-holder registration: Audible Magic ([support](https://support.audiblemagic.com/benefits-of-registering-your-content-with-audible-magic-1)) and the Vobile Music Registry ([pex.com](https://pex.com/use-cases/rightsholders/)). The paying side is the platform or licensee.

### Inferences
- **Pex/Vobile Custom Database** is the only documented enterprise match for "private catalog plus fingerprint search plus pitch-robust matching". Fingerprints are generated client-side by an SDK, so raw reference audio may not need to leave Dubplate's server; this should be confirmed. The open questions are minimum deal size, whether the native SDK builds for iOS/Android, and whether a Vobile-era sales team will engage a company paying $10-30/label/month.
- Audible Magic's registry is structurally wrong for unreleased material: policies propagate to UGC platforms, and the five-commercial-releases rule excludes many underground labels. Any private use would need a licensee-side arrangement that is not publicly documented. Its "few percent" tolerance for standard Audio ID may be tight for ±8% DJ pitch; Broad Spectrum is the relevant (premium) tier.
- Gracenote, BMAT and YACAST are built for CMOs, broadcasters and automakers with commercial databases. None advertises customer-supplied private references, so they are a poor fit as a Dubplate backend.
- Likely unit economics: all enterprise vendors are sales-led, and the public signals (free registration, costs borne by platforms, CMO-funded monitoring) suggest enterprise contracts far above what Dubplate's early revenue (a few labels × $10-30/month) could support. This is inferred; no figures were found.

### Gaps
- No published prices, minimum contracts or free/trial tiers for Pex/Vobile, Audible Magic, Gracenote, BMAT, seeqnc, KUVO or YACAST.
- No public data terms for any vendor: ownership of ingested references, retention, reuse for training or for the vendor's public registry, deletion on request. Pex's Custom Database "only accessible to you" is the only privacy statement found.
- Pex SDK platform support (iOS/Android/React Native) could not be confirmed because the language-bindings page returned 404. No vendor documents an Expo/React Native module.
- No independent (non-vendor) accuracy benchmarks for any of these vendors on club audio, ±8% pitch or overlapping tracks.
- WhatsOnAir: searches returned nothing, so its existence and role are unverified. "Kudos" (as in Kudos/Soundmouse) could not be identified as a separate vendor.
- No information on whether any vendor serves or restricts Armenia/Georgia.

## Q2. Which vendors specialize in DJ / club / electronic music identification, and what do they say about pitch-shifted, mixed and overlapping tracks?

### Takeaway
The DJ/club specialists are **KUVO/DJ Monitor (now fully AlphaTheta, May 2026)**, **YACAST (GEMA/SACEM/SUISA)**, **BMAT (venues/CMOs)** and, newest, **seeqnc** (behind Beatport Track ID, May 2026). Platform-side DJ-set identification is done by **Audible Magic** (Twitch DJ Program, SoundCloud) and **Gracenote** (Mixcloud, 2017). All of them match against commercial or CMO-registered catalogs. **Unreleased "ID" tracks are the acknowledged blind spot**, and none publishes figures for overlapping tracks or ±8% pitch in club conditions.

### Cited Findings
- **KUVO/DJ Monitor**:
  - Combines CDJ metadata capture with fingerprinting of booth audio (Nov 2024). - [AlphaTheta](https://alphatheta.com/en/information/djs-and-clubs-back-kuvo-powered-by-dj-monitor-for-fair-royalties/)
  - BumaStemra says it "can usually identify at least 95% of music at each event". Members' registered tracks "are also automatically in DJ Monitor's database". The page describes no process for unreleased tracks, IDs or edits. - [BumaStemra](https://bumastemra.nl/en/buma-stemra-global/fingerprinting/)
  - A 2023 Billboard article reportedly put DJ Monitor's identification rate at 80-90%. This is from a search summary only; the page sits behind a paywall/bot gate and was not verified. **[pre-2024]** - [Billboard](https://www.billboard.com/pro/dj-set-live-performance-royalties-netherlands-buma-stemra/)
  - PRS ran a trial from late 2024 to 2025 and then signed a long-term agreement with DJ Monitor. PRS says DJ Monitor processes "over a million DJ sets" a year. This is from a search snippet; the article body could not be retrieved. - [PRS M Magazine](https://www.prsformusic.com/m-magazine/features/the-future-of-mrt-how-djmonitor-is-transforming-the-payments-landscape)
- **YACAST/GEMA**: unrecognised tracks go to "manual identification by music specialists". GEMA and YACAST aim to grow the fingerprint catalogue. GEMA's **Soundfile Upload** lets "music authors... upload audio files and release them for discotheque monitoring", a CMO-side precedent for creators supplying their own references. - [GEMA](https://www.gema.de/en/music-creators/monitoring/discotheque-monitoring)
- **BMAT**:
  - Said in 2018 it ran the "biggest club-monitoring network worldwide... 700 venues". **[pre-2024, possibly outdated]** - [BMAT 2018](https://www.bmat.com/?p=280)
  - Partnered with Pioneer DJ's KUVO in January 2019; as of Dec 2018, 14 PROs in 11 territories were receiving KUVO data. **[pre-2024, possibly outdated]** - [Pioneer DJ news 2019](https://www.pioneerdj.com/en/news/2019/kuvo-and-bmat-partnership/)
  - Current venue page claims it handles "ambient noise and unpredictable acoustics". - [bmat.com/venues](https://www.bmat.com/venues/)
- **seeqnc / Beatport Track ID** (May 12, 2026):
  - Positioned for clubs, where "competing noise, overlapping mixes, and pitch-shifted transitions" defeat general apps. The commentary notes the claim is untested: "If it holds up in practice". - [We Rave You, 2026-05-13](https://weraveyou.com/2026/05/beatport-track-id-music-recognition-dj-2026/)
  - Launch coverage says it uses "AI-powered audio cleaning technology capable of filtering out effects and background noise" and "can detect multiple tracks playing simultaneously during transitions and layered DJ blends". This comes from search snippets of launch coverage. - [RouteNote](https://routenote.com/blog/beatport-music-recognition-feature-track-id/); [EDM.com](https://edm.com/gear-tech/beatport-launches-track-id-a-new-music-recognition-tool-for-the-club/)
  - seeqnc previously powered a Beatport x seeqnc Live TrackID extension for Twitch streamers (search snippet). - [RouteNote](https://routenote.com/blog/beatport-music-recognition-feature-track-id/)
- **Audible Magic on pitch/tempo**:
  - Standard Audio ID handles "a few percent"; Broad Spectrum handles larger transforms. The blog says DJs beat- and pitch-match, but it makes no explicit DJ-mix accuracy claim. - [Audible Magic blog 2024-06-06](https://www.audiblemagic.com/2024/06/06/audible-magics-broad-spectrum-detecting-transformed-audio/)
  - Version ID targets "covers, live versions, mashups". - [audiblemagic.com/identification](https://www.audiblemagic.com/identification/)
- **Pex**: claims matching "despite speed and pitch changes, mashups, multi-track mixes, or noisy environments". I found no Pex material specifically on DJ sets or club recordings. - [pex.com](https://pex.com/use-cases/rightsholders/)
- **Academic context**: a JKU Linz dissertation (Sonnleitner) notes that fingerprinting accuracy on real DJ mixes can be far lower than on artificially modified test signals. This is via search summary; I did not read it directly. - [Sonnleitner dissertation (PDF)](https://www.cp.jku.at/research/papers/Sonnleitner_Dissertation.pdf)

### Inferences
- The club-monitoring incumbents (KUVO/DJ Monitor, YACAST, BMAT) depend on references from CMO registrations or commercial catalogs (for example "110 million songs" at KUVO). By construction they miss unreleased promos and dubplates, which is exactly Dubplate's niche. That makes Dubplate's label-uploaded private catalog a potentially valuable *complement* for them rather than something they would sell to Dubplate.
- Vendor claims about overlaps and pitch are uniformly qualitative. Dubplate should run its own benchmark (club recordings, ±8% pitch, two-track overlaps) on any vendor trial before committing.

### Gaps
- No vendor publishes accuracy figures for two simultaneous tracks or for a specific pitch/tempo range such as ±8%.
- No source describes how KUVO/DJ Monitor, YACAST or BMAT handle unreleased or white-label tracks beyond GEMA's general upload route.
- I could not confirm whether the Buma/PRS DJ Monitor databases accept unreleased promos from labels.

## Q3. Which existing DJ track-ID apps or tracklist sites use these vendors?

### Takeaway
Confirmed pairings:
- Beatport Track ID → **seeqnc** (2026)
- Trakd → **ACRCloud**
- Twitch DJ Program → **Audible Magic** (third-party source)
- SoundCloud → **Audible Magic** (older)
- Mixcloud → **Gracenote** (2017)
- Apple Music DJ mixes → **Shazam** (Apple's own technology)

I found no public vendor attribution for 1001Tracklists, Hearthis or Beatsource.

### Cited Findings
- **Beatport Track ID** launched May 12, 2026 in the Beatport iOS/Android app, built with seeqnc. - [We Rave You](https://weraveyou.com/2026/05/beatport-track-id-music-recognition-dj-2026/); [RouteNote](https://routenote.com/blog/beatport-music-recognition-feature-track-id/)
- **Trakd** ("Track IDs & Sets"): its App Store listing says track identification is "powered by ACRCloud". It imports SoundCloud, YouTube and Mixcloud sets and scans comments for IDs. - [App Store: Trakd](https://apps.apple.com/app/id6759996199)
- **Twitch DJ Program**: Twitch's identification partner, Audible Magic, recognises tracks in DJ Program streams so royalties can be calculated. This comes from a distributor help page, not official Twitch docs. - [Proton Radio help](https://intercom.help/proton-radio/en/articles/13619260-twitch-s-dj-program-what-it-is-and-how-to-join). Licensing background: [EDM.com](https://edm.com/industry/twitch-strikes-landmark-music-licensing-deals-livestreamed-dj-sets/)
- **SoundCloud**:
  - Partnered with Audible Magic for rights identification. The article is undated in my results and likely old. **[possibly outdated]** - [Music Week](https://www.musicweek.com:443/news/read/soundcloud-partners-with-audible-magic-for-rights-identification/044529)
  - An anecdotal report describes DJ mixes being flagged and taken down. - [Netmix](https://netmix.com/?p=5391)
  - In 2018 SoundCloud partnered with Dubset to clear and monetize remixes and mixes. I found no later confirmation that full DJ sets are covered. **[pre-2024, possibly outdated]** - [Billboard 2018](https://www.billboard.com/pro/soundcloud-partners-dubset-clear-monetize-remixes-mixes-exclusive)
  - SoundCloud's monetization terms (updated Oct 31, 2025) require uploaders to warrant third-party rights in "remixes, mixes". - [SoundCloud help](https://help.soundcloud.com/hc/en-us/articles/43284503544475)
- **Mixcloud**: in December 2017 it adopted Gracenote MusicID to identify music across 12M+ DJ mixes, radio shows and podcasts for royalty reporting. **[pre-2024, possibly outdated]** - [PR Newswire](https://prnewswire.com/news-releases/mixcloud-taps-gracenote-for-advanced-music-recognition-to-improve-royalty-payment-process-for-rights-holders-300573650.html); [Music Week](https://www.musicweek.com/digital/read/gracenote-to-power-mixcloud-s-music-recognition/070946)
- **Apple Music / Shazam**: TechCrunch, syndicated by AOL, reported that Apple Music uses Shazam to identify tracks in DJ mixes. The article date was not re-checked in this session; I believe it is 2021. **[pre-2024, possibly outdated]** - [AOL/TechCrunch](https://www.aol.com/news/apple-music-using-shazam-solve-040059305.html)
- **Other tools**:
  - Genius's recognition feature is powered by ACRCloud. - [MixesDB tracklist tools](https://www.mixesdb.com/w/Help:Tracklist_Generation_Tools)
  - TrackSniff (DJ-mix ID from YouTube/Mixcloud/SoundCloud URLs) has a free tier of 50 recognitions/month; its backend was not identified. - [Digital DJ Tips](https://www.digitaldjtips.com/tracksniff-shazam-alternative/)
  - Mixprism says it indexes tracklists for full mixes because "Shazam fails" on EQ'd, looped and crossfaded mixes. - [mixprism.eu](https://mixprism.eu/identify-tracks)
- **Collecting-society deployments**:
  - BumaStemra uses DJ Monitor, Pioneer DJ and SoundAware. - [BumaStemra](https://bumastemra.nl/en/buma-stemra-global/fingerprinting/)
  - GEMA uses YACAST. - [GEMA](https://www.gema.de/en/music-creators/monitoring/discotheque-monitoring)
  - PRS/PPL, BUMA and APRA AMCOS/PPCA piloted KUVO powered by DJ Monitor. - [AlphaTheta](https://alphatheta.com/en/information/djs-and-clubs-back-kuvo-powered-by-dj-monitor-for-fair-royalties/)
  - KODA (Denmark) partnered with BMAT for data services in late 2025. - [bmat.com](https://www.bmat.com)

### Inferences
- The closest consumer analogues to Dubplate use **seeqnc (Beatport)** and **ACRCloud (Trakd)**. These are, respectively, a small DJ-focused B2B vendor and a self-serve vendor, not the heavyweight content-ID firms. That suggests the realistic supply side for a small DJ-ID app sits *below* the enterprise tier.
- Beatport Track ID is also a direct competitor on the fan-facing "scan in the club" use case, but its matching set is presumably released catalog (not stated). Dubplate's unreleased private catalog remains differentiated.

### Gaps
- 1001Tracklists, Hearthis, Beatsource and Beatport's DJ app (outside Track ID): no public vendor attribution found.
- Whether Mixcloud still uses Gracenote in 2025-2026 was not confirmed.
- Whether Beatport Track ID matches against Beatport's catalog only, or can recognise unreleased material, is not stated.

## Q4. Realistic verdict for a 1-3 person startup

### Takeaway
**Email now:** Pex/Vobile (Search: Custom Database is the only documented private-registry product) and seeqnc (a small, DJ-focused vendor with live overlap/noise claims, though also a Beatport partner and an indirect competitor). **Out of reach as a backend:** Gracenote, BMAT, YACAST and Soundmouse/Orfium, which serve enterprises/CMOs and offer no private catalogs. **Later partners, not suppliers:** KUVO/AlphaTheta, BMAT, YACAST/GEMA and BumaStemra/PRS, as buyers of Dubplate's unreleased-track references or fan demand data. Also Audible Magic, for leak/upload detection once tracks are commercially released.

### Cited Findings
- Pex/Vobile documents a private "Custom Database" with audio and melody search. Access is "Contact us", with no published pricing. - [docs.pex.com](https://docs.pex.com/search/overview/); [pex.com](https://pex.com/use-cases/rightsholders/)
- seeqnc is a Vienna/Berlin firm serving rights holders, platforms and events, and powers a DJ-club consumer feature (Beatport Track ID, May 2026). - [seeqnc.com](https://www.seeqnc.com/); [We Rave You](https://weraveyou.com/2026/05/beatport-track-id-music-recognition-dj-2026/)
- Audible Magic requires ≥5 commercially released recordings for identification, and registered policies are enforced on UGC platforms. - [Audible Magic support](https://support.audiblemagic.com/benefits-of-registering-your-content-with-audible-magic-1)
- Gracenote's target customers are CE/auto, streaming platforms, CMOs and broadcasters, with sales-only access. - [Nielsen/Gracenote](https://www.nielsen.com/solutions/content-metadata/music-recognition/)
- BMAT's customers are CMOs, broadcasters, DSPs and venues, with contact-sales only. - [bmat.com](https://www.bmat.com); [bmat.com/vericast](https://www.bmat.com/vericast/)
- AlphaTheta now owns DJ Monitor's technology outright (May 2026) and aims at "rights organizations, rights holders, and DJs" and "global market" expansion. - [AlphaTheta](https://alphatheta.com/en/information/kuvo-technology-b-v/)
- CMOs already accept creator-supplied audio for club monitoring (GEMA Soundfile Upload). Royalty money from DJ sets often goes uncollected because setlist data "rarely exists" (Beatport's framing). - [GEMA](https://www.gema.de/en/music-creators/monitoring/discotheque-monitoring); [We Rave You](https://weraveyou.com/2026/05/beatport-track-id-music-recognition-dj-2026/)

### Inferences
- **Pex/Vobile: email now (medium chance).** It is the best functional fit. Ask about:
  - minimum annual commitment and per-query pricing;
  - SDK builds for iOS arm64/Android (React Native would need a native module or server-side fingerprinting);
  - whether ingested Custom Database assets stay out of the Vobile Music Registry and are never used for training;
  - a deletion SLA;
  - pitch tolerance at ±8%;
  - minimum query length.
  The risk is that a Hong Kong-listed enterprise buyer may not take a sub-$1k/month customer.
- **seeqnc: email now (medium chance).** It is DJ-native and its scale may be startup-friendly. But it is Beatport's partner, so check exclusivity and conflict of interest. Ask whether it supports customer-private references.
- **Audible Magic: not a private backend; maybe later.** It could serve as a release-day service for Dubplate's labels (registering tracks once commercially released, so they are policed on Twitch and SoundCloud). It does not fit the unreleased phase. A licensee deal would likely be enterprise-priced; no figures were found.
- **Gracenote, BMAT, YACAST, Soundmouse: out of reach as backends.** BMAT and YACAST could become *data customers* later (club-demand data for CMOs in Europe), though none currently operates in Armenia or Georgia per anything found.
- **KUVO/AlphaTheta: strategic partner later.** Its booth-audio monitoring misses unreleased IDs. Dubplate's label-uploaded private references, with label consent, could fill that gap, and AlphaTheta is now building out KUVO as a standalone tech unit (May 2026).
- Practical path for a 1-3 person team, inferred: prototype on self-serve or open-source fingerprinting (covered by other researchers) while running vendor conversations in parallel. Use the enterprise vendors' answers on private-catalog terms and pitch tolerance as the main filter.

### Gaps
- No vendor states a minimum contract size, startup programme or pricing, so the "medium chance" ratings above are judgement, not evidence.
- No evidence on whether any vendor will sign a customer whose users and labels are in Armenia or Georgia, or on any sanctions or compliance screening affecting the region.
- Whether AlphaTheta/KUVO licenses its recognition technology or accepts third-party reference data was not found.
