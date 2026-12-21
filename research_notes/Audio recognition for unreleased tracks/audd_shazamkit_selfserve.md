# Private-catalog music recognition other than ACRCloud: AudD, Apple ShazamKit custom catalogs, and other self-serve options (research notes, as of 2026-12-10)

Scope note: ACRCloud was out of scope and is covered elsewhere. All prices are USD and are dated where a date was visible. Anything older than 2024 is flagged "(pre-2024, possibly outdated)". Vendor articles (audd.io/resources) are marketing and are treated as claims, not independent evidence.

## Key question 1: AudD. Private custom database, how to upload, limits, pricing at small scale, mic vs long-file/stream recognition, robustness, data terms, SDKs, latency

### Takeaway
AudD does offer a private "custom catalog". You upload tracks by file or URL to `POST https://api.audd.io/upload/`, and later recognition calls on the same account can match them. The endpoint is not self-serve: it is enabled only on request. Retention is stated plainly: AudD "may store the audio files for up to 72 hours" and keeps fingerprints "for an unrestricted period". Server-side recognition is cheap at Dubplate's scale (about $5 per 1,000 requests, and a 1-hour DJ set costs about $1.50). The costs of the custom catalog itself (setup, storage, required plan tier) are not published, and AudD makes no published claim of robustness to ±8% pitch or tempo change.

