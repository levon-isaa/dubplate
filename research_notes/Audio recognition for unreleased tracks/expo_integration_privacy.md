# Expo / React Native integration path for audio recognition, and end-to-end protection of unreleased audio (state as of Dec 2026)

Scope: Dubplate (Expo SDK 58 / RN 0.88 / TypeScript, currently in Expo Go), iOS first. Sources were checked on 2026-12-10. Items dated before 2024 are marked **[pre-2024, possibly outdated]**.

Version snapshot (npm registry, read 2026-12-10):
- `expo-audio` latest **58.0.12**, published 2026-11-11 - [npm registry](https://registry.npmjs.org/expo-audio)
- `expo-notifications` latest **58.1.11**, published 2026-12-02 - [npm registry](https://registry.npmjs.org/expo-notifications)
- `expo-file-system` latest **58.0.17**, published 2026-12-08 - [npm registry](https://registry.npmjs.org/expo-file-system)
- `react-native-audio-api` (Software Mansion) latest **1.0.2**, published 2026-11-30 - [npm registry](https://registry.npmjs.org/react-native-audio-api)
- `react-native-apple-shazamkit` latest **1.0.18**, published 2025-09-03 (repo rizwan92/expo-shazamkit) - [npm registry](https://registry.npmjs.org/react-native-apple-shazamkit)
- `expo-shazamkit` (alanjhughes) latest **1.0.0**, published 2024-01-11, no release since - [npm registry](https://registry.npmjs.org/expo-shazamkit)
- `@siteed/expo-audio-studio` 3.2.2 and `@siteed/expo-audio-stream` 2.2.1 are both **deprecated** (2026-06-20) in favour of `@siteed/audio-studio` - [npm registry](https://registry.npmjs.org/@siteed%2Fexpo-audio-studio)
- `react-native-live-audio-stream` latest 1.1.1, published 2021-08-27 **[pre-2024, abandoned]** - [npm registry](https://registry.npmjs.org/react-native-live-audio-stream)

---

## 1. Mic capture in the Expo SDK 55-58 era (module choice, 10-15 s clip format, iOS session processing, permissions, Expo Go vs dev build)

### Takeaway
Use **`expo-audio`** (it ships in Expo Go). `expo-av` is gone since SDK 55. In SDK 58, `expo-audio` can capture raw mono PCM at a chosen rate (`useAudioStream`) and write it straight to a **WAV** file (`startFileRecordingAsync`). Its classic recorder can also write LINEARPCM on iOS. But `expo-audio` has **no way to set the iOS `AVAudioSession` mode** (such as `.measurement`, which turns off automatic gain control and other processing). To get that you need `react-native-audio-api` (which has `mode: 'measurement'`) or a small custom Expo module. Either one means leaving Expo Go for a development build.

### Cited Findings
**Module status and timeline**
- SDK 55 removed `expo-av`. Earlier SDKs gradually moved its features into `expo-audio` and `expo-video`. - [Expo blog: Upgrading to SDK 55](https://expo.dev/blog/upgrading-to-sdk-55)
- The SDK 54 docs said `expo-av` was not getting patches and would be removed in SDK 55. Migration notes: `expo-audio` does not reset the playback position when audio ends, and you must call `release()` on players or risk memory leaks. - [Expo SDK 54 av docs](https://docs.expo.dev/versions/v54.0.0/sdk/av.md); [expo-av repo](https://github.com/expo/expo-av)
- From SDK 55 on, projects cannot use React Native's Legacy (old) Architecture. - [Expo changelog SDK 55](https://expo.dev/changelog/sdk-55)
- SDK 58 shipped on **October 15, 2026**. It is built for iOS 27 and includes React Native 0.88. - [Expo changelog SDK 58](https://expo.dev/changelog/sdk-58)
- The SDK 58 changelog lists this `expo-audio` change: "WAV/PCM file recording with `AudioStream.startFileRecordingAsync`" (PR #46771). - [Expo changelog SDK 58](https://expo.dev/changelog/sdk-58)
- React Native 0.88 announces "no user-facing breaking changes". - [React Native blog, 0.88](https://reactnative.dev/blog/2026/10/19/react-native-0.88)

**expo-audio v58 API (from the v58 reference)**
- The doc page targets SDK 58 and lists `expo-audio` as "Included in Expo Go" on Android, iOS, tvOS and Web. - [expo-audio v58 docs](https://docs.expo.dev/versions/v58.0.0/sdk/audio/)
- **Real-time PCM stream:** `useAudioStream(options)` returns `{ stream, isStreaming }` for "real-time PCM microphone capture". You call `stream.start()` and `stream.stop()`, and it needs microphone permission. - [expo-audio v58 docs](https://docs.expo.dev/versions/v58.0.0/sdk/audio/)
- **`AudioStreamOptions`:**
  - `sampleRate` defaults to 48000. "The actual rate may differ if the hardware cannot deliver it."
  - `channels` defaults to 1 (mono).
  - `encoding` is `'float32'` (default) or `'int16'`, where int16 is "2 bytes per sample, little-endian signed".
  - `onBuffer` is a callback that receives each buffer (`ArrayBuffer` plus the actual `sampleRate`).
  - [expo-audio v58 docs](https://docs.expo.dev/versions/v58.0.0/sdk/audio/)
- **WAV file while streaming:** `stream.startFileRecordingAsync({ format: 'wav' | 'pcm', directory, uri })` works on Android and iOS. The default format is `'wav'`, meaning "PCM wrapped in a WAV container (header kept valid during recording)". The stream must already be started.
  - `stopFileRecordingAsync()` returns `{ uri, sampleRate, channels, encoding, duration, size }`. For WAV, `size` includes the 44-byte header.
  - Only one file recording can be active at a time.
  - [expo-audio v58 docs](https://docs.expo.dev/versions/v58.0.0/sdk/audio/)
- **Classic recorder:** `useAudioRecorder(options)` with `RecordingOptions`. Top-level fields are `extension`, `sampleRate`, `numberOfChannels`, `bitRate`, `directory`, `fileName` and `isMeteringEnabled`, plus `ios`, `android` and `web` sub-objects.
  - iOS options: `outputFormat` (an `IOSOutputFormat` such as `LINEARPCM = "lpcm"` or `MPEG4AAC`), `audioQuality`, `linearPCMBitDepth`, `linearPCMIsFloat`, `linearPCMIsBigEndian`.
  - `record({ forDuration: seconds })` caps the length. `recordForDuration()` is deprecated.
  - [expo-audio v58 docs](https://docs.expo.dev/versions/v58.0.0/sdk/audio/)
- The built-in `RecordingPresets.HIGH_QUALITY` records `.m4a` AAC at 44100 Hz, 2 channels, 128 kbps. `LOW_QUALITY` is 64 kbps, and on Android it uses 3gp with AMR-NB. Neither preset is suitable as-is for fingerprinting, so set mono/PCM yourself. - [expo-audio v58 docs](https://docs.expo.dev/versions/v58.0.0/sdk/audio/)
- Android `RecordingOptionsAndroid` output formats are `3gp`, `mpeg4`, `amrnb`, `amrwb`, `aac_adts`, `mpeg2ts`, `webm` and `default`. **There is no WAV/PCM**, so on Android only the `AudioStream` path gives WAV. The Android `audioSource` (`RecordingSource`) includes `mic`, `camcorder` and `default`. The fetched summary also lists `voice_communication` and `unprocessed`. - [expo-audio v58 docs](https://docs.expo.dev/versions/v58.0.0/sdk/audio/)
- **`setAudioModeAsync` options:** `allowsRecording` (iOS, default false), `allowsBackgroundRecording`, `playsInSilentMode`, `interruptionMode` (`'doNotMix' | 'doNotMixPersistent' | 'duckOthers' | 'mixWithOthers'`, default `'mixWithOthers'`), `shouldPlayInBackground`, `shouldRouteThroughEarpiece`, `keepAudioSessionActive`. **No AVAudioSession *mode* option appears** in the v58 reference. - [expo-audio v58 docs](https://docs.expo.dev/versions/v58.0.0/sdk/audio/)
- **Permissions:** `requestRecordingPermissionsAsync()` and `getRecordingPermissionsAsync()` return `granted`, `status` and `canAskAgain`.
  - The config plugin option `microphonePermission` (iOS only) sets `NSMicrophoneUsageDescription`. Its default is `"Allow $(PRODUCT_NAME) to access your microphone"`. Setting it to `false` disables recording.
  - Other plugin options: `recordAudioAndroid` (default true) and `enableBackgroundRecording` (default false; adds the iOS `audio` background mode).
  - In `app.json` this looks like: `"plugins": [["expo-audio", { "microphonePermission": "Dubplate listens for ~10 s to identify the track playing." }]]`.
  - [expo-audio v58 docs](https://docs.expo.dev/versions/v58.0.0/sdk/audio/)

**iOS signal processing (measurement mode)**
- Apple's definition of `AVAudioSession.Mode.measurement` (available since iOS 5):
  - It is for apps "that need to minimize the amount of system-supplied signal processing to input and output signals".
  - "If recording on devices with more than one built-in microphone, the session uses the primary microphone."
  - It works with the `record`, `playAndRecord` and `playback` categories.
  - Important: it "disables some dynamics processing… resulting in a lower-output playback level".
  - [Apple AVAudioSession.Mode.measurement](https://developer.apple.com/documentation/avfaudio/avaudiosession/mode-swift.struct/measurement)
- Older developer reports say measurement mode removes automatic gain control (AGC). Accounts differ on whether input gain can still be set. **[pre-2024 mailing-list posts, possibly outdated]** A 2025 forum post (anecdotal) found measurement-mode recordings clean where default mode showed DSP artifacts. - [coreaudio-api list 2013](https://lists.apple.com/archives/coreaudio-api/2013/Feb/msg00062.html); [Apple forums thread 814290](https://developer.apple.com/forums/thread/814290)
- **`react-native-audio-api`** offers `AudioManager.setSystemOptions({ ios: { category, mode, options } })`.
  - `mode` accepts `'measurement'`. Other values: `'default'`, `'voiceChat'`, `'videoRecording'`, `'spokenAudio'`, and more.
  - `category` accepts `'record'` and `'playAndRecord'`, among others.
  - It also has `AudioRecorder`, `requestRecordingPermissions()` (which throws if `NSMicrophoneUsageDescription` is missing) and `setAudioSessionActivity()`.
  - [react-native-audio-api AudioManager docs](https://docs.swmansion.com/react-native-audio-api/docs/system/audio-manager)

**Expo Go vs development build**
- A development build is "your own version of Expo Go where you are free to use any native libraries and change any native configuration". You must rebuild after adding a library with native code or changing app config. - [Expo: Development builds introduction](https://docs.expo.dev/develop/development-builds/introduction/)
- SDK 58 changelog:
  - New SDK 58 projects should use a development build until the store Expo Go is updated.
  - "The new Expo Go will support only SDK 58".
  - Expo Go is "not recommended as a development environment for production apps".
  - [Expo changelog SDK 58](https://expo.dev/changelog/sdk-58)

### Inferences
- **A capture recipe that works in Expo Go today (iOS and Android):**
  1. Call `requestRecordingPermissionsAsync()`.
  2. Call `setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true })`.
  3. Create the stream with `useAudioStream({ sampleRate: 16000 /* or 44100 */, channels: 1, encoding: 'int16' })`.
  4. Call `stream.start()`, then `stream.startFileRecordingAsync({ format: 'wav' })`.
  5. After 10-12 s, call `stopFileRecordingAsync()` and read back the real `sampleRate`. Hardware may give 48 kHz no matter what you asked for, so resample on the server if needed.

  This recipe is assembled from the API reference and has not been run on a device. Test it.
- **Alternative on iOS:** `useAudioRecorder({ extension: '.wav', sampleRate: 16000, numberOfChannels: 1, ios: { outputFormat: IOSOutputFormat.LINEARPCM, linearPCMBitDepth: 16, linearPCMIsFloat: false, linearPCMIsBigEndian: false }, android: {...} })` with `record({ forDuration: 12 })`. On Android this path cannot make WAV, so `AudioStream` is the cross-platform choice.
- **For loud clubs, AGC and noise suppression matter.**
  - Automatic gain control and noise suppression can squash bass-heavy techno and remove spectral peaks that fingerprinters rely on.
  - With `expo-audio` alone you cannot choose `.measurement` (the docs expose no mode option), so you are likely on the default mode with system DSP.
  - Two ways to get measurement mode: (a) add `react-native-audio-api` and set `mode: 'measurement'`; (b) write a roughly 20-line Swift Expo module that calls `AVAudioSession.sharedInstance().setCategory(.record, mode: .measurement)` before `expo-audio` starts.
  - Both need a dev build. Neither has been tested together with `expo-audio`'s own session handling, and the two libraries may fight over the session.
  - A/B test default mode against measurement mode on real club recordings before committing.
- For ShazamKit, Apple's own sample builds signatures from `AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 1)` (see section 3). If on-device ShazamKit is the plan, capture at 44.1/48 kHz mono and let the native module handle it.
- **The Android "unprocessed" source** (if present in your SDK version) plays the same role as iOS measurement mode. Not all devices support it.

### Gaps
- I found no Expo or Apple statement on which `AVAudioSession` mode `expo-audio` sets internally on iOS when recording (default vs other). Check the `expo-audio` Swift source.
- No benchmark compares fingerprint match rates in loud clubs with and without iOS measurement mode. This needs an in-house test.
- Not verified: whether `react-native-audio-api` and `expo-audio` can live in one app without session conflicts, and whether `react-native-audio-api` is bundled in Expo Go. It is not an Expo SDK package, so it is presumed not to be.
- I could not confirm the date the SDK 58 Expo Go build reached the App Store. The changelog only said "within a few weeks" of 2026-10-15.

---

## 2. Calling a recognition API: phone→provider directly vs through our own backend; clip size and latency

### Takeaway
Route scans **through our own backend**. ACRCloud requests must be signed with HMAC-SHA1 using the `access_secret`, and AudD needs an `api_token`. Either credential would sit in the app binary if called from the phone. A backend proxy is also where rate limiting, abuse control, scan logging (time and location for label dashboards) and later provider swaps happen. Clips are small: about 160 KB to 0.9 MB for 10 s of mono 16-bit PCM, depending on sample rate. ACRCloud can also take a compact client-side "fingerprint" instead of audio.

### Cited Findings
**ACRCloud identify API**
- Requests are `multipart/form-data` with these fields: `sample` (audio file or fingerprint file), `sample_bytes` ("The file size should be below 5M Bytes"), `access_key`, `data_type` ("audio or fingerprint"), `signature_version` = 1, `timestamp` and `signature`. - [ACRCloud Identification API reference](https://docs.acrcloud.com/reference/identification-api/identification-api.md)
- The signature is `base64(HMAC-SHA1(access_secret, http_method+"\n"+http_uri+"\n"+access_key+"\n"+data_type+"\n"+signature_version+"\n"+timestamp))`. - [ACRCloud Identification API reference](https://docs.acrcloud.com/reference/identification-api/identification-api.md)
- ACRCloud says: "We suggest you use data type 'fingerprint', which will reduce the internet bandwidth and accelerate recognition speeds… files that are less than 15 seconds are generally better." Its sample code comment adds: "File size: < 1M… within 15 seconds data size is better". - [ACRCloud Identification API reference](https://docs.acrcloud.com/reference/identification-api/identification-api.md)
- ACRCloud's file fingerprinting tool, `acr_extr`, decodes input to "RIFF (little-endian) data, WAVE audio, Microsoft PCM, 16 bit, mono 8000 Hz" when the `-au` flag is used. That suggests ACRCloud's pipeline works on 8 kHz mono. - [ACRCloud Audio File Fingerprinting Tool](https://docs.acrcloud.com/tools/fingerprinting-tool.md)
- ACRCloud has native mobile SDKs (iOS, Android, Unity) and backend SDKs (Python, PHP, Go, Java, C/C++, C#). - [ACRCloud docs index](https://docs.acrcloud.com/llms.txt)

**AudD API**
- An `api_token` is "required for all API requests". The standard endpoint (`https://api.audd.io/`) "accepts files up to 10 MB". The docs list response time for a short clip as "~0.1-1.5 seconds". - [AudD API docs](https://docs.audd.io/)
- There are three ways to send audio: a `url` (which AudD recommends), a multipart `file` (recommended for locally recorded clips), or base64 `audio` (which AudD discourages and supports only minimally). - [AudD API docs](https://docs.audd.io/)

**Upload sizes**
- `expo-audio` WAV output adds a 44-byte header to the PCM data. int16 is 2 bytes per sample. - [expo-audio v58 docs](https://docs.expo.dev/versions/v58.0.0/sdk/audio/)

### Inferences
- **10 s of mono int16 PCM (arithmetic):**

  | Sample rate | Size |
  |---|---|
  | 8 kHz | ≈ 160 KB |
  | 16 kHz | ≈ 320 KB |
  | 44.1 kHz | ≈ 882 KB |
  | 48 kHz | ≈ 960 KB |

  15 s at 44.1 kHz is ≈ 1.3 MB, which is over ACRCloud's "<1M" advice but under its 5 MB hard limit and AudD's 10 MB limit. **Recommendation:** downsample on the phone, or on the backend before forwarding, to 8-16 kHz mono. A 10-12 s clip is then 160-380 KB.
- **Latency (rough estimate, not measured):** a 320 KB upload takes about 0.5 s at about 5 Mbit/s uplink (typical 4G is often 2-10 Mbit/s up; this is an assumption). Add AudD's claimed 0.1-1.5 s processing and one extra backend hop of ~50-150 ms. Expect about 1-3 s after the recording ends. The 10-12 s listening window dominates.
- **Why proxy through the backend:**
  - ACRCloud's `access_secret` signs every request, and AudD's `api_token` is a bearer secret. Shipping either in the app means anyone can pull it out and spend your quota.
  - Even with direct calls, you would need a backend to mint short-lived signatures, so the backend hop is not avoidable.
  - The proxy can:
    - authenticate the user (Supabase JWT)
    - rate-limit per user and device (for example 1 scan per 10 s and N per night)
    - store a scan row (`user_id`, `track_id`/no-match, `timestamp`, coarse geolocation, venue/event ID) for the label dashboard
    - discard the clip immediately after the provider responds
    - let you change providers later without an app update.
- **Privacy option with ACRCloud:** fingerprint on the device (ACRCloud mobile SDK, a native module) and send `data_type=fingerprint` instead of audio. Then no fan audio ever leaves the phone. This needs a native module and a dev build. Not urgent, because fan clips are club noise, not unreleased masters.
- **Scan location:** logging location needs `expo-location` and `NSLocationWhenInUseUsageDescription`. Coarse location or an event check-in is likely enough and more privacy-friendly. Not researched here.

### Gaps
- No published, measured end-to-end latency figures for ACRCloud or AudD from mobile networks in Armenia or Georgia. AudD's "0.1-1.5 s" is a vendor claim.
- I did not verify ACRCloud's or AudD's own guidance on the best clip length specifically for noisy club conditions.
- ACRCloud regional endpoint choice (EU vs Asia) and the resulting latency from the Caucasus were not researched.

---

## 3. On-device options: ShazamKit custom catalogs via an Expo native module; Olaf (C/WASM) or a neural model on device; catalog distribution and reverse-engineering risk

### Takeaway
ShazamKit custom catalogs are the most mature on-device option on iOS. Matching works offline, and Apple documents signatures as a **one-way conversion**. No maintained React Native wrapper exposes custom catalogs, though: the two packages found cover only the public Shazam catalog. Expect to write a small Swift **Expo module**, which requires a dev build or EAS Build. A catalog can be loaded from downloaded `Data` at runtime, so it can be updated over the air without shipping audio. "Non-invertible" still leaves risks: a signature played back as sound can be recognisable, and the catalog's metadata can leak titles. Olaf is a credible lightweight open-source alternative (C core, ~75 KB WASM) but carries patent warnings.

### Cited Findings
**ShazamKit signatures and privacy**
- Apple's current docs: a signature "captures the time-frequency distribution of the audio signal energy, and is much smaller than the original audio. It's also a one-way conversion, so it's not possible to convert the signature back to the recording." Matches "can occur even when the captured audio is noisy". - [Apple ShazamKit overview](https://developer.apple.com/documentation/shazamkit)
- WWDC21 says a signature is "at least an order of magnitude smaller than the audio" and "signatures are not invertible, which means that the original audio cannot be reconstructed from a given signature". In the same talk the presenter **plays a signature as sound and asks the audience to name the song** (Billie Eilish, "My Future"). **[2021 session, pre-2024; still in line with the 2026 docs]** - [WWDC21 "Explore ShazamKit" (10044)](https://developer.apple.com/videos/play/wwdc2021/10044/)
- TechCrunch's coverage likewise reports that signatures "cannot be used to reconstruct the original audio". **[pre-2024]** - [TechCrunch](https://techcrunch.com/?p=2163264)

**ShazamKit custom catalog API**
- `SHCustomCatalog` is available from iOS 15 and macOS 12. Methods: `addReferenceSignature(_:representing: [SHMediaItem])`, `write(to: URL)`, `add(from: URL)`, and `init(dataRepresentation: Data)` ("Load a SHCustomCatalog from data"). "Save your custom catalog and share it with others. You can also load a saved catalog." - [Apple SHCustomCatalog](https://developer.apple.com/documentation/shazamkit/shcustomcatalog)
- `SHSignature` holds "opaque data". You can save signatures to files, share them, and create one with `init(dataRepresentation:)`. A query signature's `duration` must fall between the catalog's `minimumQuerySignatureDuration` and `maximumQuerySignatureDuration`. `slices(from:duration:stride:)` splits long signatures. - [Apple SHSignature](https://developer.apple.com/documentation/shazamkit/shsignature)
- Apple's signature-from-file sample converts audio to `AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 1)` and appends buffers to `SHSignatureGenerator`. - [Apple: Generating a signature from an audio buffer](https://developer.apple.com/documentation/shazamkit/generating-a-signature-from-an-audio-buffer)
- Matching classes: `SHSession` (you feed it buffers) and `SHManagedSession`, which "records and matches" by itself. - [Apple ShazamKit overview](https://developer.apple.com/documentation/shazamkit)
- WWDC22 introduced a **Shazam CLI** (macOS) that turns a media file into a signature with a `signature` command and builds a catalog from signatures plus a CSV of media-item metadata with a `create` command. The same session covers time-ranged media items and frequency skew. **[2022, pre-2024]** - [WWDC22 "Create custom catalogs at scale with ShazamKit" (10028)](https://developer.apple.com/videos/play/wwdc2022/10028/); recap in [WWDC23 "Create a great ShazamKit experience" (10051)](https://developer.apple.com/videos/play/wwdc2023/10051/)
- **Android:** per Apple forum answers, the Android SDK can only load a prebuilt `.shazamcatalog` (`addFromCatalog`). Adding individual signatures is iOS-only. **[forum posts ~2021-22, possibly outdated]** - [Apple forums 694206](https://developer.apple.com/forums/thread/694206); [Apple forums 686960](https://developer.apple.com/forums/thread/686960). Apple's Android docs say there are "no limitations on how or where you can store your Custom Catalog files". - [ShazamKit Android docs](https://developer.apple.com/shazamkit/android/)

**React Native packages**
- `expo-shazamkit` (alanjhughes) is v1.0.0, last published 2024-01-11. Its README covers Shazam-catalog recognition, iOS 15+, a config plugin for the mic permission, and turning on the ShazamKit App Service in the developer portal. **It does not mention custom catalogs.** - [npm expo-shazamkit](https://registry.npmjs.org/expo-shazamkit); [GitHub alanjhughes/expo-shazamkit](https://github.com/alanjhughes/expo-shazamkit)
- `react-native-apple-shazamkit` is v1.0.18 (2025-09-03). It is an Expo module needing iOS 15+ (set via `expo-build-properties`), with `startListening()` and Apple Music metadata. **No custom-catalog API in the README.** - [npm react-native-apple-shazamkit](https://registry.npmjs.org/react-native-apple-shazamkit); [unpkg README](https://app.unpkg.com/react-native-apple-shazamkit@1.0.16/files/README.md)

**Expo Modules API**
- You write native modules in Swift and Kotlin. They support the New Architecture, with performance comparable to Turbo Modules. - [Expo Modules API overview](https://docs.expo.dev/modules/overview/)
- Any library with native code needs a development build, not Expo Go. - [Expo: Development builds introduction](https://docs.expo.dev/develop/development-builds/introduction/)

**Olaf (open-source, embedded)**
- Olaf is "a C application or library for content-based audio search". It runs on embedded platforms (ESP32, 32-bit ARM), on desktops (with an LMDB store), and in browsers via WASM. - [Olaf README (GitHub JorenSix/Olaf)](https://github.com/JorenSix/Olaf)
- "Zig compiles Olaf to a small (about 75KB) WebAssembly module". The browser build resamples to 16 kHz and keeps the reference index in memory as a list of hashes in a header file (`src/olaf_fp_ref_mem.h`) instead of LMDB. - [Olaf README](https://github.com/JorenSix/Olaf)
- The Olaf README warns: "Please be aware of the patents US7627477 B2 and US6990453… These patents limit the use of Olaf under various conditions and for several regions… The main aim of Olaf is to serve as a learning platform". - [Olaf README](https://github.com/JorenSix/Olaf)
- Olaf's REST live UI sends rolling WAV windows of up to 15 s every 2.5 s and drops matches shorter than 0.75 s. This is a useful reference design for a server-side Olaf service. - [Olaf README](https://github.com/JorenSix/Olaf)

**ACRCloud offline mode (a commercial on-device alternative)**
- ACRCloud's "Offline Recognition Service enables apps to recognize audios without the need for internet connections". Steps: create a bucket with "Offline" or "Online & Offline" network type, bind an Offline Recognition project, download the offline DB, then use the mobile SDK in **LOCAL mode**. - [ACRCloud: Recognize custom content offline](https://docs.acrcloud.com/get-started/tutorials/recognize-custom-content-offline.md)

### Inferences
- **Effort for a ShazamKit custom-catalog Expo module:** an estimated 2-5 developer-days for someone comfortable with Swift (rough, unverified).
  - Scaffold with `create-expo-module --local`.
  - Expose `loadCatalog(base64OrFileUri)` and `startMatching()`/`stop()`, using `SHManagedSession(catalog:)` or `SHSession` plus `AVAudioEngine`.
  - Emit `onMatch({ mediaItemId, matchOffset })`.
  - It needs a dev build (local Xcode or EAS Build) and an iOS 15+ deployment target. `SHManagedSession` needs iOS 17, per Apple's WWDC23 material; check the exact availability.
  - Android parity would need a separately built `.shazamcatalog` (made on iOS/macOS) and Kotlin code.
- **Catalog distribution without exposing audio:**
  1. The server, or label tooling, generates signatures, using the Shazam CLI on a Mac or `SHSignatureGenerator`.
  2. It builds a `.shazamcatalog`.
  3. It hosts the catalog behind authenticated, short-lived URLs (for example a Supabase Storage signed URL).
  4. The app downloads it and calls `SHCustomCatalog(dataRepresentation:)`.

  Catalog updates then need no app release, and no audio is ever on the phone.
- **Reverse-engineering risk, in plain terms:**
  - (a) The signature cannot be turned back into the track (Apple). But WWDC21 shows a signature *played as sound* can be recognisable to someone who already knows the song. It is a crude "sketch" of the energy pattern, not a listenable or rippable copy.
  - (b) Anyone who extracts the catalog from a jailbroken phone could recognise the unreleased track when they hear it and see its **metadata**.
  - **Mitigation:** put only opaque IDs in the on-device `SHMediaItem`s and resolve title/artist/label from the backend after a match, gated by release status. Optionally ship per-event or per-region catalogs that expire.
- Landmark-hash fingerprinters such as Olaf and Panako store sparse spectral-peak pairs, which are even less information than a Shazam signature. A hash index is not audio.
- **Olaf on device in RN:** there is no RN binding. Options are (i) compile the C core into an Expo module (Swift/ObjC bridging to C), or (ii) run the WASM in a JS/WebAssembly runtime, which Hermes does not natively provide as WebAssembly. Option (i) is the realistic one.
- **Olaf's role:** given its patent warning and "learning platform" framing, it fits best as a **server-side** matcher (LMDB, Linux VM) for a prototype. Get legal advice before commercial use, especially in the US. Patent status in Armenia and Georgia was not checked.
- **Neural fingerprints on device** (Core ML / TFLite) would need a custom native module and a model-plus-index pipeline. This is the highest effort and was not researched in depth.

### Gaps
- I did not find an authoritative custom-catalog size per hour of audio, or the minimum and maximum query durations for custom catalogs (Apple exposes `minimumQuerySignatureDuration` but documents no number).
- Not verified: whether custom-catalog matching needs the ShazamKit App Service capability turned on. The `expo-shazamkit` README says to enable it for its (Shazam-catalog) use.
- The current (2025-26) state of the ShazamKit Android SDK (custom signatures on Android) was not checked. Only 2021-22 forum posts were found.
- The Panako README fetch failed, so Panako's current status, licence and runtime (Java) were not checked here. I did not find Olaf's licence in the README sections I read.
- No sources were gathered on on-device neural audio fingerprinting libraries for iOS (models, sizes, licences).

---

## 4. Label upload side: fingerprints made on our server or the label's computer, no raw audio stored, encryption at rest, deletion, plain-language promise

### Takeaway
Every recognition backend considered can index **from fingerprints or signatures rather than retained audio**:
- **ACRCloud** buckets accept `data_type=fingerprint` uploads made locally with its `acr_extr` tool, and have a DELETE endpoint.
- **ShazamKit** signatures and catalogs can be made with Apple's `SHSignatureGenerator` or the Shazam CLI, entirely on the label's Mac or our server.
- **Olaf** stores only hashes.

The strongest promise ("your audio never leaves your computer") needs fingerprinting on the label's machine. A desktop or web tool is the realistic way to do that, for example Olaf WASM in the browser for Olaf-based indexing.

### Cited Findings
- **ACRCloud bucket upload API:**
  - The `file` field takes "The audio or fingerprint file".
  - `data_type` takes "audio, fingerprint, audio_url or acrid".
  - Files can carry `user_defined` metadata.
  - [ACRCloud Console API: Buckets / Audio Files](https://docs.acrcloud.com/reference/console-api/buckets/audio-files.md)
- **ACRCloud delete:** `DELETE https://api-{bucket-region}.acrcloud.com/api/buckets/:bucket_id/files/:ids`, with comma-separated IDs. - [ACRCloud Console API: Buckets / Audio Files](https://docs.acrcloud.com/reference/console-api/buckets/audio-files.md)
- **ACRCloud local fingerprinting:** the `acr_extr` CLI (download at github.com/acrcloud/acrcloud_extr_tools) takes `-i inputfile -o outputfile` and writes a fingerprint file locally. - [ACRCloud Audio File Fingerprinting Tool](https://docs.acrcloud.com/tools/fingerprinting-tool.md)
- **ShazamKit:** signatures can be generated from a file with `SHSignatureGenerator` and are a one-way conversion. Catalogs can be written to disk (`write(to:)`) and shared. - [Apple: Generating a signature from an audio buffer](https://developer.apple.com/documentation/shazamkit/generating-a-signature-from-an-audio-buffer); [Apple ShazamKit overview](https://developer.apple.com/documentation/shazamkit); [Apple SHCustomCatalog](https://developer.apple.com/documentation/shazamkit/shcustomcatalog)
- **Shazam CLI** (macOS) builds signatures and catalogs from media files and a CSV. **[2022, pre-2024]** - [WWDC22 10028](https://developer.apple.com/videos/play/wwdc2022/10028/)
- **Olaf** in the browser: the WASM module runs client-side in an AudioWorklet. The web build's index is an in-memory list of hashes. - [Olaf README](https://github.com/JorenSix/Olaf)
- **Supabase Storage** is included in all plans: Free has 1 GB file storage; Pro has 100 GB, then $0.0213/GB. - [Supabase pricing](https://supabase.com/pricing)

### Inferences
- **Option A, strongest privacy (label-side fingerprinting):**
  - Ship a small "Dubplate Uploader": a Mac or Windows CLI/GUI, or a browser page. It fingerprints locally and uploads only fingerprints plus metadata.
  - ACRCloud: wrap `acr_extr`, then POST the fingerprint to our backend, which forwards it to the bucket with `data_type=fingerprint`.
  - ShazamKit: macOS only (Shazam CLI / `SHSignatureGenerator`). Labels on Windows would need the server path.
  - Olaf: the WASM build in the browser hashes in-page, and no audio is uploaded.
- **Option B, simpler (server-side, transient):**
  - The label uploads over TLS to a backend worker.
  - The worker streams the file to a temp file in memory or on an encrypted volume, fingerprints it (`acr_extr`, Olaf, or a macOS build host for ShazamKit), uploads the fingerprint, and **deletes the audio in the same job**, logged as an audit event.
  - Never write audio to object storage or to backups.
  - If you must hold audio briefly (a queue), encrypt it with a per-file key (envelope encryption), auto-expire it (TTL ≤ 1 h), and exclude it from backups.
- **Avoid ACRCloud `data_type=audio` uploads for unreleased masters** unless the contract explicitly covers ACRCloud's retention and deletion. That path puts the full track on a third party's servers.
- **Deletion guarantee:** when a label withdraws a track, remove it in three places:
  1. Delete the provider entry (ACRCloud `DELETE …/files/:ids`, or rebuild the ShazamKit catalog without it).
  2. Delete our DB rows.
  3. Publish a new catalog version so phones drop the old one.

  Log each step and show "deleted on <date>" in the label dashboard. Backups of fingerprint rows age out with the backup window (7 days on Supabase Pro).
- **Plain-language wording for labels (draft):**

  > "Your track is turned into a fingerprint, a compact pattern of the track's loudest frequencies over time. The fingerprint can't be turned back into your music and can't be played. We delete the audio file as soon as the fingerprint is made [or: the audio never leaves your computer]. Fans' phones only ever hold fingerprints, never your audio. Track names stay hidden until you release. You can delete a track at any time and we remove it from our systems and our recognition provider within X days."

  Avoid saying "impossible to reverse-engineer". Say "cannot be converted back into the recording". That is Apple's wording, and it is accurate given the WWDC21 "sounds like" demo.

### Gaps
- I did not check ACRCloud's or AudD's data-retention and deletion policies, their DPA/GDPR terms, or whether ACRCloud keeps any copy after a fingerprint upload.
- Supabase's encryption-at-rest specifics (for example AES-256 at the disk level) were not fetched in this pass, so no citation. Check Supabase's security docs.
- Armenian and Georgian personal-data and copyright-law obligations were not researched.
- Not verified: whether `acr_extr` is available for macOS ARM and Windows in its current release (repo date not checked).

---

## 5. Development build requirements: Xcode vs EAS Build, EAS pricing (2026), Apple Developer account

### Takeaway
Plain `expo-audio` capture and a backend-proxied API call run in **Expo Go**. Any of these forces a **development build**: iOS measurement mode, ShazamKit custom catalogs, the ACRCloud native SDK, Olaf on device, or remote push on Android. You can build locally with Xcode for free, or in the cloud with EAS Build. The EAS Free plan gives up to 15 iOS and 15 Android builds a month, with low queue priority and a 45-minute timeout. Starter is $19/month plus usage. TestFlight and App Store distribution need the **$99/year** Apple Developer Program.

### Cited Findings
- **Three ways to make a dev build** (all after `npx expo install expo-dev-client`):
  1. Locally with Xcode or Android Studio: `npx expo run:ios` (add `--device` for a physical phone). "No Expo account needed."
  2. Cloud EAS Build: `eas build --platform ios --profile development`. No native toolchain needed, but an Expo account is.
  3. Local EAS: the same command with `--local`.

  Rebuild after adding native libraries, changing app config, or upgrading the SDK. - [Expo: Development builds introduction](https://docs.expo.dev/develop/development-builds/introduction/)
- **EAS pricing** (page read 2026-12-10; Expo now calls these "Expo services"):

  | Plan | Price | Builds | Queue / timeout | Update MAUs |
  |---|---|---|---|---|
  | Free | $0 | Up to 15 Android + 15 iOS | Low priority, 45 min | 1,000 |
  | Starter | $19/mo + usage | $45 build credit | High priority, 2 h | 3,000 |
  | Production | $199/mo + usage | $225 credit | High priority, 2 h | 50,000 |
  | Enterprise | From $1,000 | Custom | High priority, 2 h | Custom |

  Pay-as-you-go build prices: iOS medium $2, large $4; Android medium $1, large $2. Extra concurrency is $50 each. - [Expo pricing](https://expo.dev/pricing)
- **Apple Developer Program:** 99 USD a year (Enterprise 299 USD), in local currency where available. TestFlight beta distribution is listed as a membership benefit. A free account can still test apps on your own devices with Xcode. Fee waivers exist for nonprofits, education and government. - [Apple: Membership details](https://developer.apple.com/programs/whats-included/); [Apple: Choosing a membership](https://developer.apple.com/support/compare-memberships)
- SDK 58 is built for iOS 27. Xcode 27 replaces Simulator.app with "Device Hub", and Expo CLI supports it. - [Expo changelog SDK 58](https://expo.dev/changelog/sdk-58)
- **Remote push:** `expo-notifications` remote push "is unavailable in Expo Go on Android from SDK 53. A development build is required". Local notifications still work in Expo Go. - [expo-notifications v58 docs](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/)

### Inferences
- **Cheapest path:**
  - Stay in Expo Go for UI and backend work.
  - When a native module is needed, run `npx expo run:ios --device` on a Mac with Xcode. You can install on your own iPhone with a free Apple ID. Free provisioning has limits not covered here (for example, profiles expire after about 7 days).
  - Use the EAS Free plan (15 iOS builds/month) for builds shared with testers.
  - Buy the $99/yr Apple membership when you need TestFlight or ad-hoc distribution and push notification credentials for your own bundle ID.
- **ShazamKit:** you need a provisioning profile for your bundle ID with the right capabilities. That is in practice tied to a paid Apple Developer account.
- **Expected spend:** the first-year minimum is about $99 (Apple) plus $0 (EAS Free) plus your own Mac. Starter ($19/month) is worth it only if the 45-minute timeout or low-priority queue starts to hurt.

### Gaps
- The free-provisioning limits (7-day profile expiry, number of devices) were not confirmed from an Apple 2026 source.
- I did not confirm whether ShazamKit custom catalogs (as opposed to Shazam catalog matching) need the ShazamKit App Service, or work with free provisioning.
- I did not find whether the EAS Free build counts reset monthly. The pricing page fetch did not say "per month" explicitly for build counts.

---

## 6. Backend for a small team (accounts, tracks, scans, release lists) and push notifications on release

### Takeaway
**Supabase** covers most of the backend in one product:
- Postgres for tracks, scans and release lists
- Auth
- Storage
- Edge Functions, which can act as the recognition proxy and do the ACRCloud HMAC signing
- Cron and queues

The Free plan suits development, but it pauses after a week of inactivity, so use Pro ($25/month) in production. Send release alerts with the **Expo Push Service**: batches of up to 100 messages, 600 notifications/s per project, 4 KB payload limit. Turn on the push access-token requirement.

### Cited Findings
- **Supabase plans** (page read 2026-12-10):
  - **Free, $0:** "paused after 1 week of inactivity", limit of 2 active projects, 50,000 MAU, 500 MB database, shared CPU / 500 MB RAM, 5 GB egress, 1 GB file storage.
  - **Pro, $25/month** (includes $10 compute credit, which covers one Micro instance): 100,000 MAU (then $0.00325/MAU), 8 GB disk (then $0.125/GB), 250 GB egress, 100 GB file storage, daily backups kept 7 days, 7-day log retention. A spend cap is on by default.
  - Products listed: Postgres, Auth, Storage, Edge Functions, Realtime, Cron, Queues, Vector.
  - [Supabase pricing](https://supabase.com/pricing)
- **Expo Push Service** forwards to FCM v1 and APNs, using the `ExpoPushToken` from `getExpoPushTokenAsync`. - [Expo: Sending notifications](https://docs.expo.dev/push-notifications/sending-notifications/)
- **Expo push limits:**
  - A request body can be "an array of up to 100 message objects".
  - `TOO_MANY_REQUESTS` above "600 notifications per second per project".
  - `MessageTooBig` above 4096 bytes total payload.
  - `PUSH_TOO_MANY_RECEIPTS` above 1000 receipt IDs per request.
  - [Expo: Sending notifications](https://docs.expo.dev/push-notifications/sending-notifications/)
- **Expo push receipts:** check them about 15 minutes after sending. They are "cleared after 24 hours". `DeviceNotRegistered` means stop sending to that token. There is no SLA. The Node SDK (`expo-server-sdk-node`) limits itself to 6 concurrent connections and handles backoff. - [Expo: Sending notifications](https://docs.expo.dev/push-notifications/sending-notifications/)
- **Enhanced push security:** you can require an access token on push requests. Without it, anyone holding leaked push tokens could send to your users. - [Expo: Sending notifications](https://docs.expo.dev/push-notifications/sending-notifications/)
- Remote push in Expo Go on Android has been unavailable since SDK 53, so use a dev build. - [expo-notifications v58 docs](https://docs.expo.dev/versions/v58.0.0/sdk/notifications/)

### Inferences
- **Suggested Supabase schema:**
  - `labels`, `artists`, `tracks` (`id`, `label_id`, `status: unreleased|released|withdrawn`, `release_date`, `provider_ref` (ACRCloud acr_id / catalog item ID), and *no audio*)
  - `scans` (`id`, `user_id`, `track_id` nullable, `matched_at`, `score`, `lat`/`lng` rounded or `venue_id`, `event_id`, `app_version`)
  - `watchlist` (`user_id`, `track_id`), filled automatically on a successful scan
  - `push_tokens` (`user_id`, `expo_token`, `platform`, `updated_at`)
  - Row-Level Security so a label sees only scans of its own tracks, aggregated.
- **Release flow:**
  1. A label sets `status=released` and adds store links, or a Supabase Cron job flips it on `release_date`.
  2. A trigger or queue job selects watchers' tokens.
  3. An Edge Function or worker sends Expo push in chunks of ≤100, under 600/s, then polls receipts after about 15 minutes and prunes `DeviceNotRegistered` tokens.
- **Recognition proxy:** an Edge Function (`/scan`) checks the JWT, rate-limits (a Postgres counter or Upstash), forwards the clip or fingerprint to ACRCloud or AudD with server-held secrets, writes the scan row, and returns only the metadata the release status allows.
  - Heavier jobs (fingerprinting label uploads, Olaf/LMDB matching) should run outside Edge Functions, on a small VM or container, because they need native binaries and longer runtimes.
  - Fly.io or Render are typical choices, but their pricing was not researched here.
- **Firebase** (Auth + Firestore + Functions + FCM) is a workable alternative. Postgres (Supabase) suits the relational label, track, scan and analytics queries and SQL dashboards better. Plain Fastify on Fly or Render gives the most control and the most ops work.

### Gaps
- Firebase, Fly.io and Render pricing and limits for 2026 were not fetched.
- I did not check Supabase Edge Function limits: request body size for audio uploads, CPU/wall time, or whether they can run native binaries such as `acr_extr`.
- Supabase region choice and latency from Armenia and Georgia (EU Frankfurt is likely closest) were not researched.
- Not researched: whether to use location data or venue check-in for scan logging, or the related consent and privacy-policy wording.
