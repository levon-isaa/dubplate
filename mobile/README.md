# Dubplate iOS app (Expo)

The Dubplate app for iPhone, built with Expo (React Native, TypeScript). It works on one phone with no accounts or servers:

- The microphone is real. A scan listens for 12 seconds (up to 24 when a track is close to matching) and is matched on the phone. Music playing on the same iPhone (Spotify, Bandcamp, Safari) keeps playing on the speaker during a scan, so the phone can hear it.
- Uploads are real. A WAV or AIFF file is fingerprinted on the phone, and a scan of that track played on speakers matches it.
- Everything is saved between launches, and release alerts and late matches are real notifications.
- Events, artists and labels are real, live from Resident Advisor (see "Live data" below).

The rule for numbers is "real where possible". Your own scans, uploads, release lists and check-ins are real. Other fans and their scan counts and the "unknown ID" scans on the dashboard are still demo data. Released tracks are the label's real catalog. Anything that says a named DJ played a track comes only from real scans on this phone. Nothing about you is sent anywhere and no payment is taken.

## What is in it

- **Accounts:** signed out, the app opens on a welcome screen with Create account and Sign in. Sign-up asks whether you are a fan or an artist or label (labels pick the pilot label, Death Bell Records), then your name, email and password. Accounts live on this phone only for now (nothing is sent; only a salted hash of the password is kept), and each account has its own scans, lists and uploads. The first account on a phone takes over the data from before accounts. The account sheet shows who is signed in and has Sign out.
- **Fan side** (tabs: Scan, Nights, My IDs):
  - **Scan:** tap anywhere in the middle of the screen to listen. A match opens the ID's page (unreleased, protected as a secret ID, or out), and back returns to the scanner. A no-match shows on the Scan tab with "Scan again".
  - Matches work with the track pitched up to +/-8%, like a CDJ pitch fader, with key lock (Master Tempo) on or off.
  - **No match:** the fingerprint is kept, never the audio. It is checked again on every upload. If a later upload matches, the fan gets a "Found it" notification and the scan shows as "Found" in My IDs.
  - **Nights:** real techno nights in Yerevan or Tbilisi with their RA flyers: tonight, coming up and the last two weeks. RA lists every kind of night, so the app keeps those tagged techno on RA, those at the scene's clubs (Bassiani, KHIDI, Mtkvarze, The How and others, listed in `src/live.ts`) and those where most of the lineup plays techno nights. The city follows your location (the first visit to Nights asks for it), tonight's nights are sorted nearest first with the distance, and the menu next to the title has "Near me" or a fixed city. Your position stays in memory on the phone and is never saved or sent. Chips: All, Following (nights of the artists and labels you follow, in any city, plus suggestions) and Weekend.
  - **Check-in:** check in at tonight's night. The "You're here" card and the pill on Scan show who is on now; tap it to pick from the lineup. Scans made while checked in are logged to that night and that DJ. Check in from a night's page or from the pill on Scan. Each night's page leads with the flyer, then the lineup, the IDs scanned there (from real scans), one tap to join every unreleased ID, and a link to Resident Advisor.
  - **My IDs:** every scan, grouped per track, with filters (All, Waiting, Out, Looking), new IDs from who you follow, and a Badges page. Scans with no match fold into one "Still looking" row.
  - **Rewards:** the first 50 fans to scan an ID get early pre-order access. Badges: Crate digger, Early ear, Detective, Night shift, Scene regular.
  - Pages for each ID, artist, label and event. Artist and label pages show RA photos, bios, followers, rosters and nights.
- **Label side** (tabs: Dashboard, Vault, Promos):
  - **Dashboard:** scans per week and city, and an "Is it yours?" card for scans of a track nobody has uploaded. Uploading from it claims those scans.
  - **Vault:** your tracks, and a page for each. It leads with fans waiting and the release alert (with an optional pre-order link), then the visibility setting, charts, a shareable demand card, and "Play the demo audio" (for a test scan from another phone).
  - **Upload:** pick a WAV or AIFF file (or a demo file), choose what fans see, and the phone fingerprints it.
  - **Promos:** send an unreleased track to DJs (the roster and DJs on upcoming lineups) and see who plays it. Plays come only from real scans of fans who checked in and marked who was playing. It starts empty.
- **Account button** (a small avatar, top right on every tab): switch between "You" (fan) and Death Bell Records (label), open Plans and the founding offer, refresh events, or start the demo over. In the real product these will be two kinds of accounts.
- **Navigation:** each tab keeps its own pages, so switching tabs and back returns you where you were. Tapping the tab you are on goes to its top. Opening a page that is already open goes back to it instead of stacking a copy.
- The demo tracks now all belong to Förm on Death Bell Records, so no real third-party artist is shown with made-up tracks. Real uploads replace them. They stay as the unreleased and secret examples.
- **Released catalog:** all of Death Bell Records' released music on Bandcamp (105 releases, 493 tracks, about 47 hours) is fingerprinted and ships with the app, without the audio. A scan of a released track matches as OUT NOW with its real title, artist, cover and release, and "Listen on Bandcamp". The label page shows the releases as covers, each with its own page (tracks and a Bandcamp link), and artist pages list their released tracks, remixes included. Scan counts for these tracks start at zero and come only from real scans. Uploading a track that is already out is refused. The synthetic demo tracks stay as the unreleased and secret examples.
- **Shazam and Spotify** (Dec 2026): when Dubplate's own engine finds nothing, a scan asks Shazam through Apple's ShazamKit. A Shazam match shows as OUT NOW with its cover, "Find it on Spotify", "Open in Apple Music" and "Open in Shazam". Released tracks and releases from the label's catalog get "Listen on Spotify" when they are on Spotify (90 of 105 releases, 433 of 493 tracks, from `scripts/spotify-links.ts`), else "Find it on Spotify" (a search by artist and title). ShazamKit needs a paid Apple Developer account; with the free Apple ID every Shazam request is refused and the scan ends as no match, as before. See "Shazam and Spotify" below.

