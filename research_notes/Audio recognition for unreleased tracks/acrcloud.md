# ACRCloud as the recognition backend for Dubplate (unreleased underground techno)

Research date: 2026-12-10. All pages below were read on that date unless a different date is shown. ACRCloud's legal pages were rewritten in October and November 2026: the Terms of Use are effective 13 Oct 2026 and the DPA 20 Oct 2026, both last updated 3 Nov 2026. That makes the legal and data findings current. Pricing is the weak spot: ACRCloud publishes no price list. Its rates sit behind a console login, and every number found was third-party or old.

---

## 1. Custom content and buckets: upload, privacy, combining with ACRCloud Music, limits, formats, metadata, deletion

### Takeaway
Private catalogs live in "buckets." You fill them from the web console or the Console API, and you can upload either raw audio or fingerprints made locally. A project or File Scanning container can bind custom buckets and the built-in "ACRCloud Music" bucket together, and one identify call then returns `music` and `custom_files` results side by side. Files are deleted through a documented API. No bucket-size or file-count limits are published, and the per-file upload cap is 500 MB.

### Cited Findings
- **Bucket creation:** `POST https://api-v2.acrcloud.com/api/buckets` creates "an empty bucket, then you can upload audio files or add channels to this bucket to create your fingerprint database." - [ACRCloud Console API: Buckets](https://docs.acrcloud.com/reference/console-api/buckets)
  - Parameters: `name`, `region` (eu-west-1, us-west-2, ap-southeast-1), `type` (File, Live, LiveRec, LiveTimeshift), `net_type` (0/1/2, undefined on the page), `labels`, `metadata_template`.
  - The create call has no scale or size parameter.
  - List results include `num`, `size` and `access_permission`, none of which are defined.
- **Upload endpoint:** `POST https://api-{bucket-region}.acrcloud.com/api/buckets/:bucket_id/files`, described as "Upload the audio files or fingerprint to the specified bucket." - [Console API: Audio Files](https://docs.acrcloud.com/reference/console-api/buckets/audio-files)
  - `data_type`: "the value should be audio, fingerprint, audio_url or acrid".
  - `url` is used for `audio_url` (a download URL).
  - `user_defined`: "The user-defined metadata. JSON format."
  - The response returns `acr_id`, `state`, `duration` and `user_defined`.
- **Upload size:** "The audio/fingerprint file size needs to be less than 500MB." A presigned upload is "Recommended for large files (>100MB) to avoid timeout issues." - [ACRCloud docs, llms-full.txt](https://docs.acrcloud.com/llms-full.txt)
- **File states:** "0:processing", "1:Ready (audio files have been processed)", "-1: Error" - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt)
- **Formats:** an SDK code comment lists supported formats as "mp3,wav,wma,amr,ogg, ape,acc,spx,m4a,mp4,FLAC, etc". I found no formal format table. - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt)
- **Deleting files:** `DELETE https://api-{bucket-region}.acrcloud.com/api/buckets/:bucket_id/files/:ids`, with ids "seperated by ","". It returns HTTP 204. - [Console API: Audio Files](https://docs.acrcloud.com/reference/console-api/buckets/audio-files)
- **Console workflow:** upload in the dashboard and wait for status "ready". For bulk loads, generate fingerprint files with the Audio Fingerprinting Tool on a local server and upload them through the Console API. - [Tutorial: Recognize Custom Content](https://docs.acrcloud.com/get-started/tutorials/recognize-custom-content)
- **Deduplication:** a Dedup Files API exists, but "you must contact support to use it." - [Tutorial: Recognize Custom Content](https://docs.acrcloud.com/get-started/tutorials/recognize-custom-content)
- **Combining custom buckets with ACRCloud Music:**
  - File Scanning container docs: "The project detects content from the buckets. The format is bucket id/name array." The example is `[8881,8882,"ACRCloud Music"]`. - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt)
  - Console API sample project responses show an ACRCloud Music bucket (`"type": "ACRCloudFile"`) bound next to custom `"type": "File"` buckets. - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt)
  - The Identification API sample 200 response has both a `metadata.music[]` array and a `metadata.custom_files[]` array. `custom_files` carries `acrid`, `title`, `bucket_id` and the user-defined key-value pairs. - [Identification API reference](https://docs.acrcloud.com/reference/identification-api/identification-api.md)
  - The File Scanning callback format includes "music", "custom_files" and "cover_files" arrays. - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt)
- **Querying only your own bucket:** a project or container queries only the bucket IDs bound to it, so binding only the custom bucket limits matching to it. This follows from "The project detects content from the buckets" - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt)
- **Privacy of bucket contents:** "Customer data is not added to a shared reference database unless the customer enables that feature" (Terms §6, paraphrased by the fetch tool). Also: "ACRCloud will not disclose Customer Content or Customer-specific Derived Data to a content owner, marketing partner…" (§15). - [ACRCloud Terms of Use, updated 3 Nov 2026](https://www.acrcloud.com/terms/)
- **Hybrid projects:** a Hybrid Recognition project "can bind both Audio & Video and Live Channel buckets." - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt)
- **Offline buckets:** offline recognition is possible. The bucket Network Type is "Offline" or "Online & Offline", and the iOS SDK has `rec_mode_local` with a bundled `acrcloud_local_db`. - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt); [acrcloud_sdk_ios README](https://github.com/acrcloud/acrcloud_sdk_ios)

### Inferences
- **Upload pipeline:** Dubplate can upload via the Console API from its own backend when a label submits a track, store label, artist and internal IDs in `user_defined`, and delete via the API when a track is withdrawn. None of this needs manual console work.
- **Hybrid scans:** binding the private bucket plus "ACRCloud Music" to one project covers both unreleased IDs and released tracks in one call. This matters for DJ sets that mix promos and released records. Because the private bucket can be the only one bound, Dubplate can also run "private only" projects. Two projects with separate keys would separate billing and behavior.
- **Offline matching:** an offline local database bundled in the app would ship the private fingerprints onto users' phones, which is a leak risk for unreleased material. Online-only buckets fit the "never public" requirement better.

### Gaps
- No published limits on files per bucket, buckets per account, or total hours. The `num`, `size` and `access_permission` fields are undefined.
- Whether queries against the "ACRCloud Music" bucket cost more than custom-only queries is unstated, because pricing is behind login.
- The `metadata_template` mechanics and size limits on `user_defined` JSON are not documented on the pages read.
- Whether buckets can be shared across accounts (the `access_permission` field) is unexplained.

---

## 2. Data handling: retention, reuse, training, sharing, regions and GDPR, fingerprint-only upload

### Takeaway
The current terms (Nov 2026) are favorable for unreleased music:
- The customer keeps all rights.
- ACRCloud says it does not retain raw uploaded audio after processing.
- It will not train or benchmark models on customer content or customer-specific fingerprints.
- It will not sell or disclose them to content owners or marketing partners.
- EEA-region projects stay in the EEA.

Fingerprint-only upload is supported, so raw audio need never leave Dubplate's servers. The one exception is the cover/humming engine, which cannot use fingerprint uploads. The biggest operational risk is the DPA rule that Business Data is deleted with no grace period when an account drops to Free, which includes trial expiry.

### Cited Findings
- **Terms entity and dates:** ACRCloud PTE. LTD. Effective 13 Oct 2026, last updated 3 Nov 2026. - [Terms of Use](https://www.acrcloud.com/terms/)
- **Ownership:** "You retain all rights you hold in Customer Content." (§4). Also: "Customer retains rights in Customer Content and Customer-provided metadata." (§14). - [Terms](https://www.acrcloud.com/terms/)
- **License to ACRCloud:** "a limited, non-exclusive, worldwide license to host, transmit, temporarily process, reproduce as technically necessary" and "solely to provide, secure and support the Services you have requested." (§4) - [Terms](https://www.acrcloud.com/terms/)
- **Definitions:**
  - Customer Content covers "audio, video, audio samples, streams, URLs, files, prompts, transcripts supplied by Customer" plus metadata.
  - Derived Data includes "fingerprints, identifiers, technical representations, recognition results, timestamps."
  - - [Terms §1](https://www.acrcloud.com/terms/)
- **Raw audio:** "ACRCloud does not retain Customer-uploaded raw audio or video after the processing required to provide the Service." (§5) Raw media is not kept as an archive or training dataset. - [Terms](https://www.acrcloud.com/terms/)
  - The DPA adds that raw audio and video are buffered only for processing: "Transient copies are automatically deleted when processing succeeds or fails." They are not kept in long-term backups. - [ACRCloud DPA, updated 3 Nov 2026](https://www.acrcloud.com/dpa/)
- **Deletion:** customers can self-serve delete Customer Usage Data, including fingerprints and results. "ACRCloud will remove the selected Customer Usage Data from active Service systems after standard technical propagation." "Limited copies may remain only where required by law," or for security, fraud-prevention, billing or legal purposes (§6). - [Terms](https://www.acrcloud.com/terms/)
  - No day count is given. The Terms point to an "applicable retention schedule" that is not on the page.
  - The DPA says no separate backup recovery window is kept for deleted data, and that backups are deleted together with the account. - [DPA](https://www.acrcloud.com/dpa/)
- **Training:** "ACRCloud will not use Customer Content or Customer-specific Derived Data … to pre-train, train, fine-tune, evaluate, benchmark or improve any machine-learning" models (§7). - [Terms](https://www.acrcloud.com/terms/)
  - Only "limited, aggregated and irreversibly anonymized Service Data" may be used, for security, abuse prevention, billing, capacity planning and reliability.
- **Selling and sharing:** "We will not sell Customer Content or Customer-specific Derived Data." (§7) Disclosure to content owners and marketing partners is excluded (§15). Subprocessors may receive data for hosting (§11). - [Terms](https://www.acrcloud.com/terms/)
- **Data residency:** "For EEA Region projects: ACRCloud will process and store Customer Content, Derived Data and project-related Service Data only within the European Economic Area" (§8). Also: "'Europe' is not a data-residency definition"; the UK must be named separately. - [Terms](https://www.acrcloud.com/terms/)
- **GDPR roles:** "Customer is generally the controller and ACRCloud is the processor" (§9). - [Terms](https://www.acrcloud.com/terms/)
- **Subprocessors and regions (DPA):** effective 20 Oct 2026, last updated 3 Nov 2026. - [DPA](https://www.acrcloud.com/dpa/)
  - Subprocessors are AWS (customer-selected region: Oregon, US; Ireland, EU; or Singapore) and Auth0/Okta (EU tenant, account and login data only).
  - Transfers use EU SCCs "under Implementing Decision (EU) 2021/914 where required."
  - Breach notice is "without undue delay", with no hour figure.
  - Customers have audit and information rights on reasonable notice.
- **Trial-expiry deletion risk:** Business Data is deleted when an account switches to Free, including after trial expiry, with no grace period. Per the DPA summary, recognition results are Business Data. - [DPA](https://www.acrcloud.com/dpa/)
- **Customer warranties:** customers warrant they "have all rights, notices, permissions and lawful bases required to submit Customer Content" (§4) and indemnify ACRCloud (§21). - [Terms](https://www.acrcloud.com/terms/)
- **Governing law:** Hong Kong law, with arbitration by the China International Economic and Trade Arbitration Commission (CIETAC) seated in Beijing (§23). - [Terms](https://www.acrcloud.com/terms/)
- **Liability cap:** fees paid or payable in the prior 12 months (§20). - [Terms](https://www.acrcloud.com/terms/)
- **Privacy Policy (website):** it covers website and analytics data only. It does not mention audio query samples, sub-processors or SCCs. It links to the DPA at /dpa/. - [ACRCloud Privacy Policy](https://www.acrcloud.com/privacy/)
- **Fingerprint-only upload:**
  - Bucket uploads accept `data_type=fingerprint`. - [Console API: Audio Files](https://docs.acrcloud.com/reference/console-api/buckets/audio-files)
  - The tutorial recommends generating fingerprints locally with the Audio Fingerprinting Tool for bulk uploads. - [Tutorial](https://docs.acrcloud.com/get-started/tutorials/recognize-custom-content)
  - The tool `acrcloud_extr` makes DB fingerprints by default (`-cli` for query fingerprints). It has a `-type` option ("0: standard audio fingerprint; 200: large filter audio fingerprint"). Binaries exist for Linux x86/arm64, Alpine, macOS and Windows, and the repo was last pushed 2026-04-23. - [acrcloud_extr_tools on GitHub](https://github.com/acrcloud/acrcloud_extr_tools)
- **Fingerprint limitation:** "Cover Song Identification doesn't support fingerprint uploads." - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt)

### Inferences
- **Pipeline:** Dubplate can fingerprint label uploads on its own EU server, send only `.lo` fingerprint files to an eu-west-1 (Ireland) bucket, and delete the masters itself. ACRCloud then never receives playable audio, which best meets "never played, shared or public." The cost is that cover/humming matching is unavailable for those files.
- **Contract risk:** the Nov 2026 terms are new. Earlier versions were not reviewed, so long-standing practice cannot be confirmed. Get the DPA countersigned and confirm the retention schedule in writing before onboarding labels.
- **Trial risk:** the no-grace-period deletion when a trial lapses means a missed payment or plan change could wipe the private catalog. Dubplate should keep its own fingerprint and master archive so it can re-ingest.
- **Jurisdiction:** Hong Kong law and Beijing arbitration may matter to European labels doing due diligence.

### Gaps
- The "applicable retention schedule" and how many days deleted fingerprints persist in "standard technical propagation" are not published.
- Whether query samples from the identify API (fan recordings) are logged, and for how long, is not stated explicitly beyond the raw-audio rule. Recognition results count as Business Data.
- Whether `-type 200` ("large filter") fingerprints are relevant to noisy or filtered club audio is undocumented.
- I did not review the pre-October-2026 terms, so whether these protections are new could not be determined.

---

## 3. Recognition modes and robustness to noise, pitch shift and tempo change (DJ ±8%)

### Takeaway
ACRCloud's default "Audio Fingerprinting" engine "only detect[s] the exact same version." It has a "Recorded Audio" source mode for mic and noisy input, and a separate "Cover Song (humming)" engine. Real-world evidence (Spinitron, 2020-2024) shows default matching can fail with speed changes of about 1% or less.

Pitch and speed tolerance has existed since 2016, but only on request. ACRCloud staff enabled it per customer in 2023. In 2026 it was productized as "Derivative Works Detection", a File Scanning container toggle aimed at sped-up and pitch-shifted content. No tolerance range in percent or semitones is published anywhere. The ±8% CDJ case is therefore unproven and must be tested.

### Cited Findings
- **Engines:**
  - Audio Fingerprinting: "Only detect the exact same version."
  - Cover Song (humming) Identification: "Detect covers/live performance or humming."
  - Audio Source: "Choose Recorded Audio for the audio source to deal with noise". Line-in is for clean files.
  - - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt); [Tutorial](https://docs.acrcloud.com/get-started/tutorials/recognize-custom-content)
- **Audio types:** "recorded: Audio captured via microphone or noisy audio files"; "linein: Audio of original file or stream without noise". - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt)
- **Recorded mode trade-off:** "Recorded Audio is more sensitive than Line-in Audio in recognition," but using it where Line-in fits causes more false positives. - [FAQ: Service usage](https://docs.acrcloud.com/faq/service-usage)
- **Terminology:** ACRCloud's docs have an EDM and mixes section that separates three kinds of change. - [FAQ: Definition of terms](https://docs.acrcloud.com/faq/definition-of-terms)
  - "Speed" change: time and pitch together, as with a turntable or sample-rate change.
  - "Tempo" change: "Changing the time scale only."
  - Pitch shifting: "If only the frequency scale is modified but time is not scaled".
- **2016 support, on request:** ACRCloud announced support for recognizing "audio and video with pitch shifting and time shifting … no matter the contents are music, commercials or custom files." There was no self-serve switch: "Send us an email" to support@acrcloud.com. No percentage range was given. - [ACRCloud blog, 16 May 2016 (pre-2024, possibly outdated)](https://acrcloud.com/blog/pitch-shifting-supported/)
- **Spinitron 2020:** Spinitron staff hypothesized that pitch shift used to fit shows to time slots made recognition fail on most tracks of some pre-recorded shows. No numbers were given. - [Spinitron forum, 3 Jun 2020](https://forum.spinitron.com/t/recognition-fails-for-some-pre-recorded-shows-pitch-shift/169)
- **Spinitron 2023:** ACRCloud staff member "Peng" said a show's missed tracks were "caused by the pitch/speed change mostly from the orignial track," and on 17 Jul 2023: "We now have enabled to detect them." When asked whether this was a general fix, there was no answer in the thread. - [Spinitron forum, Jul 2023](https://forum.spinitron.com/t/audio-recognition-issues-7-3-23/991)
- **Spinitron 2024:** a Spinitron FAQ says turntable pitch adjust should not be used: "Don't use it if you want recognition to work." It also says: - [Spinitron forum FAQ, 27 Feb 2024](https://forum.spinitron.com/t/poor-recognition-performance-in-specific-programs/1220)
  - A CD player set less than 1% off was "enough to defeat recognition."
  - "recognition can fail if speed is very stable but just a percent off."
  - "Either pitch shift or time stretch will affect recognition."
- **Broadcast monitoring stream fields:** stream objects in the Console API include `pitch_shift` and `check_pitch_shift`. They are undocumented, but suggest a per-stream setting. - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt)
- **Derivative Works Detection (2026):**
  - The docs describe it as detecting "large range of modified tracks, sped up/down, pitch shifting content." - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt)
  - It is enabled per File Scanning container ("1: enable the derivative works detection"). "The *_time_offset_ms fields are only returned when Derivative Works Detection is enabled." Metadata includes "time skew" and "frequency skew" (the latter "a distortion in the frequency domain"). No tolerance thresholds are given. - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt)
  - Marketing copy says it identifies tracks "even when those tracks have been significantly altered through speed or pitch shifting." There are no accuracy figures, no ranges, and no statement on custom buckets or real-time identify. - [ACRCloud: Copyright Compliance & Data Deduplication](https://acrcloud.com/copyright-compliance-data-deduplication/)
  - It launched publicly with TikTok's SoundOn on 2 Apr 2026. - [TikTok Newsroom, 2 Apr 2026](https://newsroom.tiktok.com/soundon-partners-with-acrclouds-new-derivative-works-detection-service?lang=en); [Music Business Worldwide](https://www.musicbusinessworldwide.com/tiktoks-distro-service-soundon-cracks-down-on-manipulated-audio-via-acrcloud-partnership); [Digital Music News, 2 Apr 2026](https://www.digitalmusicnews.com/2026/04/02/tiktok-soundon-acrcloud-partnership/)
  - Revelator, a distributor using it, notes that results are flags for human review and that "lower-confidence matches" should be checked. - [Revelator help: ACRCloud FAQs](https://helpdesk.revelator.com/support/solutions/articles/69000828832-acrcloud-faqs)
- **Vendor-hosted DJ-mix claim:** a guest post by hearthis.at's founder says ACRCloud-based DJ-mix tracklisting works "even with pitch shifts." There are no accuracy numbers. - [ACRCloud blog guest post, 6 Dec 2016 (pre-2024)](https://www.acrcloud.com/blog/avoid-copyright-infringement-generate-tracklist-mixes-mashups-music-streaming-services/)
- **Match score:** "Match confidence score. Range: 70 - 100". - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt)
- **Academic context:** DJ sets are typically tempo- and pitch-matched, which makes identification harder. Dedicated tempo- and pitch-robust fingerprinting research exists (e.g., JKU Linz quad-based fingerprinting). - [JKU preprint](https://www.cp.jku.at/research/papers/preprint_TASLP2509248.pdf); [arXiv 1304.0793](https://arxiv.org/pdf/1304.0793.pdf)

### Inferences
- **Default engine fails the core case:** CDJs at ±8% without key lock cause a "speed" change. With Master Tempo or key lock on, they cause a "tempo" change. Spinitron's evidence that about 1% can defeat recognition implies the default engine will often miss pitched-up or pitched-down club playback.
- **Configuration needed:** Dubplate must ask ACRCloud to enable pitch/speed detection on its identify project, or use Derivative Works Detection for set scanning. Then it must benchmark at 0, ±2, ±4, ±6 and ±8%, with key lock on and off, plus heavy EQ and filtering and two-track overlaps.
- **Cover engine as fallback:** the cover/humming engine may tolerate key and tempo changes better. It needs raw audio in the bucket, though (no fingerprint uploads), which weakens the privacy story.
- **Real-time support unclear:** Derivative Works Detection appears positioned for catalog and file scanning by distributors. Whether it is available for real-time identify calls from a phone is undocumented.

### Gaps
- No published tolerance ranges for speed, tempo or pitch for any mode, and no independent benchmarks of ACRCloud under pitch or tempo change.
- No noise or SNR robustness figures (club level, bass, crowd) were found.
- Not known whether "pitch shift detection" on identify projects is still request-only in 2026, whether it costs extra, or how it affects false positives.
- Not known how ACRCloud handles two overlapping tracks (DJ blends) in one 10-second sample. Whether `custom_files` can return two matches is not stated.

---

## 4. Long recordings: File Scanning and broadcast monitoring for DJ sets and streams

### Takeaway
"File Scanning" is the right product for 1-2 hour sets. You create a container bound to your bucket(s), optionally with "ACRCloud Music" too, choose Recorded or Line-in, "Traverse Scanning" and optionally Derivative Works Detection, then upload a file, a fingerprint, or a platform URL. Results come back with per-match offsets and played duration via the console, export, API or callback. SoundCloud URLs are not listed as supported.

Live streams (radio shows, livestreamed sets) use "Broadcast Monitoring for Custom Content." Neither product has a public price. Unofficial hints are about US$1.4/hour-equivalent for file scanning (one user estimate) and about US$26/stream/month for custom stream monitoring (an unverified aggregator figure).

### Cited Findings
- **Container settings:** Audio Engine (Audio Fingerprinting or Speech Recognition), Audio Source (Recorded or Line-in), and Scanning Policy. - [Tutorial: Recognize Custom Content](https://docs.acrcloud.com/get-started/tutorials/recognize-custom-content)
  - Traverse Scanning is for "multiple songs at different points in a file"; Points Scanning is for one song per file.
  - Upload types are Audio, Fingerprint, or YouTube URL. Results can be browsed or exported, and there is a File Scanning API.
- **Supported platforms:** "Currently, supported platforms are Youtube,Twitter, Tiktok, Vimeo, Brightcove...etc." SoundCloud and Mixcloud are not listed. - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt)
  - MixesDB similarly says "other popular platforms for DJ mixes aren't supported yet." - [MixesDB: Tracklist Generation Tools, last modified 23 Apr 2025](https://www.mixesdb.com/w/Help:Tracklist_Generation_Tools)
- **Result fields:** - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt)
  - `play_offset_ms`: "The time position of the audio/song being played (millisecond)".
  - `db_begin_time_offset_ms`: "Position of beginning of the recognition on database file".
  - `played_duration`, and `sample_begin_time_offset_ms`.
  - Music results can contain several entries with different offsets.
  - Callback: "if the state = 1, the results will be posted to the callback url".
- **Container size:** a container's `size` is "the total duration(seconds) of the uploaded files in this container". This suggests per-duration metering. - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt)
- **File size:** upload limit is under 500 MB per audio or fingerprint file. Presigned upload is recommended above 100 MB. - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt)
- **Product page:** ACRCloud has a "Podcast & DJ Mix Music Identification" use case: a "Batch File Scanning API for podcasts, DJ mixes, radio archives and long videos" with timestamps and ISRC/UPC. - [acrcloud.com llms.txt](https://acrcloud.com/llms.txt)
- **User test:** a MixesDB editor ran a 1h47m set through File Scanning during the free trial. The output was "super detailed," with "a few false positives." They estimated "about $2.50" for a set that length. The test date is unknown; the page was last modified 23 Apr 2025. - [MixesDB](https://www.mixesdb.com/w/Help:Tracklist_Generation_Tools)
- **Broadcast Monitoring for Custom Content:** monitors "live streams, radio or TV stations with your custom database". - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt)
  - Your own live channel bucket needs the Live Channel Fingerprinting Tool, or you can import existing channels without a local server. - [FAQ: Service usage](https://docs.acrcloud.com/faq/service-usage)
  - Results include `played_duration` (seconds) and `timestamp_utc` (song start for custom monitoring). There is a `min_duration` filter. - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt)
- **Stream monitoring price (unofficial):** "Approx. US$26 per stream per month", labeled "representative" and unverified against ACRCloud. - [APIs.io ACRCloud plans, compiled 21 Jun 2026](https://apis.io/plans/acrcloud/acrcloud-plans-pricing/)
- **Metering model:** Custom Recognition and File Scanning are metered "per recognition" and "per scanned hour" respectively; rates are behind login. - [sunowatermarkremover.com ACRCloud review, 14 Oct 2026](https://sunowatermarkremover.com/blog/acrcloud-review/); [APIs.io](https://apis.io/plans/acrcloud/acrcloud-plans-pricing/)
- **Old File Scan Tool repos:** `acrcloud_scan_files_python3` was last pushed 2023-07-28 and `acrcloud_scan_files_python` 2022-08-29 (possibly outdated). - [GitHub acrcloud org](https://github.com/acrcloud)

### Inferences
- **SoundCloud workaround:** SoundCloud is not a supported URL source, so Dubplate would have to obtain the audio itself (subject to SoundCloud's terms and rights) and upload a file or fingerprint. Alternatively, it could have users or DJs submit files.
- **Privacy-preserving set scans:** uploading a locally generated fingerprint of the whole set to File Scanning avoids sending set audio to ACRCloud.
- **Price ballpark:** the MixesDB estimate implies about US$1.40 per scanned hour. That is a single unofficial data point of unknown date. Treat it as order-of-magnitude only.

### Gaps
- No official per-hour File Scanning price, per-stream monitoring price, or minimums.
- Maximum file duration for scanning is not stated (only 500 MB).
- Whether Derivative Works Detection costs extra, and whether it works against custom buckets, is not stated.
- No accuracy data for two-track overlaps in Traverse Scanning.

---

## 5. Mobile SDKs, React Native/Expo, the REST route, clip length, latency, regions

### Takeaway
Official SDKs exist for iOS, Android ("UniversalSDK"), Unity and several server languages. There is no official React Native, Expo or Flutter module.

ACRCloud's own Identification API docs include a React Native sample that records 8 seconds with `expo-av` and posts to `/v1/identify`, so the record-then-upload approach is explicitly supported. Sign requests on a backend rather than shipping the secret in the app.

The limits are under 5 MB per sample, with under 15 seconds "generally better." The SDKs use 10 seconds. There are three AWS regions (Ireland, Oregon, Singapore), and Ireland (eu-west-1) is the closest to the Caucasus. No latency figures are published.

### Cited Findings
- **Identify request:** `POST https://identify-eu-west-1.acrcloud.com/v1/identify` (use your project host), multipart/form-data, HMAC-SHA1 signature. - [Identification API reference](https://docs.acrcloud.com/reference/identification-api/identification-api.md)
  - `data_type` is `audio` or `fingerprint`; fingerprint is recommended because it reduces bandwidth and speeds recognition.
  - "The file size should be below 5M Bytes"; "files that are less than 15 seconds are generally better."
- **React Native sample:** the same page includes a React Native sample using `expo-av` to record 8 seconds (.m4a on Android, .wav on iOS), sign the request and POST it with `fetch`. Client samples use 5-10 second timeouts. - [Identification API reference](https://docs.acrcloud.com/reference/identification-api/identification-api.md)
- **SDK clip length:** "SDKs use 10 seconds of audio per request." - [Tutorial: Recognize Custom Content](https://docs.acrcloud.com/get-started/tutorials/recognize-custom-content)
- **Error codes:** 3003 "Request count limit exceeded, please upgrade your account"; 3015 "QpS limit exceeded"; 1001 "No recognition result"; 3014 "Invalid signature". - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt)
- **Plan limits in docs:** FreeTrial (200 requests/day, 2 QPS), Free (200/day, 1 QPS), Premium (unlimited/day, 10 QPS). "day_limit … -1 means unlimited". These appear in Console API docs and may be example values. - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt)
- **Regions:**
  - Buckets, projects and containers: "eu-west-1,us-west-2,ap-southeast-1". - [Console API: Buckets](https://docs.acrcloud.com/reference/console-api/buckets)
  - AWS sites per the DPA: Ireland EU, Oregon US, Singapore. - [DPA](https://www.acrcloud.com/dpa/)
  - A separate China host (`identify-cn-north-1.acrcloud.cn`) appears in the Java sample. - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt)
  - The homepage cites "deployment regions (Americas, Europe, Asia Pacific)." - [acrcloud.com llms.txt](https://acrcloud.com/llms.txt)
- **GitHub SDK activity (checked 2026-12-10):** - [GitHub acrcloud org](https://github.com/acrcloud)
  - acrcloud_sdk_ios: last push 2025-07-21, 5 open issues.
  - ACRCloudUniversalSDK (Android): 2026-10-14.
  - acrcloud_sdk_android_extr: 2026-08-03.
  - acrcloud_sdk_python: 2026-06-17, 152 stars.
  - acrcloud_sdk_java: 2026-10-13.
  - acrcloud_sdk_linux_c: 2026-11-24.
  - acrcloud-cli: 2026-06-01.
  - acrcloud_sdk_unity3d: 2021-07-13.
  - No Flutter or React Native repo exists.
- **iOS SDK packaging issues:** open issues include "SPM support" (2022-06-20), "CocoaPods support" (2022-05-06), "Unable to archive app with bitcode enabled" (2021) and a framework-header include issue (2023), with no resolution shown. Integration is by downloading the framework zip; the README shows ObjC and Swift demos, with `rec_mode_remote`, `rec_mode_local` and `rec_mode_both`. - [acrcloud_sdk_ios issues](https://github.com/acrcloud/acrcloud_sdk_ios/issues); [README](https://github.com/acrcloud/acrcloud_sdk_ios)
- **Community npm packages:** - [Socket: greact-acr-cloud](https://socket.dev/npm/package/greact-acr-cloud); [npm: acrcloud](https://npmjs.com/package/acrcloud); [Socket: acr-cloud](https://socket.dev/npm/package/acr-cloud)
  - `greact-acr-cloud` targets React Native ≥0.44 at stable v0.3.1, which is very old. Expo support is unknown.
  - `acrcloud` (Node.js, v1.4.0) and `acr-cloud` (Node) are server-side wrappers.
- **Android testing:** the emulator can't record; "record error" usually means a missing mic permission. - [FAQ: Service usage](https://docs.acrcloud.com/faq/service-usage)

### Inferences
- **Recommended Expo architecture:** record 8-12 seconds with Expo's audio module. In current Expo SDKs that is likely `expo-audio`; the `expo-av` used in ACRCloud's sample has been superseded, so verify. Upload to Dubplate's backend in the EU. The backend signs the request, optionally converts to a query fingerprint with `acrcloud_extr -cli` or the Python SDK, and calls identify-eu-west-1. This keeps `access_secret` off devices and lets Dubplate log and rate-limit.
- **Native iOS SDK:** using it in Expo needs a custom config plugin or dev client and manual framework embedding, since there is no SPM or CocoaPods distribution. Its main benefit (on-device fingerprinting, offline mode) is not needed if the backend fingerprints.
- **Region choice:** no region sits in the Caucasus or Middle East. Ireland is the nearest; Yerevan and Tbilisi to Ireland round trips are an added network cost, not measured here.

### Gaps
- No official latency or response-time numbers. No status page or SLA was found on the pages read.
- QPS limits for paid custom-content plans are not public.
- Whether the "200/day" trial figure applies to custom-bucket identify in 2026 is unverified, because it may be an example value.

---

## 6. Pricing at small scale (hundreds to thousands of tracks; thousands of queries/month)

### Takeaway
As of Oct-Dec 2026 ACRCloud publishes no prices. acrcloud.com/pricing redirects to console.acrcloud.com/pricing, which requires login. Its public text is only "Flexible pricing models ensuring you only pay for the recognition you use." The trial is 14 days with no card, or ends earlier when a usage limit is hit. All numeric prices found are unofficial or old. Budget figures must come from a logged-in console view or from sales.

### Cited Findings
- **Pricing page redirect:** `https://www.acrcloud.com/pricing/` 301-redirects to `https://console.acrcloud.com/pricing`, which on 2026-12-10 rendered only a login/signup screen. - [console.acrcloud.com/pricing](https://console.acrcloud.com/pricing)
  - The login screen also says: "Please do not use a VPN to register an account" and rejects disposable email addresses.
- **Pricing page text:** "Flexible pricing models ensuring you only pay for the recognition you use", with "Start Free Trial" and "Contact Sales" buttons. Metering is per recognition (lookups) and per scanned hour (file scanning). - [sunowatermarkremover.com review, updated 14 Oct 2026](https://sunowatermarkremover.com/blog/acrcloud-review/)
- **Trial:** "Unless otherwise stated, a trial lasts 14 calendar days or ends earlier when its usage limit is reached." (Terms §17.1). Fees are as "stated in the applicable order or plan", payment is by card or bank transfer, and fees are "non-refundable after the relevant billing event" (§17.2-17.3). - [Terms, 3 Nov 2026](https://www.acrcloud.com/terms/)
  - "14-day free trial, no credit card required". - [acrcloud.com llms.txt](https://acrcloud.com/llms.txt)
  - "You will have 14 days for the free trial after registration. You can find the pricing on this page (login required)." - [Tutorial](https://docs.acrcloud.com/get-started/tutorials/recognize-custom-content)
- **No free tier for API use:** MixesDB says ACRCloud offers only a 14-day trial and no free API tier, unlike AudD. - [MixesDB, 23 Apr 2025](https://www.mixesdb.com/w/Help:Tracklist_Generation_Tools)
- **Unofficial figures (dated):**
  - About US$26 per stream per month for custom stream monitoring, "representative", not verified. All other rows show no figure. - [APIs.io, compiled 21 Jun 2026](https://apis.io/plans/acrcloud/acrcloud-plans-pricing/)
  - About US$2.50 for one 1h47m File Scanning job (user estimate; test date unknown). - [MixesDB, 23 Apr 2025](https://www.mixesdb.com/w/Help:Tracklist_Generation_Tools)
  - 100 requests/day free, then "$5.8 per 1000 requests". This is a user post about music recognition from about Dec 2019, so it is outdated and not custom-content pricing. - [dBpoweramp forum](https://forum.dbpoweramp.com/forum/other-topics/wishlist/39494-acrcloud-recognition-and-metadata)
  - Console API sample responses show `unit_price: 50`, with no unit or currency explained. - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt)
  - A search snippet attributed "starting $9/mo" and "broadcast monitoring from $299+/mo" to trackradar.ai, but the fetched page contained no ACRCloud pricing. The figure is unreliable and the source is a vendor that uses ACRCloud as a fallback. - [TrackRadar comparison](https://trackradar.ai/compare/acrcloud-vs-audd-vs-shazam)
  - A Nov 2026 survey also found no ACRCloud figures. It notes that concrete free-tier numbers "are not consistently published outside the account dashboard." - [PicassoIA blog, 15 Nov 2026](https://blog.picassoia.com/music-recognition-api-free-options-limits-pricing-and-alternatives)
- **Comparison point:** AudD at about $5/month per 1,000 requests, plus about $5 per extra 1,000 (third-party, autumn 2026). - [PicassoIA blog](https://blog.picassoia.com/music-recognition-api-free-options-limits-pricing-and-alternatives)

### Inferences
- **Budget view:** at a few thousand scans per month, even the old $5.8/1,000 figure would mean tens of dollars per month for queries. Bucket storage fees, plan minimums, pitch/speed detection surcharges and File Scanning hours are the unknowns that could dominate. Ask sales specifically about:
  - minimum monthly commitment;
  - custom-bucket storage pricing by hours or files;
  - whether pitch/speed or Derivative Works Detection is extra;
  - per-hour File Scanning rate;
  - QPS limits;
  - EEA-region surcharge, if any.
- **Plan the trial:** the 14-day window plus deletion on downgrade to Free means Dubplate should plan the evaluation tightly, ideally with a pre-built test set of pitched and EQ'd club recordings, and move to paid before day 14 if the catalog must persist.

### Gaps
- No official current price for custom-content identify, bucket storage, File Scanning per hour, custom stream monitoring, cover/humming, Derivative Works Detection, minimum fees or overage. All are behind login or sales. Not verified because the console needs an account; I did not register.
- The trial usage quota for custom content in 2026 is unknown (the "200/day" docs value is possibly an example).

---

## 7. Known users in DJ and electronic music

### Takeaway
ACRCloud is widely used under the hood by consumer and hobbyist track-ID tools and DJ-mix tracklisting:
- hearthis.at (2016)
- Genius, Beatfind, AHA Music
- Audile, FlairMax, RipThatSet
- open-source MixID and Tracklistify
- TrackRadar (as a fallback)

It is also used by broadcast logging (Spinitron) and distributors (TikTok SoundOn, Revelator) for derivative-works checks. I found no confirmed DJ-focused unreleased-ID app built mainly on ACRCloud custom buckets. Trakd, which does unreleased IDs, does not name its backend on its App Store page.

### Cited Findings
- **hearthis.at (2016):** the German platform for DJs and producers used ACRCloud for automatic DJ-mix tracklists. It split uploads into 20-second parts, analyzed about 170,000 segments per day, and produced tracklists with "start and endpoints of each track" (vendor-hosted guest post). - [ACRCloud blog, 6 Dec 2016 (pre-2024)](https://www.acrcloud.com/blog/avoid-copyright-infringement-generate-tracklist-mixes-mashups-music-streaming-services/)
  - MixesDB says hearthis.at Premium "reportedly" still uses it. - [MixesDB](https://www.mixesdb.com/w/Help:Tracklist_Generation_Tools)
- **ACRCloud-based tools listed by MixesDB:** AHA Music (Chrome extension), FlairMax (Windows; Shazam and ACRCloud), Audile (Android, open source; AudD and ACRCloud), Genius app ("Music recognition is powered by ACRCloud"), Beatfind (Android), and RipThatSet (ShazamIO, falling back to ACRCloud). - [MixesDB, 23 Apr 2025](https://www.mixesdb.com/w/Help:Tracklist_Generation_Tools)
- **Open source:** MixID (GitHub) identifies songs in DJ sets using ACRCloud and other services. Tracklistify uses multiple providers including ACRCloud. - [github.com/elvista/MixID](https://github.com/elvista/MixID); [Tracklistify mirror](https://gh.r-mj.com/betmoar/tracklistify)
- **TrackRadar:** routes audio "through AudD first, then Shazam, then ACRCloud if previous services fail." It also says ACRCloud lets you "upload your own audio files to create a private fingerprint database," for example to identify unreleased music. TrackRadar is not neutral. - [TrackRadar comparison](https://trackradar.ai/compare/acrcloud-vs-audd-vs-shazam)
- **Trakd:** a search snippet said Trakd is "powered by ACRCloud." Its App Store page (v1.7.5, Roji Labs LLC) does not mention ACRCloud. It says it checks "trakd's own library of unreleased IDs first, then the full catalog" and builds timestamped tracklists from YouTube or SoundCloud links. Unconfirmed. - [App Store: Trakd](https://apps.apple.com/app/id6759996199)
- **Spinitron:** a radio playlist logging platform (college and community radio) that uses ACRCloud as its recognition partner. - [Spinitron forum](https://forum.spinitron.com/t/poor-recognition-performance-in-specific-programs/1220)
- **Distributors:**
  - TikTok SoundOn uses Derivative Works Detection (Apr 2026). - [TikTok Newsroom](https://newsroom.tiktok.com/soundon-partners-with-acrclouds-new-derivative-works-detection-service?lang=en)
  - Revelator Pro integrates ACRCloud audio detection. - [Revelator](https://helpdesk.revelator.com/support/solutions/articles/69000828832-acrcloud-faqs)
  - Other named customers include Deezer, Believe and Xiaomi. - [sunowatermarkremover.com review](https://sunowatermarkremover.com/blog/acrcloud-review/)
- **Scale claims:** a music database of "more than 150 million tracks" and "70,000+ radio and TV stations" indexed. - [acrcloud.com llms.txt](https://acrcloud.com/llms.txt)
- **Beatport Track ID (May 2026):** Beatport launched a club and DJ-mix recognition feature. Its backend is not stated in the results seen; it is not confirmed as ACRCloud. - [EDMTunes, May 2026](https://www.edmtunes.com/2026/05/beatport-launches-track-id-music-discovery-tool-for-djs/); [We Rave You](https://weraveyou.com/2026/05/beatport-track-id-music-recognition-dj-2026/)

### Inferences
- **Fit for the market:** ACRCloud is the de facto developer backend for hobbyist DJ-mix ID, which suggests it is workable for mixes. Most of those uses target released catalog (ACRCloud Music) rather than private buckets.
- **Competitive risk:** Beatport Track ID (2026) and Trakd's unreleased-ID library are direct competitors for Dubplate's positioning.

### Gaps
- No published case study of an unreleased or promo track-ID service on ACRCloud custom buckets.
- Trakd's and Beatport's backends are unconfirmed. 1001Tracklists' and Mixcloud's recognition vendors were not found.

---

## 8. Reported weaknesses, outages and developer complaints

### Takeaway
The recurring complaints are:
- sensitivity to pitch/speed changes (2020-2024 Spinitron reports; fixed per account by ACRCloud staff on request);
- opaque, login-gated pricing and no free tier after the 14-day trial;
- some false positives (File Scanning; "Recorded" mode);
- stale or awkward SDK packaging (no SPM or CocoaPods for iOS, an old File Scan Tool, Python SDK build issues).

I found no public outage or status-page incidents. Reddit, Hacker News and Stack Overflow searches returned no ACRCloud-specific threads in this pass.

### Cited Findings
- **Pitch/speed failures:**
  - Recognition failed on most tracks of pitch-adjusted pre-recorded shows (2020). - [Spinitron forum, 3 Jun 2020](https://forum.spinitron.com/t/recognition-fails-for-some-pre-recorded-shows-pitch-shift/169)
  - About 30 minutes of misses on a show (2023). ACRCloud blamed "pitch/speed change" and then "enabled to detect them." - [Spinitron, Jul 2023](https://forum.spinitron.com/t/audio-recognition-issues-7-3-23/991)
  - In the same 2023 thread, some tracks were recognized from clean files but not from the broadcast stream. - [Spinitron, Jul 2023](https://forum.spinitron.com/t/audio-recognition-issues-7-3-23/991)
  - A CD player under 1% off "enough to defeat recognition" (2024). - [Spinitron FAQ, 27 Feb 2024](https://forum.spinitron.com/t/poor-recognition-performance-in-specific-programs/1220)
- **False positives:** - [MixesDB](https://www.mixesdb.com/w/Help:Tracklist_Generation_Tools); [FAQ: Service usage](https://docs.acrcloud.com/faq/service-usage)
  - "a few false positives" in a 1h47m File Scanning test (MixesDB).
  - Using Recorded Audio where Line-in fits raises false positives (ACRCloud FAQ).
- **Cost and access complaints:**
  - ACRCloud "is not free" in FlairMax and Audile, and it has no free tier, unlike AudD. - [MixesDB](https://www.mixesdb.com/w/Help:Tracklist_Generation_Tools)
  - "Expensive for individuals, limited underground catalog" (comparison blog, about late 2025, unverified). - [TrackRadar](https://trackradar.ai/compare/acrcloud-vs-audd-vs-shazam)
  - TrackRadar's page headline cites "73% on underground tracks" and "12%" without saying which service scored which. - [TrackRadar](https://trackradar.ai/compare/acrcloud-vs-audd-vs-shazam)
- **Underground accuracy elsewhere:** a separate 2026 test of a different tool (TrackSniff) found that recognition of underground house was "mixed." This is general evidence that DJ-mix ID of niche electronic music is hard, not ACRCloud-specific. - [Digital DJ Tips, updated 17 Feb 2026](https://www.digitaldjtips.com/tracksniff-shazam-alternative/)
- **SDK issues:** - [acrcloud_sdk_ios issues](https://github.com/acrcloud/acrcloud_sdk_ios/issues); [acrcloud_sdk_python issues](https://github.com/acrcloud/acrcloud_sdk_python/issues)
  - iOS SDK: open, unanswered requests for SPM (2022) and CocoaPods (2022) support, a bitcode archive error (2021), and a framework-header issue (2023).
  - Python SDK: "A lost of files returning with 'No match 1001'" (Nov 2023, closed), "create_fingerprint_by_filebuffer exception 2010" (Dec 2023, open), "Segmentation fault" (Jan 2023), "incompatible with >=python3.10" (Apr 2023), and "apple m1 chip" (2021, open).
- **Outdated File Scan Tool:** the File Scan Tool page links a Python repository "last updated five years ago" (per the Oct 2026 review). The GitHub repos were last pushed 2022-2023. - [sunowatermarkremover.com review](https://sunowatermarkremover.com/blog/acrcloud-review/); [GitHub acrcloud org](https://github.com/acrcloud)
- **Docs quality:** the docs contain placeholder text, for example "This endpoint allows you to get free cakes" on a UCF endpoint. - [docs llms-full.txt](https://docs.acrcloud.com/llms-full.txt)
- **Registration friction:** the console warns "Please do not use a VPN to register an account" and refuses disposable or relay email addresses. - [console.acrcloud.com](https://console.acrcloud.com/pricing)

### Inferences
- **Must-test items:** pitch/speed robustness and false positives under "Recorded" mode are the two technical risks for Dubplate. Both should be acceptance criteria in a trial with real club recordings from Yerevan and Tbilisi venues.
- **SDK maintenance:** the iOS SDK looks lightly maintained, with packaging requests open for years. That supports the backend-REST architecture over native SDK integration in Expo.
- **Signup from the region:** the VPN warning could matter if team members in Armenia or Georgia register through VPNs. Register directly.

### Gaps
- No outage history, status page or SLA terms were found; I did not search status pages specifically.
- No Reddit (r/DJs, r/Beatmatch, r/webdev), Hacker News or Stack Overflow threads about ACRCloud surfaced in this pass.
- No independent benchmark comparing ACRCloud with Audible Magic, BMAT, Pex, AudD or open-source tools on DJ-mix or club recordings was found. Audible Magic markets a competing "Broad Spectrum" for transformed audio. - [Audible Magic, Jun 2024](https://www.audiblemagic.com/2024/06/06/audible-magics-broad-spectrum-detecting-transformed-audio/)