### Cited Findings
**Custom catalog: existence, access and mechanics**
- Endpoint `POST https://api.audd.io/upload/`, with parameters `api_token` (required), `audio_id` (required, integer, returned with recognition results), and either `url` (AudD downloads the file) or `file` (multipart). A successful upload returns `{"status": "success", "result": null}` - [AudD docs: Songs uploading](https://docs.audd.io/upload_audio_endpoint)
- Access is gated: "Access to this endpoint isn't available by default." You contact your AudD representative to get it - [AudD docs: Songs uploading](https://docs.audd.io/upload_audio_endpoint). The docs index labels it "special access required" - [docs.audd.io/llms.txt](https://docs.audd.io/llms.txt)
- Privacy of matches: uploaded songs are available for recognition "only to you" - [AudD docs: Songs uploading](https://docs.audd.io/upload_audio_endpoint). "Later recognition calls on the same account can match against those tracks" - [docs.audd.io/llms.txt](https://docs.audd.io/llms.txt)
- AudD's own docs list "Protect unreleased music: pre-release uploads for leak detection" and "Bulk catalog upload: catalogs from a few tracks to millions" as custom-catalog use cases - [docs.audd.io/llms.txt](https://docs.audd.io/llms.txt)
- Metadata: AudD recommends keeping metadata on your own side and sending integer IDs. AudD can store metadata on request - [AudD docs: Songs uploading](https://docs.audd.io/upload_audio_endpoint)
- The Swift SDK says: "The SDK exposes only `add` - there is no public `list` or `delete`". Calls without access throw `.customCatalogAccess` - [AudD Swift SDK docs](https://docs.audd.io/sdks/swift.md)
- One third-party SDK listing says reusing an ID replaces that ID's fingerprint. An SDK source note says custom-catalog uploads are "billed per attempt". Both come from SDK listings and docs.rs, not the main docs, so treat them as unverified - [docs.rs audd custom_catalog.rs](https://docs.rs/crate/audd/1.5.9/source/src/custom_catalog.rs)

**Data terms for uploaded audio**
- Exact terms on the upload page: by uploading you confirm you have the rights to upload the files and to let AudD process them. AudD "may store the audio files for up to 72 hours". AudD "may create fingerprints from the files and store and process those fingerprints for an unrestricted period" - [AudD docs: Songs uploading](https://docs.audd.io/upload_audio_endpoint)
- The full Terms of Service and Privacy Policy pages render with JavaScript, and their text could not be retrieved ("Loading the Terms of Service…"). The structured data shows the legal entity "AudD, LLC" with a Dover, DE, US address. Privacy contact: privacy@audd.io. Terms contact: hello@audd.io - [audd.io/terms](https://audd.io/terms/), [audd.io/privacy](https://audd.io/privacy/)

**Pricing (pricing page dateModified 2026-10-07)**
- Free trial: 300 requests in total within 14 days, no card. Indie: $5/month with 1,000 requests included, then $5.00 per 1,000. Startup: $450/month with 100,000 included, then $4.50 per 1,000. Pro: $850/month with 200,000 included, then $4.25 per 1,000. Custom plans go "down to about $2 per 1,000 at very large volumes" - [AudD pricing](https://audd.io/pricing)
- Enterprise (long-file) endpoint: "counts one request per 12 seconds of audio scanned". At $5 per 1,000 that means a 60-minute file (300 requests) costs $1.50. The pricing page says any paid plan can use it - [AudD pricing](https://audd.io/pricing)
- Streams: $45 per stream per month against AudD's 160M-song database. Against "your own uploaded catalog" it is $25 per stream per month, set up by request, and "Catalog setup and storage fees are quoted separately". Billing "is by capacity, not by the hour" - [AudD pricing](https://audd.io/pricing)
- Conflict: the enterprise doc says "subscriptions start at $2 per 1,000 requests", while the pricing page lists $5 per 1,000 on Indie and about $2 only at very large volume - [AudD enterprise docs](https://docs.audd.io/enterprise.md) vs [AudD pricing](https://audd.io/pricing)
- Possible plan-tier gate: a 2026-11-24 AudD article says enterprise features are "available on a Startup plan or higher, on request", which conflicts with the pricing page's "any paid plan" - [AudD: Best music recognition APIs 2026](https://audd.io/resources/articles/best-music-recognition-apis)
- Public `test` token: 10 requests per day, standard endpoint only - [docs.audd.io/llms.txt](https://docs.audd.io/llms.txt)

**Short-clip (mic) recognition, standard endpoint**
- Files up to 10 MB. Larger files should use the enterprise endpoint (error #400). There are no rate limits, and parallel requests are allowed. Custom terms apply above 500,000 requests per month - [AudD docs](https://docs.audd.io/)
- Latency: standard is about 0.1-1.5 s - [AudD docs](https://docs.audd.io/). Elsewhere: "typically returning in under two seconds" - [AudD: How AudD identifies songs (2026-11-24)](https://audd.io/resources/articles/how-audd-identifies-songs)
- The Swift SDK does not record from the mic. Its inputs are a URL, a file, raw bytes or an InputStream. It needs iOS 15+ and Swift 5.9+ and installs via SPM (`audd-swift` from 1.5.22) - [AudD Swift SDK docs](https://docs.audd.io/sdks/swift.md)
- There are official SDKs for 11 languages (Python, Node.js, Go, Rust, PHP, Swift, Kotlin, .NET, Java, C, C++). There is no React Native SDK - [AudD docs](https://docs.audd.io/), [AudD SDK index](https://docs.audd.io/llms.txt)

**Long files and DJ sets, enterprise endpoint**
- `https://enterprise.audd.io/`. The file is split into 12-second chunks. Parameters: `skip` (chunks skipped after each scanned chunk), `every` (chunks scanned in a row), `limit` (maximum chunks), `skip_first_seconds`, `use_timecode`, and `accurate_offsets=true` (adds `start_offset` and `end_offset` in ms) - [AudD enterprise docs](https://docs.audd.io/enterprise.md)
- Response: per result, `offset` (where the 12-second fragment starts in your file), `timecode` (position in the original song), and `songs[]` with `score`, `artist`, `title`, `isrc` and other fields. The example is an hour-long mix with 63 chunks and `execution_time` 38.3 s - [AudD enterprise docs](https://docs.audd.io/enterprise.md)
- File size is "Unlimited". The server "chunks the file server-side and supports days-long files". Response time is "seconds to minutes". Default concurrency limits can be raised - [AudD docs](https://docs.audd.io/)
- DJ sets and broadcasts are a listed use case, with `limit` and `every` to cap output - [docs.audd.io/llms.txt](https://docs.audd.io/llms.txt)
- Default SDK timeouts: 60 s for standard, 1 h for enterprise - [docs.audd.io/llms.txt](https://docs.audd.io/llms.txt)
- Streams accept HLS, Icecast, m3u8 and Twitch/YouTube shortcuts, with webhook callbacks, `callbacks="before"`, or longpoll - [docs.audd.io/llms.txt](https://docs.audd.io/llms.txt)

**Robustness (vendor claims only)**
- Features are "chosen to survive background interference". "The fingerprint accommodates minor tempo changes". "performances that diverge significantly from the studio recording are harder". AudD publishes no pitch-shift claim and no accuracy figures - [AudD: How AudD identifies songs (2026-11-24)](https://audd.io/resources/articles/how-audd-identifies-songs)
- The docs index does not mention noise, pitch or tempo robustness at all - [docs.audd.io/llms.txt](https://docs.audd.io/llms.txt)

### Inferences
- Small-scale cost for mic scans: 3,000 scans per month on Indie comes to about $5 + 2 × $5 = $15/month, assuming the custom catalog is allowed on Indie, which is unconfirmed. Scanning 100 one-hour DJ sets per month would add about 30,000 requests, or roughly $150. The `every`/`skip` sampling options can cut this by 2-10x.
- AudD fits a server-side architecture: the RN app records a clip with expo-audio and POSTs it to Dubplate's backend, which calls AudD. That keeps the API token off the device, and no native module is needed.
- Privacy: label audio leaves the label and reaches AudD (stored for up to 72 hours), and AudD keeps fingerprints indefinitely. The docs do not say AudD will not reuse uploads, for example to grow its main 160M database. Dubplate needs a written DPA or contract clause before using AudD for unreleased material.
- No public delete or list for the custom catalog means a label's takedown request needs manual action from AudD. That is a contractual and operational risk.
- Two tracks mixed together: enterprise returns `songs[]` per 12-second chunk, so a transition may show either track in adjacent chunks. Whether one chunk can return two songs is undocumented.
- AudD's claim of "minor tempo changes" is not evidence of ±8% robustness. A pilot test is required with real club recordings and DJ-pitched references at ±2/4/6/8%, with key-lock both on and off.

### Gaps
- The custom-catalog price (setup, storage, per-track), the minimum plan tier, and the maximum catalog size for small accounts are not published. Email api@audd.io.
- Whether custom-catalog tracks match on the enterprise and stream endpoints as well as the standard one. Stream matching is implied by the "$25 own catalog" price, but enterprise matching is not stated.
- The full ToS and privacy text, including retention of query audio, reuse of uploads, data location and GDPR roles, could not be fetched because the pages are JS-rendered.
- I found no measured noise or pitch/tempo robustness data, independent or vendor.
- How deletion and replacement work, and whether fingerprints are purged on contract end.

## Key question 2: Apple ShazamKit custom catalogs. How they work, server-built catalogs, on-device matching and privacy, robustness, long files, Android, cost, current status, React Native/Expo modules, licensing

### Takeaway
ShazamKit custom catalogs are free to use, run fully on-device, and are built from non-invertible signatures. A label (or Dubplate's Mac build server) can convert audio to signatures, and the raw audio need not reach Dubplate's servers or Apple. Catalogs are plain files: `.shazamcatalog` or `Data`, which can be downloaded and loaded at runtime on iOS and on Android (ShazamKit Android 2.1.1). The weak points for Dubplate are these. Apple documents `frequencySkew` but gives no maximum tolerated pitch or speed change; the WWDC guidance only covers skews under 5%. Only one match is ever returned per query. No maintained React Native or Expo module exposes custom catalogs, so a custom Expo native module is required.

### Cited Findings
**How catalogs and signatures work**
- `SHCustomCatalog` is "An object for storing the reference signatures for custom audio recordings and their associated metadata". The docs add: "Save your custom catalog and share it with others. You can also load a saved catalog." Its API: `addReferenceSignature(_:representing:)`, `add(from: URL)`, `write(to: URL)`, `init(dataRepresentation:)` and `dataRepresentation`. Availability: iOS 15+, macOS 12+, watchOS 8+, tvOS 15+, visionOS 1+ - [Apple docs: SHCustomCatalog](https://developer.apple.com/documentation/shazamkit/shcustomcatalog.md)
- `SHCatalog` exposes `minimumQuerySignatureDuration` and `maximumQuerySignatureDuration`. The docs give no numeric values - [Apple docs: SHCatalog](https://developer.apple.com/documentation/shazamkit/shcatalog.md)
- WWDC22 "Create custom catalogs at scale with ShazamKit" (2022, pre-2024, possibly outdated, but the APIs are still documented in 2026):
  - A `shazam` command-line tool "ships as part of macOS 13". Its commands are `signature`, `custom-catalog create` (with a CSV for media-item metadata), `update` and `display`, and it can "add, remove, and export both signatures and media items" - [WWDC22 session 10028](https://developer.apple.com/wwdc22/10028)
  - `SHSignatureGenerator` "signatureFromAsset", "available on all platforms": "Simply pass an AVAsset with an audio track to turn it into a signature" - [WWDC22 session 10028](https://developer.apple.com/wwdc22/10028)
  - Guidance: "create one signature for the entire duration". "A longer signature provides more opportunities for ShazamKit to match audio peaks, resulting in better accuracy" - [WWDC22 session 10028](https://developer.apple.com/wwdc22/10028)
  - Size trade-off: "if you put them all together in one catalog, you'll have a larger download and use more memory… keep the catalog files you create tightly focused… a catalog per music track or the whole album". Catalogs can be combined at runtime with `parentCatalog.add(from:)` - [WWDC22 session 10028](https://developer.apple.com/wwdc22/10028)
  - Media items can carry `timeRanges` and `frequencySkewRanges`. A match also reports `predictedCurrentMatchOffset` and `frequencySkew` - [WWDC22 session 10028](https://developer.apple.com/wwdc22/10028)
- `SHMatchedMediaItem` exposes `matchOffset`, `predictedCurrentMatchOffset`, `frequencySkew` ("A multiple for the difference in frequency between the matched audio and the query audio") and `confidence` ("The level of confidence in the match result") - [Apple docs: SHMatchedMediaItem](https://developer.apple.com/documentation/shazamkit/shmatchedmediaitem.md)

**On-device matching and privacy**
- Apple's ShazamKit page: "Respect for privacy. Audio is not shared with Apple and audio signatures cannot be inverted, ensuring content remains secure and private" - [Apple: ShazamKit](https://developer.apple.com/shazamkit/)
- WWDC22 describes ShazamKit as enabling "exact matching of any audio source within your app - all on-device" - [WWDC22 session 10028](https://developer.apple.com/wwdc22/10028)
- Android `CustomCatalog`: "All matches will be performed locally on the device against the signatures added to this Catalog" - [ShazamKit Android: CustomCatalog](https://developer.apple.com/shazamkit/android/shazamkit/com.shazam.shazamkit/-custom-catalog/index.html)

**Robustness: noise, pitch and tempo**
- Frequency skew: skewing means "raising or lowing the frequencies in the recording". "Keeping the skew to less than 5 percent should be safe and provide enough room to differentiate multiple skewed recordings". The range value ".01 indicates a 1 percent skew" - [WWDC22 session 10028](https://developer.apple.com/wwdc22/10028). This guidance is about differentiating deliberately skewed reference recordings. It does not state the maximum skew a query can have and still match.
- WWDC22 says nothing about tempo or time-stretch (key-lock) changes - [WWDC22 session 10028](https://developer.apple.com/wwdc22/10028)
- One forum post reports that filtering on `frequencySkew` near 0 did not reduce delayed matches. This is anecdotal - [search summary of Apple Developer Forums ShazamKit tag](https://developer.apple.com/forums/tags/shazamkit?page=4)
- Only one result per query. In a 2022 accepted answer, Apple engineers confirmed: "ShazamKit never returns a match for multiple signatures", and when reference signatures share common sections "it is undefined as to which will be returned". They recommend `frequencySkewRanges`. A Dec 2024 reply in the same thread still describes the limitation, with remove-and-rematch workarounds - [Apple Developer Forums thread 710225](https://developer.apple.com/forums/thread/710225)
- A developer built a custom catalog of about 50,000 tracks for duplicate detection (Aug 2022), so catalogs of tens of thousands of tracks are workable - [Apple Developer Forums thread 710225](https://developer.apple.com/forums/thread/710225)
- I found no Apple statement on noise robustness or loud club environments for custom catalogs.

**Long recorded files and streams**
- `SHSignatureGenerator` can turn an `AVAsset` into a signature - [WWDC22 session 10028](https://developer.apple.com/wwdc22/10028). Query signatures are bounded by the catalog's `maximumQuerySignatureDuration` - [Apple docs: SHCatalog](https://developer.apple.com/documentation/shazamkit/shcatalog.md)
- Android: "ShazamKit supports continuous audio recognition by flowing audio into StreamingSession". The docs say "the same match may be reported multiple times in succession". The only documented duration limits are `minimumQuerySignatureDurationInMs` and `maximumQuerySignatureDurationInMs` (Apple DTS reply, late 2026) - [Apple Developer Forums thread 860174](https://developer.apple.com/forums/thread/860174)
- An npm package `@movementinfra/expo-shazam-audio` (v1.0.8, 2026-01-23) is described as an "Expo module for Shazam music detection on audio/video files". Whether it supports custom catalogs was not verified - [npm registry search "shazamkit"](https://registry.npmjs.org/-/v1/search?text=shazamkit&size=25)

**Android availability**
- "A ShazamKit SDK is also available for Android" - [Apple: ShazamKit](https://developer.apple.com/shazamkit/)
- The Android API reference is labeled version 2.1.1. `ShazamKit.createCustomCatalog()` "Creates a CustomCatalog that can be used to match signatures" - [ShazamKit Android: createCustomCatalog](https://developer.apple.com/shazamkit/android/shazamkit/com.shazam.shazamkit/-shazam-kit/create-custom-catalog.html). `CustomCatalog.addFromCatalog(InputStream)`: "Load a pre made Custom catalog from disk" - [ShazamKit Android: CustomCatalog](https://developer.apple.com/shazamkit/android/shazamkit/com.shazam.shazamkit/-custom-catalog/index.html)
- ShazamKit Android 2.1.0 "Adds support for 16 KB page sizes", and the current version is 2.1.1 (Apple DTS, late 2026) - [Apple Developer Forums thread 860174](https://developer.apple.com/forums/thread/860174)
- One search snippet claims that on Android 2.0.0 you can only load a custom catalog, not build one or add signatures. I could not trace it to a primary source, and the Android reference page I fetched documents only `addFromCatalog` - [ShazamKit Android: CustomCatalog](https://developer.apple.com/shazamkit/android/shazamkit/com.shazam.shazamkit/-custom-catalog/index.html)
- A developer token (JWT signed with a Media Services key) is needed for the Shazam catalog: "To communicate with the Shazam service, visit Certificates, Identifiers & Profiles to create a media identifier and private key" - [Apple: ShazamKit](https://developer.apple.com/shazamkit/). A 2021 talk (pre-2024, possibly outdated) said the token is only for the Shazam catalog, not custom catalogs - [HWSW 2021 presentation (PDF)](https://www.hwsw.hu/kepek/rendezvenyek/hwswfree_20211208/horvathmartina.pdf)

**Cost, limits and licensing**
- No usage limits are documented, and `MatchError` has no rate-limit case. When asked about fees beyond Developer Program membership, Apple DTS declined, calling it a policy and legal question (late 2026) - [Apple Developer Forums thread 860174](https://developer.apple.com/forums/thread/860174)
- The ShazamKit product page mentions no pricing - [Apple: ShazamKit](https://developer.apple.com/shazamkit/)
- A 2025 forum thread asks "Where is the License Agreement for Android version of ShazamKit?". The Android license location is unclear - [Apple Developer Forums thread 779071](https://developer.apple.com/forums/thread/779071)

**Current API status (2025-2026)**
- The API reference pages are live with copyright 2026, and availability now includes visionOS 1.0+. I saw no deprecation notices - [Apple docs: SHCustomCatalog](https://developer.apple.com/documentation/shazamkit/shcustomcatalog.md), [Apple docs: SHMatchedMediaItem](https://developer.apple.com/documentation/shazamkit/shmatchedmediaitem.md)
- I found no WWDC25 or iOS 26 ShazamKit developer changes. The only 2025 Shazam news found was a consumer Shazam app redesign (Liquid Glass) for iOS 26 - [MacRumors, 2025-11-05](https://www.macrumors.com/2025/11/05/shazam-app-liquid-glass/). The latest dedicated session found is WWDC23 10051 - [WWDC23 session 10051](https://developer.apple.com/wwdc23/10051)

**React Native / Expo modules (checked 2026-12-10 via GitHub API and the npm registry)**
- `expo-shazamkit` (alanjhughes): npm v1.0.0, last published and pushed 2024-01-11, 67 stars, 3 open issues, iOS only (iOS 15+ via expo-build-properties). Its README has no custom catalog or signature API - [GitHub alanjhughes/expo-shazamkit](https://github.com/alanjhughes/expo-shazamkit), [npm expo-shazamkit](https://www.npmjs.com/package/expo-shazamkit)
- `react-native-apple-shazamkit` (repo rizwan92/expo-shazamkit): npm v1.0.18, last published 2025-09-03, 0 stars, iOS and Android (Android needs the ShazamKit AAR copied manually). Its README mentions no custom catalogs - [GitHub rizwan92/expo-shazamkit](https://github.com/rizwan92/expo-shazamkit), [npm react-native-apple-shazamkit](https://www.npmjs.com/package/react-native-apple-shazamkit)
- `@edualm/react-native-shazam-kit` v0.1.5, last published 2022-04-10 (pre-2024, stale). `ibrahimtuna/expo-shazamkit` was last pushed 2023-12-04 with 0 stars - [npm registry search](https://registry.npmjs.org/-/v1/search?text=shazamkit&size=25), [GitHub ibrahimtuna/expo-shazamkit](https://github.com/ibrahimtuna/expo-shazamkit)
- A search summary also found no RN package exposing custom catalogs - [unpkg expo-shazamkit README](https://unpkg.com/expo-shazamkit@1.0.0/README.md), [unpkg react-native-apple-shazamkit README](https://app.unpkg.com/react-native-apple-shazamkit@1.0.16/files/README.md)

### Inferences
- **Privacy architecture:** a label-side tool (a macOS app or the `shazam` CLI on a Mac) generates `.shazamsignature` files locally and uploads only signatures. Dubplate's backend (which needs macOS for the CLI, or uses `SHCustomCatalog` in a small Mac/iOS tool) assembles `.shazamcatalog` files and serves them over HTTPS. The app downloads them and loads them with `init(dataRepresentation:)` or `add(from:)`. Unreleased audio then never reaches Dubplate, Apple or any vendor. That claim rests on Apple's statement that signatures cannot be inverted, which I did not verify independently.
- A catalog of a few hundred to a few thousand tracks should be viable on-device (50k tracks has been reported to work), but the download size and memory use are unquantified. Split per label or release and combine at runtime.
- **Pitch and tempo:** CDJ or vinyl pitch with key-lock off changes pitch and tempo together. This is the "frequency skew" case, and ShazamKit reports it, but the ±8% tolerance is unproven. A possible workaround is to add extra reference signatures generated from resampled copies at, for example, ±3%, ±6% and ±8%, plus key-locked time-stretched copies. Because only one signature is returned and all variants map to the same track ID, the duplicates cause no ambiguity. This needs testing.
- **Two tracks at once:** ShazamKit returns at most one match per query, so a blend reports one track. Continuous streaming via `matchStreamingBuffer` / `StreamingSession` should pick up the second track as the mix progresses.
- **Long recordings (SoundCloud/YouTube sets):** feed the decoded audio through `SHSession.matchStreamingBuffer` or slice it into windows no longer than `maximumQuerySignatureDuration`, and record `matchOffset` per window to build a timestamped tracklist. This works on-device or on a Mac server. Downloading audio from SoundCloud or YouTube raises separate ToS issues (out of scope).
- **Expo fit:** none of the community modules covers custom catalogs, and the most popular one has been unmaintained since January 2024. Dubplate should write its own Expo Module (Swift, plus Kotlin later). The required surface is small: load a catalog from a URL or Data, start and stop mic matching, match a file, and emit `{audio_id, matchOffset, frequencySkew, confidence}`.
- **Cost:** effectively free beyond Apple Developer Program membership, because custom-catalog matching runs on-device and does not call Shazam servers. Apple publishes no fee schedule, so this is an inference.

### Gaps
- No numeric values for `minimumQuerySignatureDuration` or `maximumQuerySignatureDuration`, for signature or catalog file sizes per minute of audio, or for a maximum catalog size.
- No Apple statement on maximum tolerated `frequencySkew` for a match, on time-stretch (key-lock) robustness, or on noise robustness for custom catalogs. There is no independent benchmark of ShazamKit custom catalogs in club conditions.
- The ShazamKit license terms for custom catalogs (DPLA section, Android license) were not retrieved. Whether App Review has any custom-catalog-specific rules is unknown; none was found.
- Whether Android 2.1.1 can build catalogs on-device or only load them is unresolved, and the claim that Android 2.0.0 can only load them is unverified.
- Whether custom-catalog matching needs a developer token or network access on Android is unconfirmed beyond a 2021 talk.
- Whether `@movementinfra/expo-shazam-audio` supports custom catalogs was not checked.
- No measured on-device match latency was found.

## Key question 3: Other self-serve APIs/SDKs with private catalogs (Audible Magic, SoundHound/Houndify, Gracenote, Pex, newer services, open source)

### Takeaway
Besides AudD and ShazamKit (and ACRCloud, covered elsewhere), the only other commercial private-catalog offering found is Pex Search "Custom Database". It is sales-gated (credentials are "provided to you") and has no public pricing. Audible Magic and Gracenote are enterprise and sales-gated. No private-catalog option was found for SoundHound/Houndify or Sonovault. For DJ-pitch robustness, the most relevant self-hostable option is open-source Panako, which is explicitly built for pitch-shift and time-stretch. It is AGPL-3.0 licensed.

### Cited Findings
**Pex Search: Custom Database (supports a private catalog; sales-gated)**
- "This is a private registry only accessible to you… You maintain the Custom Database with your own provided assets which you can then search against for any matches" - [Pex docs: Search overview](https://docs.pex.com/search/overview/)
- The SDK generates the fingerprint (`fingerprint_file` / `fingerprint_buffer`). You ingest with `client.ingest("provided_id", ft)` and search with `PrivateSearchRequest`. After ingest it takes "generally a few minutes" before an asset is searchable. Fingerprint types are audio, melody and video. Bindings exist for Python, Go, PHP and Node.js. Mobile is not mentioned. Credentials "have been provided to you", so signup is not self-serve - [Pex docs: Custom Database basic usage](https://docs.pex.com/search/sdk-integration/search-custom-database/basic-usage)
- The API also has Archive Asset, Get Catalog Entry and List Catalog Entries endpoints - [Pex docs: Search index](https://docs.pex.com/search)
- Pricing is not published: "Pex has not provided pricing information" - [G2: Pex pricing](https://www.g2.com/products/pex-pex/pricing)

**Audible Magic (enterprise; not self-serve)**
- Content registration is for rights holders who must prove ownership. Onboarding goes through a contact form, and pricing is custom or on request - [Audible Magic support: Content Registration](https://support.audiblemagic.com/content-registration-and-delivery), [Audible Magic support: benefits of registering](https://support.audiblemagic.com/benefits-of-registering-your-content-with-audible-magic-1)

**Checked: no private catalog found or not self-serve**
- **SoundHound / Houndify:** music recognition is available by application or approval and licenses search against SoundHound's own large database (2018 launch, pre-2024, possibly outdated). No private upload was found - [VentureBeat](https://venturebeat.com/ai/soundhound-brings-music-recognition-to-houndify-platform), [BusinessWire 2018](https://businesswire.com/news/home/20181031005274/en/SoundHound-Adds-SoundHound-Music-Recognition-Technology-Houndify)
- **Gracenote (Nielsen):** "Access typically runs through enterprise agreements and contract negotiation" (AudD article, vendor-biased) - [AudD: Best music recognition APIs 2026](https://audd.io/resources/articles/best-music-recognition-apis). MusicID is still listed as a product - [Nielsen: Gracenote music recognition](https://www.nielsen.com/solutions/content-metadata/music-recognition/). The open developer program dates from 2013 (pre-2024, possibly outdated), and I found no current self-serve private catalog - [Sony/Gracenote 2013 press release](https://sony.mediaroom.com/2013-02-15-Gracenote-Launches-Open-Developer-Program)
- **Sonovault:** a self-serve fingerprinting API that matches against its own index. No private-track upload was found - [Sonovault](https://sonovault.now/build-music-recognition)

**Open source, self-hosted: a private catalog by construction**
- **Panako** (JorenSix): the main algorithm identifies queries reliably "even if they has been sped up, time stretched or pitch shifted". The README says: "During a DJ-set speed changes are almost always present". The built-in test applies "a random speed-up between 93% and 107%". It also reports a "Frequency factor(%)". Licensed AGPL-3.0, last pushed 2026-09-17, 280 stars - [GitHub JorenSix/Panako](https://github.com/JorenSix/Panako)
- **Olaf** (JorenSix): a portable C library implementing the Wang/Shazam-style algorithm. It runs on embedded devices, on desktop and in browsers via WASM (about a 75 KB module). Licensed AGPL-3.0, last pushed 2026-10-16, 429 stars - [GitHub JorenSix/Olaf](https://github.com/JorenSix/Olaf)
- **Dejavu**: Python, MIT licensed, last pushed 2024-04-22. It "excels at recognition of exact signals with reasonable amounts of noise", with no pitch or tempo invariance claimed - [GitHub worldveil/dejavu](https://github.com/worldveil/dejavu)

### Inferences
- Pex looks like a server-side leak-detection and DJ-set-scanning tool, not a phone-mic SDK. Because fingerprints are generated by the SDK, raw audio probably never goes to Pex, but this is not stated. A sales call is unavoidable.
- Panako's speed and pitch invariance is the closest public match to Dubplate's ±8% requirement. AGPL-3.0 means source must be disclosed if Dubplate modifies it and offers it as a network service, unless a commercial license is negotiated with the author. Running it in-house as a backend matcher is plausible for a few thousand tracks.
- Olaf's small C core could be embedded in an iOS app for on-device matching, but it implements the classic algorithm and so lacks Panako's pitch and tempo invariance. AGPL applies here too.

### Gaps
- No 2024-2026 fingerprinting-as-a-service startup with a self-serve private catalog was found beyond those listed. Hugging Face-hosted neural fingerprinting models were not researched in this pass.
- Pex robustness (pitch, tempo, noise), pricing, platform support and data terms are unknown.
- Whether SoundHound's separate "Music Fingerprint Identification API" accepts private catalogs is unknown - [apis.io SoundHound listing](https://apis.io/providers/soundhound/)
- I found no independent benchmark of Panako or Olaf in club or mic conditions with two-track blends.

## Key question 4: Side-by-side for Dubplate's criteria (private catalog, noise, pitch/tempo, mobile/Expo fit, long recordings, small-scale price, data rights, latency)

### Takeaway
For phone-mic scans of unreleased tracks, ShazamKit custom catalogs win on privacy (on-device, non-invertible signatures, no audio to any vendor) and cost (no published fees). Their costs are a custom Expo native module and unproven ±8% pitch/tempo tolerance. AudD wins on effort, since the RN app only needs plain REST calls through a backend, and on long-set scanning (enterprise timestamps, about $1.50 per hour). Its costs are sales-gated custom-catalog access, unpublished catalog fees, AudD holding audio for 72 hours plus fingerprints indefinitely, and no published pitch robustness. Neither vendor documents robustness to DJ pitch-fader changes, so a pilot test is mandatory.

### Cited Findings
| Criterion | AudD custom catalog | ShazamKit custom catalog | Pex Custom Database | Panako (self-host) |
|---|---|---|---|---|
| Private catalog | Yes, on request only ([docs](https://docs.audd.io/upload_audio_endpoint)) | Yes, you build the files yourself ([SHCustomCatalog](https://developer.apple.com/documentation/shazamkit/shcustomcatalog.md)) | Yes, sales-gated ([Pex](https://docs.pex.com/search/overview/)) | Yes, your own DB ([GitHub](https://github.com/JorenSix/Panako)) |
| Where matching runs | AudD servers ([docs](https://docs.audd.io/)) | On-device ([WWDC22](https://developer.apple.com/wwdc22/10028)) | Pex servers, SDK-made fingerprint ([Pex](https://docs.pex.com/search/sdk-integration/search-custom-database/basic-usage)) | Your server |
| Noise | Vendor claim only: "survive background interference" ([AudD](https://audd.io/resources/articles/how-audd-identifies-songs)) | Not documented | Not documented | Not benchmarked for clubs |
| Pitch/tempo | "minor tempo changes" ([AudD](https://audd.io/resources/articles/how-audd-identifies-songs)) | Reports `frequencySkew`; <5% guidance ([WWDC22](https://developer.apple.com/wwdc22/10028)) | Unknown | Pitch/time-stretch/speed robust, tested 93-107% ([GitHub](https://github.com/JorenSix/Panako)) |
| Multiple tracks at once | `songs[]` per 12 s chunk ([enterprise](https://docs.audd.io/enterprise.md)) | One match only ([forum 710225](https://developer.apple.com/forums/thread/710225)) | Unknown | Unknown |
| Long files/streams | Enterprise: 12 s chunks, `offset`/`timecode`; streams $25/mo own catalog ([enterprise](https://docs.audd.io/enterprise.md), [pricing](https://audd.io/pricing)) | Streaming buffer / StreamingSession ([forum 860174](https://developer.apple.com/forums/thread/860174)) | File-based SDK | File/stream CLI |
| Mobile/Expo | No RN SDK; REST from backend; Swift/Kotlin SDKs ([Swift SDK](https://docs.audd.io/sdks/swift.md)) | iOS 15+ and Android 2.1.1; no RN module with custom catalogs ([npm](https://registry.npmjs.org/-/v1/search?text=shazamkit&size=25)) | No mobile SDK mentioned | None (Java) |
| Small-scale price (dated) | $5/mo for 1k requests, then $5 per 1k; catalog fees unpublished (2026-10-07, [pricing](https://audd.io/pricing)) | No published fees ([forum 860174](https://developer.apple.com/forums/thread/860174)) | Unpublished ([G2](https://www.g2.com/products/pex-pex/pricing)) | Free (AGPL) |
| Data rights | Audio kept up to 72 h; fingerprints unrestricted ([docs](https://docs.audd.io/upload_audio_endpoint)) | "Audio is not shared with Apple"; signatures not invertible ([Apple](https://developer.apple.com/shazamkit/)) | Unknown | Self-controlled |
| Latency | 0.1-1.5 s standard; seconds to minutes enterprise ([docs](https://docs.audd.io/)) | Not published | "a few minutes" before an ingested asset is searchable ([Pex](https://docs.pex.com/search/sdk-integration/search-custom-database/basic-usage)) | Not measured |

### Inferences
- A hybrid is plausible. Use ShazamKit custom catalogs in-app for live club scans: private, free and offline-capable, which helps in venues with poor signal in Yerevan and Tbilisi. Use AudD enterprise (or a self-hosted Panako) on the backend for recorded DJ sets, where timestamps and server compute matter. The AudD route requires sending label audio to AudD, and labels would need to consent.
- Pilot test plan, needed for any choice: 50 reference tracks; queries recorded on a phone in loud club playback; DJ-pitched versions at ±2/4/6/8% with key-lock on and off; two-track blends; heavy low-cut and high-cut EQ. Measure hit rate and false positives per option.

### Gaps
- No independent, like-for-like benchmark of AudD vs ShazamKit vs Panako under club conditions exists in the sources found.
- Regional factors were not researched: AudD data location, and any Apple or AudD service restrictions in Armenia or Georgia.