**Design:** dark and glassy (Dec 2026).

- A near-black background with light type. Cards and tiles are see-through glass with a thin edge. The header is frosted glass (`expo-blur`). The floating tab bar and the account button are Apple's Liquid Glass (`expo-glass-effect`, iOS 26 and later, frosted glass before).
- On the fan side and on track pages, the color of what fans see glows behind the screen: green while scanning, coral unreleased, lilac protected, yellow out, grey no match or hidden. The second line of each big title takes that color. Overview screens have a quiet graphite glow.
- Pages slide in from the right, and you can swipe from the left edge to go back. Tabs fade in. Buttons sink a little when pressed, with a light tap on the phone. With Reduce Motion on, pages only fade.
- Every tab has one header row: its title, its action (the city menu, "Add ID", "New") and the account button. The tab bar highlight slides to the picked tab, chips slide their highlight, rows dim a little while pressed, and Follow or join buttons pop when they change. Detail pages keep a two-tone title (the second line in the page's color); artist and label pages have a glowing avatar header. People show as tinted avatars, nights as rows with their flyer.
- One main button per screen, in lime. Other actions are round glass icon buttons (follow, share), pills or rows. Numbers on ID and track pages are one line, like "217 scans, 96 waiting, 4 cities".
- Choices like who is on now open a frosted sheet from the bottom. Filters are chips.
- The header shows the small page title once the big title scrolls away. Detail pages show only back and the title.
- Scan has no big title and little else: a halftone of lime dots over the whole screen, specks at the edges and bigger dots in a slow cloud in the middle, with a small caption under it (TAP TO ID). The whole middle of the screen is the button.
- Pressing it grows the dots a little with a light haptic tap. While it listens, a ring of big dots rolls out on every beat (130 BPM), bigger when the room is louder, and the caption says LISTENING (then MATCHING), with a thin lime line filling over the 12 seconds.
- On a result, the dots take the result's color and form the letters ID (or shrink on no match, or spell NOT TECHNO in grey when the scan is not techno), the caption names the result (UNRELEASED ID, NO MATCH YET, WRONG DOOR) and the phone gives a success or warning tap. Then the ID page (or the no-match screen) opens. The dots run unbroken under everything. All text on Scan sits on Liquid Glass (the logo capsule, the account circle, the tonight pill, the caption box, the last-ID and Stop pills), which bends and magnifies the dots under it while the words stay readable. Liquid Glass does not draw under a fading or dimmed parent, so Scan rises in without fading and glass buttons only sink when pressed.
- The logo is only in the header on Scan. Above the halftone, a pill shows the night you're checked in at and who is on now (tap it to change who is playing), or offers check-in when there is one night tonight (or opens Nights when there are several). At the bottom is a slim pill with your last ID.
- An ID page after a scan leads with big track art glowing in its color, a colored label (UNRELEASED ID, SECRET ID, OUT NOW), the title and artist, one line of numbers, "Notify me on release" with follow and share beside it, and a "Scan again" pill. Below: the nights you heard it at, who is behind it, and the scan map. A no-match shows NO MATCH YET on the Scan tab.
- The logo and app icon are a dot sphere: a ball of lime halftone dots lit from the top left (`src/components/Logo.tsx` in the app, `scripts/make-icons.mjs` for the icon, splash and favicon). The Scan tab icon is the same sphere.
- Colors, fonts and text styles are in `src/theme.ts`.

## Run it

Use the development build. The microphone engine, notifications and file uploads were built and tested there. Expo Go was not tested with them.

### Development build (iOS Simulator)

```bash
cd mobile
npx expo run:ios
```

The first build takes several minutes. Later builds are faster. It opens in the booted Simulator and starts the Metro dev server, so code changes reload live. The bundle ID is `com.dubplate.app` (in `app.json`). The Simulator uses the Mac's microphone, so a scan hears what the Mac plays.

What this needs, and how it is set up on this Mac:

- **Node 26 LTS** is installed in `~/.local/node` (not system-wide), and `~/.zshrc` adds it to the PATH.
- **Xcode** with an iOS Simulator runtime.
- **CocoaPods**, which installs the native iOS libraries. This Mac has no Homebrew, so CocoaPods 1.17 is installed into `~/.gem` with macOS's built-in Ruby 2.6 (`gem install --user-install`, no sudo). `~/.zshrc` adds `~/.gem/ruby/2.6.0/bin` to the PATH and sets a UTF-8 `LANG`, which CocoaPods needs.
- Ruby 2.6 is old, so some CocoaPods dependencies are pinned to the last versions that support it (for example activesupport 6.1, i18n 1.14.8, zeitwerk 2.6.18, nap 1.1.1).
- Two dependencies (ffi, nkf) compile C code. The macOS SDK ships Ruby headers for `universal-darwin25` only, while Ruby asks for `universal-darwin26`. If one of them has to be rebuilt, point the compiler at the darwin25 headers first:

  ```bash
  SDK=$(xcrun --show-sdk-path)
  H="$SDK/System/Library/Frameworks/Ruby.framework/Versions/2.6/usr/include/ruby-2.6.0/universal-darwin25"
  export CPATH="$H:$SDK/usr/include/ffi" MAKEFLAGS="arch_hdrdir=$H"
  gem install --user-install --no-document --platform ruby ffi
  ```

- If a future CocoaPods stops supporting Ruby 2.6, the simpler fix is a newer Ruby (for example through Homebrew) and a plain `gem install cocoapods`.

The `ios/` folder is generated from `app.json`. Change `app.json`, not files inside `ios/`. After a change to `app.json` (or a new native package), run `npx expo prebuild --platform ios` and then `npx expo run:ios` again, or the build keeps the old settings. `npx expo prebuild --clean` deletes and rebuilds the folder from scratch. `app.json` holds the microphone permission text (through the expo-audio plugin) and the location text (expo-location, when in use only). Skia and Reanimated (for the Scan halftone), expo-glass-effect (Liquid Glass) and expo-crypto (for accounts) are native packages too. `modules/dubplate-shazam` is our own native module; `pod install` (part of prebuild) links it.

React Native, Hermes and some Expo packages come as prebuilt frameworks in a Debug and a Release flavor, and each build swaps in the flavor it needs. A `.last_build_configuration` file next to each says which one is on disk. After `pod install` that file can be missing while the other flavor is still there. A Simulator build then fails to link (`facebook::react::Sealable` is missing) or the app crashes at launch. Write the other flavor's name into the files and build again, so the build swaps the frameworks. For a Simulator (Debug) build:

```bash
cd ios/Pods
for f in React-Core-prebuilt hermes-engine ReactNativeDependencies; do printf Release > $f/.last_build_configuration; done
for m in ExpoFileSystem ExpoFont ExpoModulesCore ExpoModulesWorklets; do printf release > $m/artifacts/.last_build_configuration; done
```

Only Debug builds have this problem: a Release build swaps the frameworks whenever the file is missing.

### On your iPhone (free Apple ID)

Once, on the Mac and the phone:

1. In Xcode, open **Settings > Accounts**, click **+** and sign in with your Apple ID. This creates a free "Personal Team".
2. Connect the iPhone with a cable, unlock it and tap **Trust**.
3. On the iPhone, turn on **Settings > Privacy & Security > Developer Mode**. The phone restarts.

Then build a Release version and install it. It has the code inside it, so it runs without the Mac:

```bash
bash scripts/install-iphone.sh
```

The script finds your iPhone and your Personal Team, builds, signs and installs the app, then opens it. The first build takes a few minutes; after that it takes under a minute.

The first time, the phone won't open the app until you trust your certificate: open **Settings > General > VPN & Device Management**, tap your Apple ID under "Developer App" and tap **Trust**.

With a free Apple ID the app stops opening after 7 days. Run the script again to reinstall it; your data stays.

Notes:
- The bundle ID is `am.dubplate.app`. Apple already had `com.dubplate.app` registered to someone else, and bundle IDs are unique across Apple.
- A free Apple ID cannot sign push notifications, so `plugins/withoutPush.js` removes that permission. The app only uses local notifications, which need none.
- The script calls `xcodebuild` directly. `npx expo run:ios --device` skips Apple's automatic certificate setup once a team is set, so it fails when the free signing runs out.

### Web preview

`npx expo start --web` opens the app at http://localhost:8081. It has no microphone engine: scans cycle through demo outcomes, and nothing is saved.

## Test a scan

A scan can hear music that plays on the iPhone itself, from another app, on the phone's speaker. With Bluetooth headphones on, the music stays in the headphones and the phone's microphone cannot hear it. expo-audio's audio stream sets iOS to record only, which stops all other audio when a scan starts; `scripts/patch-expo-audio.mjs` changes it to record and play, mixed with other apps, on the speaker. It runs after every `npm install` (`postinstall` in `package.json`) and stops with an error if a new expo-audio version moved the line.

The demo tracks are short synthetic techno loops made by `scripts/make-demo-audio.ts`. Their WAV files are in `demo-audio/`:

| File | Track | What the fan sees |
| --- | --- | --- |
| `hall-tool.wav` | Untitled (Hall Tool), Förm | Unreleased |
| `sevan-pressure.wav` | Sevan Pressure, Förm | Protected (secret ID) |
| `basalt.wav` | Basalt, Förm | Unreleased |
| `night-ferry.wav` | Night Ferry, Förm | Hidden (no match, the label still gets the scan) |
| `mtkvari-loop.wav` | Mtkvari Loop, Förm | Unreleased |
| `unknown-id.wav` | Not in the vault | No match, until a label claims it from the dashboard |

Tap the middle of the Scan screen, then play a file from the Mac:

```bash
afplay -t 14 demo-audio/hall-tool.wav
```

Play it faster or slower to test pitch (`-r 1.06` is +6%):

```bash
afplay -t 14 -r 0.96 demo-audio/hall-tool.wav
```

To test an upload, either tap "Use a demo file" on the upload screen, or choose a real WAV or AIFF file. To give the Simulator a file, copy it into the Files app's "On My iPhone" folder:

```bash
D=$(find ~/Library/Developer/CoreSimulator/Devices/$(xcrun simctl list devices booted | grep -oE '[0-9A-F-]{36}' | head -1)/data/Containers/Shared/AppGroup -maxdepth 2 -name "File Provider Storage" | head -1)
cp demo-audio/unknown-id.wav "$D/"
```

Scan a track before you upload it to see "Not in the vault yet" turn into "Matched later".

To test a released track, play any file from the downloaded catalog (`../catalog-audio/`, on the Mac only). Start a minute or two in: intros are often quiet or plain drums, and those match less well. For example:

```bash
afplay -t 16 "$(ls ../catalog-audio/alone-ep/*.mp3 | head -1)"
```

On a real iPhone, a label page's "Play the demo audio" button plays a demo track out loud, so a second phone can scan it.

### Test a scan from the Mac (no one at the phone)

The app has a test hook for the iPhone connected by cable (Dec 2026). Launched from the Mac with `-DubplateAutoScan 1`, it opens on Scan and starts one scan by itself after 2.5 s. With `-DubplatePlay 1` too, once the mic is on it plays `Documents/test-clip.wav` (or the file named by `-DubplateClip <name>`) through the phone's own speaker, inside the scan's sound session (`testPlay` in the dubplate-shazam module), like music from another app on the same iPhone. A test scan also saves what the mic heard: `Documents/test-rec.wav` (8 kHz, what the engine uses) and `test-raw.wav` (the last 12 s at the mic's own rate). Normal scans never save audio. The phone must be unlocked.

Make a 30 s WAV clip of a catalog track first (`afconvert` turns the MP3 into WAV; cut it a minute or two in), then copy it to the phone and start the scan (`<udid>` from `xcrun devicectl list devices`). `devicectl` does not always replace a file that is already there, so give each clip its own name:

```bash
xcrun devicectl device copy to --device <udid> --domain-type appDataContainer --domain-identifier am.dubplate.app --source clip1.wav --destination Documents/clip1.wav
```

```bash
xcrun devicectl device process launch --device <udid> --terminate-existing am.dubplate.app -- -DubplateAutoScan 1 -DubplatePlay 1 -DubplateClip clip1.wav
```

For music from the Mac's speakers instead, play the clip with `afplay` and leave out `-DubplatePlay 1`. Wait about 40 s, then copy the app's files off the phone:

```bash
xcrun devicectl device copy from --device <udid> --domain-type appDataContainer --domain-identifier am.dubplate.app --source Documents --destination <folder>
```

The scan is the last entry of `hist` in `dubplate/u/<account>/state.json`, with each try in `mic.tries`: seconds of audio, best score, next score, candidate (0 or 1), match (0 or 1), search time in ms.

When done, delete the clips and recordings (5 MB a clip) by launching once with `-DubplateCleanTest 1`; it removes the WAV files at the top of `Documents` and leaves the app's data in `Documents/dubplate`. Then launch it again without arguments:

```bash
xcrun devicectl device process launch --device <udid> --terminate-existing am.dubplate.app -- -DubplateCleanTest 1
```

## Live data

Events, artists and labels come from Resident Advisor's GraphQL endpoint (`https://ra.co/graphql`), the same one ra.co uses. It needs no key. The requests carry no personal data.

- Nights in Yerevan (RA area 264) and Tbilisi (area 188), from 14 days back to 45 days ahead. They refresh every 15 minutes while the app is open, and on "Refresh events" in the account sheet.
- Förm (RA artist 83214) and Death Bell Records (RA label 17001, promoter 90929) load at launch. Other artists, labels and event lineups load when their page opens.
- Everything is cached in `Documents/dubplate/live.json`, so the app still shows the last nights it saw when offline.
- **Before launch:** this endpoint is not an official API. It is fine for a prototype, but a public app needs RA's permission or a partner feed (or another source).

## Shazam and Spotify

A scan asks Dubplate's own engine first (the vault and the label's catalog). Only when it finds nothing does it ask Shazam, so an unreleased track always wins.

- `modules/dubplate-shazam` is a small native module (Swift, Apple's ShazamKit). `src/audio/shazam.ts` hands it the last 10 seconds the microphone heard. ShazamKit turns them into a signature on the phone and sends only the signature to Apple, never the audio.
- A Shazam match is released music, so it shows as OUT NOW, with Shazam's cover, "Find it on Spotify" (a Spotify search for the artist and title), "Open in Apple Music" and "Open in Shazam". It is saved like any scan and shows in My IDs as Out now. Its scan count starts at zero. It has no label on Dubplate, so it never shows on the label side.
- ShazamKit needs the ShazamKit App Service on the app's identifier, and that needs the paid Apple Developer Program ($99 a year). With the free Apple ID Apple refuses every request (ShazamKit error 202, after about 2 s), so the scan ends as no match. After a refusal or a timeout the app skips Shazam for 10 minutes, so no-match scans don't keep waiting for it.
- With a paid account: in the Apple Developer portal, open Identifiers, pick `am.dubplate.app`, turn on ShazamKit under App Services, then build and install again. The code does not change.

Spotify's API cannot recognize audio, it only searches by name.

- Without a link (15 releases that are not on Spotify under the label, and Shazam matches): "Find it on Spotify". It opens a Spotify search for the artist and title, in the Spotify app when it is installed (`spotify:search:`), else on Spotify's web page. Spotify's mobile web page drops the search words, so without the app it opens an empty search; on a computer the same link finds the right track first (checked with Tøtal - Controlled Damage).
- Direct "Listen on Spotify" links (Dec 21 2026) come from a Spotify app's keys. A Personal-tier app works only when the Spotify account that made it has Premium (`developer.spotify.com/personal/documentation/web-api/concepts/access-tiers`). Spotify removed the album's label and the several-albums lookup (`/albums?ids=`) in February 2026 and brought both back for Personal apps in December 2026.
- Personal apps share a daily quota across all of the account's apps, and each album in `/albums?ids=` counts once. A full run uses about half of it. On a quota error the script stops and leaves `spotify.json` as it was; try again the next day.
- The dashboard's "Spotify Soloist API Key" is for Spotify's headless player, not for this.

The lookup runs on the Mac, never in the app, and no key goes into the app:

1. At developer.spotify.com, sign in, open the Dashboard and create an app (any name and description, redirect URI `http://127.0.0.1:8888/callback`, Web API ticked).
2. In the app's settings, copy the Client ID and run the first line below in the project folder (`DubPlate/`, above `mobile/`). Then show and copy the Client secret and run the second line. The `keys/` folder can only be read by your Mac user.
3. From `mobile/`, run the script (a few minutes), then build the app again.

```bash
pbpaste > keys/spotify-client-id.txt
```

```bash
pbpaste > keys/spotify-client-secret.txt
```

```bash
node --import ./scripts/ts-hook.mjs scripts/spotify-links.ts
```

- A release counts as found only when the Spotify album's label says Death Bell. Matching by title, artist and track count alone picked 2 other labels' albums (a gqom remix of "rise again", Rezident's "Definition"). Tracks match by full title first, so versions in brackets stay apart, then by title without brackets, then by track number; each Spotify track once.
- Last run (Dec 21 2026): 90 of 105 releases, 433 of 493 tracks. Spotify spells some titles differently ("Part thee", "Shadow001"); one is a placeholder ("name35" for Sandro - Point Blank, matched by its place on DBRVA009).
- The ids go into `src/catalog/spotify.json`. ID pages of released tracks and release pages then show "Listen on Spotify". Run it again after `make-catalog.ts`.

## Techno only

Dubplate is for underground techno. When a scan finds nothing (our engine, then Shazam), `src/audio/techno.ts` checks what it heard, all on the phone, nothing is sent:

- Rhythm, from the audio the scan already has: a kick that repeats at a techno tempo (116-165 BPM, or half of it) counts as techno, whatever else is heard.
- Otherwise Apple's built-in sound classifier (SoundAnalysis, `classify` in `modules/dubplate-shazam`) says what it hears. People talking, rap, singing, a guitar band (more guitar than synth) or violins, brass and orchestras are not techno.
- A scan that is not techno gets the same dot animation as a match, but the dots spell NOT TECHNO (1.5 s). Then a screen with a dry joke opens (`src/jokes.ts`). It keeps no fingerprint, so it is never checked again, and it stays out of Still looking, the last-ID pill and the Night shift badge. Its history entry saves what it heard (`vibe`) and the tempo (`bpm`).
- When the check is unsure, the scan is a normal no match. A techno fan must never get a joke, so the rules only fire when it is clear.

Spotify and SoundCloud can't tell genres here: SoundCloud's API terms forbid fingerprinting or analyzing its audio, Spotify gives apps no audio and forbids analyzing it, and its artist search returns no genres.

## Checks

```bash
npx tsc --noEmit   # type-check
npx expo-doctor    # Expo dependency and config check
```

The engine test runs in Node. It checks that noisy, phone-mic style clips find the right track, at different pitches (key lock off and on), and that tracks not in the vault stay unmatched:

```bash
node --import ./scripts/ts-hook.mjs scripts/engine-test.ts --quick
```

After a change to the demo recipes or the fingerprint settings, make the demo files and the shipped demo fingerprints again:

```bash
node --import ./scripts/ts-hook.mjs scripts/make-demo-audio.ts
```

The catalog test checks matching on the real released catalog, with the shipped index and the downloaded audio. It leaves 49 tracks out of the index and runs scans the way the app does (a try every 2 s on all the audio so far up to 12 s, then every 2 s up to 24 s, still on all the audio so far, while `Judge.promising`: the "judge+" line) in eight conditions: clean, crowd noise, a room and a phone mic, CDJ pitch at +4% and anywhere within +/-6%, all of them together ("club"), and the last two again with key lock on (the tempo changes, the pitch stays). Tracks left out must not match anything. It takes about 12 minutes:

```bash
node --import ./scripts/ts-hook.mjs scripts/catalog-test.ts
```

`ONLY=clean` runs one condition (about 2 minutes), `DEBUG_LATE=1` prints every try past 12 s, `EXTRA_WIN=12` makes those tries use only the last 12 s, as before Dec 14, `LONG=1` listens to the end even with no likely track, and `TRIES` / `EXTRA` set other try times.

The club test is harder (Dec 2026): the catalog test's club, a hall with more reverb than music and a crowd as loud as the music on a clipping phone mic (pitch, then key lock, anywhere within +/-8%), and a club with a second track blended in. For each track it misses it says why: the pitch search missed it, the track led but too weakly, or the sound lost it (even at the exact pitch it does not lead). About 35 minutes; `ONLY=club` or `ONLY=blend` about 4 minutes. `DEBUG=1` prints each miss, `JUDGELOG=1` each match with how many of its hashes repeat in the clip, `CLIP=<title>` traces one track. `AT=intro` takes the clips from the start of each track (0 and 15 s) instead, and `PLACE=1` says what stopped the two-try check on each miss:

```bash
node --import ./scripts/ts-hook.mjs scripts/club-test.ts
```

The techno test (Dec 2026) checks the not-techno jokes: 30 Death Bell tracks from the intro, 20 s and the middle, and from the intro and the middle in a loud room, must never get a joke; Apple Loops mixes per genre (the ones installed with GarageBand) and voices made with `say` should. It builds `scripts/classify.swift`, Apple's sound classifier for files, with `swiftc`. About 2 minutes; `SHOW=1` prints every clip:

```bash
node --import ./scripts/ts-hook.mjs scripts/techno-test.ts
```

Last run: no techno clip got a joke (0 of 150). Jokes: 16 of 20 guitar-band mixes, both speech clips, 1 of 3 sung clips (`say`'s singing voices are poor singers). Hip hop, dubstep, house and breaks loops stay unsure (a normal no match).

When the label releases more, download the new releases into `../catalog-audio/` (one folder per release, listed in `catalog.json`) and build the shipped catalog again (about 10 minutes). It keeps the full fingerprints in `../catalog-audio/prints.bin`; `--reuse` skips the fingerprinting and only rebuilds the index and the titles (a few seconds):

```bash
node --import ./scripts/ts-hook.mjs scripts/make-catalog.ts
```

How the catalog is built and matched:

- Tracks released twice (on an EP and a compilation) are fingerprinted once. The JSON marks the other copy with `same`.
- The index keeps 4 hash pairs per peak, which keeps it at 66 MB with almost no loss.
- Hashes found more than 400 times in the catalog ("stop hashes", `CATALOG_STOP`) are left out. They are 0.7% of a scan's hashes but brought in 43% of the votes, and say little about which track is playing.
- A catalog match counts at once when it is clearly strong (13 above the normal minimum score of 12, and 3.5 times the next track). A weaker one (3 times the next track) counts when two tries in a row agree on the track and the place in it (`Judge` in `matcher.ts`). Tracks on one label share samples and sounds, so one try alone can be fooled.

How a scan is matched (tuned for loud rooms, Dec 2026):

- Each try uses all the audio so far (up to 12 s), not only the last 8 s.
- The scan keeps listening past 12 s, a try every 2 s up to 24 s on all the audio so far, while a track is close (`Judge.promising`, Dec 30 2026): the last try has a likely track that needs a second try to agree, or one track still leads the next by 1.5 times with a score of 11 or more (`MATCH.longLead`, `longMin`). Before Dec 30 it stopped at 16 s. When it listens on for a lead alone, it gets stricter after 12 s (`MATCH.lateStrict`): more tries are more chances for two weak ones to agree on a track of the same label by chance. Until Dec 22 only a sure match counted there; now a candidate must beat every other track by 2 times (`MATCH.lateRival`, below).
  - A track playing on the phone's own speaker scored 25 at 12 s, just short, and 38 at 14 s, a sure match.
  - The owner's scan of SIAN - AWAKE from its start led 28 to 9 at 12 s but was not a candidate, so the scan stopped. With the lead rule the same intro on the same phone matched at 14 s.
  - Catalog test (found of 200, and tracks left out that matched, of 147). First, candidates only on the last 12 s; then (Dec 14) leads too, on all the audio so far: clean 197 (2) -> 198 (3) -> 198 (3), crowd noise 169 (1) -> 178 (1) -> 181 (1), room and phone 77 (0) -> 89 (0) -> 103 (0), pitch +4% 137 (0) -> 149 (1) -> 156 (1), pitch +/-6% 142 (1) -> 154 (1) -> 160 (1), club 57 (0) -> 66 (0) -> 76 (0), key lock 147 (0) -> 155 (1) -> 160 (1), club with key lock 60 (0) -> 69 (0) -> 75 (0). In all, 986 -> 1058 -> 1109 of 1600. Never the wrong track. The left-out matches are one remix (KamavoSian - I was cold beside you, Tøtal remix) matched to its original, and one track that shares material with another. Without the strict rule after 12 s, clean had 2 more (Arte Muradyan - Breath -> Ripple, Tøtal - Haha -> ninezerø - One).
  - Played on the phone's own speaker (test hook, Dec 14): 8 of 8 tracks matched from the middle, mostly at 4 s. From the very start, intros are hit or miss (3 of 7, then 1 of 3 on a second round). Intro loops repeat, so tries place the track at different points, and they share sounds with other tracks on the label, so the lead stays under 3.5 times. The no-match screen tells people to skip past the intro and scan again.
- A scan keeps more peaks than a track's fingerprint (36 a second instead of 24) and more pairs per peak (8 instead of 5). In a loud room crowd noise takes some peak places, so the track's own peaks rank lower; the extra ones still find the track's pairs.
- The pitch search tries every other step (0.5%), then the steps either side of the 3 best: about 40 queries instead of 65, with the same results.
- Key lock (Dec 2026). With key lock (Master Tempo) on, a CDJ changes the tempo but keeps the pitch, and the pitch search above misses it (it changes speed and pitch together). A second search scales only the clip's times: every 2% up to +/-8%, then 1% either side of the 2 best, then 0.5% either side of the best, about 13 queries. A match is far less sensitive to time than to pitch, so the steps can be wider. It runs only when the pitch search finds no sure match, and its matches need the same score as pitched ones (`identify()` in `src/engine/matcher.ts`, `MATCH.tempo...`).
- One vote per hash (Dec 22 2026). A sound on every beat makes the same hash again and again, and each repeat votes at an offset a frame or two apart, since the clip's beat and the track's never line up exactly. The score lets an offset wobble by one frame, so it counted such a hash 2 or 3 times, and a beat lining up with another track at some pitch passed for a match: 2 wrong tracks in the club test (scores 18 and 20 from 11 and 15 distinct hashes). `voteHash` now keeps the votes of one hash once within 3 frames.
- Neighbor hashes (Dec 22 2026). At another speed the clip's frames and bins do not line up with the track's, so undoing the speed puts peaks between two frames or bins, and rounding lost about half of a pitched track's hashes. The pitch and key-lock searches now also make the hash with the other value where a time or frequency lands within 0.1 of halfway (`scaledLandmarks`, `MATCH.neighborTol`), in the fine steps only (`MATCH.neighborCoarse`), with the best first steps tried again. A larger tolerance finds more but also matches near-copies (mixes of the same loops) more easily at a pitch than at the original speed.
  - Catalog test, Dec 14 -> now (found of 200, left-out matches in brackets): clean 198 (3) -> 198 (1), crowd noise 181 (1) -> 180 (1), room and phone 103 (0) -> 106 (0), pitch +4% 156 (1) -> 172 (1), pitch +/-6% 160 (1) -> 171 (1), club 76 (0) -> 96 (0), key lock 160 (1) -> 164 (1), club with key lock 75 (0) -> 84 (0). In all 1109 -> 1171 of 1600, never the wrong track. With a tolerance of 0.25: 1232 (club 119), the same left-out matches, but 1-2 of 48 Apple Loops look-alikes match in the engine test. The owner kept 0.1 (Dec 22): false matches first.
- Rival rule (Dec 22 2026). Intros are mostly drums, and the label's producers share drum samples. Scanning intros, the key-lock search stretched the drums until they lined up with another track: 5 intro scans named the wrong track, and other tracks at other pitches scored about as high (0.9-1.2 times). A candidate that waits for a second try must now beat the best other track at every pitch and tempo tried by 1.5 times (`MATCH.rivalMargin`, `Match.rival`). Right matches have a median of 3 times. 5 wrong -> 0, nothing else lost.
- Late tries and repeats (Dec 22 2026). Past 12 s a candidate needs 2 times every other track (`MATCH.lateRival`) instead of a sure match, and it may agree with any earlier try, not only the one before (`MATCH.anyEarlier`). Techno repeats: an intro loop comes back every few bars and often in the outro, so tries placed one track at different points. A candidate keeps the other places where its track scores at least 70% of its best (`MATCH.altShare`, `places()`), and two tries agree when any places line up. Not for key-lock matches (`MATCH.altLock`), where stretching only the time lines a drum loop up with other tracks at many places.
  - Catalog test (found of 200, left-out matches in brackets): clean 198 (1) -> 199 (1), crowd noise 180 (1) -> 184 (1), room and phone 106 (0) -> 112 (0), pitch +4% 172 (1) -> 178 (1), pitch +/-6% 171 (1) -> 178 (1), club 96 (0) -> 108 (0), key lock 164 (1) -> 169 (1), club with key lock 84 (0) -> 94 (0). In all 1171 -> 1222 of 1600, never the wrong track.
  - Club test: club 107 -> 115, blend 64 -> 69, hard club 9 -> 17, hard club with key lock 5 -> 11. Intros (`AT=intro`): clean 188 -> 189, noise 127 -> 133, room 40 -> 47, club 36 -> 44, pitch 105 -> 108, blend 21 -> 24, wrong tracks 5 -> 0.
  - A margin of 2 times instead of 3 (`MATCH.candMargin`) finds about 20 more intros per condition, but named 1 wrong track in 1000 intro scans and matched about 3 more left-out tracks per 147 (tracks that share a loop). Kept at 3.
  - Club test: club 78 -> 107 (2 wrong -> 0), blend 47 -> 64, hard club 4 -> 9, hard club with key lock 4 -> 5. Most hard-club misses keep almost none of the track's hashes even at the exact pitch.
  - iPhone, 8 club clips (pitch or key lock -6% to +7%, crowd noise, some with a room) played on the phone's own speaker: 4 of 8 found, about 1 s per try at 12 s of audio, 1.4 s at most. Searches take about 1.15 times as long as before on the Mac.
- The phone runs JavaScript without a JIT (Hermes), so the hot loops use typed arrays and no method call per vote. A search that finds nothing took about 0.4 s at 4 s of audio and 1.1 s at 12 s in the Simulator (it was 0.6 s and 2 s before). The key-lock search adds about 40% (52 queries instead of 39). Timed in the Simulator on the same clip with it off and on (Dec 2026): 0.43 -> 0.58 s at 4 s of audio, 1.4 -> 2.0 s at 12 s (the Mac was busier than for the 1.1 s above). It costs time only when the pitch search finds nothing. A key-lock match says "at +X% tempo, key lock on" on the ID page, not "pitched".
- Last test (found of 200, and tracks left out that matched, of 147): club 56 (0), room and phone 79 (0), pitch +4% 137 (0), pitch +/-6% 140 (1), crowd noise 169 (1), clean 197 (2). With key lock on: tempo within +/-6% 148 (0), club 60 (0); without the key-lock search they were 93 and 31. Before the loud-room changes: club 18, room and phone 56, pitch +4% 92, crowd noise 144, clean 193 (3). Never the wrong track for a track in the catalog. The matches of tracks left out are a remix matched to its original and one track that shares material with another on the label.

After a change to the logo, draw the app icon, splash image and favicon again (then run `npx expo prebuild --platform ios`):

```bash
node scripts/make-icons.mjs
```

The `scripts/` folder is left out of the app's type-check (`tsconfig.json`), because it uses Node APIs.

## Code map

- `App.tsx` - loads the Archivo font, then shows the welcome and sign-in flow, or the app for the signed-in account.
- `src/Shell.tsx` - the app frame: the glow behind each screen, frosted header with the account button, floating tab bar and its icons, page transitions, swipe back, and the toast.
- `src/store.tsx` - all app state and actions: scan (microphone), join, follow, check in, who is on, release, upload, claim, promos, late matches, notifications. Each tab has its own stack of pages here (no navigation library).
- `src/live.ts` - events, artists and labels from Resident Advisor, cached on the phone.
- `src/where.ts` - your location (in memory only), distances, so Nights shows the nights near you.
- `src/data.ts` - demo tracks, the visibility rule (`seen()`), covers of released tracks and date helpers.
- `src/catalog.ts` - the label's released catalog: tracks, releases, artist credits, and loading the fingerprint index. The data is `src/catalog/deathbell.json` and `assets/catalog/deathbell.bin` (`metro.config.js` lets Metro bundle `.bin` files).
- `src/derive.ts` - things worked out from the live data plus what happened on this phone (event tracklists, nights and news from who you follow, suggestions, promo DJs and support).
- `src/auth.ts` - accounts on this phone: sign up, sign in, sign out, the salted password hash, the label profile.
- `src/screens/Auth.tsx` - welcome, sign-up steps and sign-in.
- `src/components/Account.tsx` - the account button and sheet.
- `src/components/Sheet.tsx` - the frosted bottom sheet (account, who is on now).
- `src/rewards.ts` - badges and the early pre-order rank.
- `src/persist.ts` - saves the accounts, the RA cache and each account's state and fingerprints in `Documents/dubplate` on the phone. Audio is never stored.
- `src/notify.ts` - local notifications, and opening the right screen when one is tapped.
- `src/theme.ts` - accent colors, dark surfaces (`C`), fonts, text styles and `tone()` for the second title line.
- `src/screens/Fan.tsx` - Scan, My IDs and the Badges page.
- `src/screens/Nights.tsx` - the Nights tab: city, filters, who you follow and suggestions.
- `src/screens/Events.tsx` - flyers, night rows, the "You're here" card, the lineup sheet, check-in and night pages.
- `src/screens/Pages.tsx` - ID, artist, label and release pages.
- `src/screens/Label.tsx` - Dashboard, Vault, track page, Upload and Plans.
- `src/screens/Promos.tsx` - the promo pool.
- `src/components/Dither.tsx` - the halftone on Scan and the welcome screen (one Skia shader: dots sized by noise, beat rings, the letters ID on a match, NOT TECHNO when it is not).
- `src/components/Glass.tsx` - Liquid Glass behind controls and text (Scan, welcome, the tab bar, the account button), with a frosted fallback before iOS 26, and `TopEdge`, the soft dim under the status bar.
- `src/components/motion.ts` - `useReduceMotion`, the Reduce Motion setting.
- `src/frame.ts` - sizes of the header and tab bar, so a screen can fill the space between them.
- `src/components/RouteMap.tsx` - the scan map by city.
- `src/components/Charts.tsx` - weekly scans and city bars.
- `src/components/ui.tsx` - titles, bullets, buttons (with the press animation), glass and tinted cards, tags, track art and rows.
- `plugins/withoutPush.js` - removes the push permission so a free Apple ID can sign the app.
- `src/components/Logo.tsx` - the logo, a dot sphere.
- `scripts/make-icons.mjs` - draws the app icon, splash image and favicon.
- `scripts/make-catalog.ts` - builds the released catalog from the downloaded audio. `scripts/catalog-test.ts` tests matching on it, `scripts/club-test.ts` in harder clubs, with the reason for each miss. `scripts/club.ts` holds the club effects the tests use (noise, room, phone mic, pitch with key lock off and on).
- `scripts/install-iphone.sh` - builds, signs and installs the Release app on your iPhone.
- `src/audio/` - microphone capture (it keeps the last 12 s for Shazam), file upload, the vault index on the phone, and demo playback. `shazam.ts` asks Shazam when our engine finds nothing, and Apple's sound classifier (`classifySound`). `techno.ts` decides whether a scan with no match was techno at all.
- `src/jokes.ts` - what NOT TECHNO says, per thing heard (talking, rap, singing, guitars, acoustic instruments).
- `modules/dubplate-shazam/` - the native ShazamKit module (Swift). It takes 16-bit PCM as base64, makes a signature and returns Shazam's match. `classify` runs Apple's sound classifier on the same audio.
- `scripts/techno-test.ts` and `scripts/classify.swift` - the test for the not-techno check, on the Mac.
- `scripts/spotify-links.ts` - finds the catalog's releases and tracks on Spotify (on the Mac, with the keys in `../keys/`) and writes `src/catalog/spotify.json`.
- `src/engine/` - the fingerprint engine, in plain TypeScript:
  - `decode.ts` reads WAV and AIFF and resamples to 8 kHz.
  - `fingerprint.ts` makes a spectrogram (FFT 1024, hop 256), picks peaks and pairs them into hashes (landmarks).
  - `matcher.ts` looks up hashes and checks that they line up in time, trying pitches up to +/-8%, with key lock off and on. One query searches the vault (demo tracks and uploads) and the released catalog together.
  - `catalog.ts` is the compact, read-only index for the released catalog: hashes in buckets, 4 bytes per hash, loaded straight into typed arrays.
  - `synth.ts` and `demos.ts` make the demo tracks. `demoPrints.ts` holds their fingerprints.

## Not done yet

- No backend. Accounts work only on the phone they were made on, with no email check or password reset. Each phone has its own vault, fans and lists.
- Resident Advisor data is read without permission from RA. It needs a proper agreement or another source before launch.
- Notifications are local, so a release alert only reaches this phone.
- The released catalog was fingerprinted from Bandcamp's public 128 kbps streams. The label's masters would do a little better. New releases need `make-catalog.ts` run again and a new app build; a real backend would keep the catalog on a server.
- In a loud room with a pitched track (the "club" test) about a quarter of scans find the track, three times more than before but still low.
- The fingerprint engine is our own. In the lab bake-off (Dec 2026, `../reports/Bake-off results.md`) it found 69% of the clips, Panako 49%, and Panako found nothing in any reverb. ACRCloud is not tested yet. CDJ key lock at +/-8% (tempo changed, key kept) was our weakest case, 30-48% found; with the key-lock search (Dec 2026) it is 92-95%, and 80% of all clips are found.
- Shazam answers only with a paid Apple Developer account (see "Shazam and Spotify"). Direct Spotify links cover 90 of 105 releases (Dec 21 2026); the rest and Shazam matches link to a Spotify search.
- With a free Apple ID, the iPhone install lasts 7 days. TestFlight or the App Store need a paid Apple Developer account.
