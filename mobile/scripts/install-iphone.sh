#!/bin/bash
# Builds the Release app, signs it with your free Apple ID (Personal Team) and installs it on the iPhone
# connected to this Mac. Run it again every 7 days, when the free signing runs out. Your data on the phone stays.
#
# Run from mobile/:  bash scripts/install-iphone.sh
#
# Needs, once: your Apple ID in Xcode > Settings > Accounts, the iPhone connected and trusted,
# and Developer Mode on (iPhone Settings > Privacy & Security > Developer Mode).
set -euo pipefail
cd "$(dirname "$0")/.."

TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

# The connected iPhone, with Developer Mode on.
xcrun devicectl list devices --json-output "$TMP/devices.json" >/dev/null 2>&1
UDID=$(node -e '
  const d = require(process.argv[1]).result.devices.filter((x) => x.hardwareProperties?.reality === "physical" && x.hardwareProperties?.platform === "iOS");
  // The connection goes idle when unused, so a cable or Wi-Fi link (transportType) is enough.
  const on = d.find((x) => x.connectionProperties?.pairingState === "paired" && x.connectionProperties?.transportType);
  if (!on) { console.error(d.length ? "Your iPhone is not connected. Plug it in and unlock it." : "No iPhone found. Plug it in, unlock it and tap Trust."); process.exit(1); }
  if (on.deviceProperties?.developerModeStatus !== "enabled") { console.error("Turn on Developer Mode: iPhone Settings > Privacy & Security > Developer Mode."); process.exit(1); }
  console.log(on.hardwareProperties.udid);
' "$TMP/devices.json")

# Your Personal Team from Xcode, unless TEAM is set.
TEAM=${TEAM:-$(plutil -p ~/Library/Preferences/com.apple.dt.Xcode.plist | grep -m1 '"teamID"' | sed -E 's/.*=> "([^"]+)".*/\1/' || true)}
if [ -z "$TEAM" ]; then
  echo "No Apple ID team in Xcode. Add your Apple ID in Xcode > Settings > Accounts." >&2
  exit 1
fi

echo "Building for your iPhone (team $TEAM). The first build takes a few minutes."
cd ios
xcodebuild -workspace Dubplate.xcworkspace -scheme Dubplate -configuration Release \
  -destination "id=$UDID" -derivedDataPath ../build/device \
  DEVELOPMENT_TEAM="$TEAM" CODE_SIGN_STYLE=Automatic \
  -allowProvisioningUpdates -allowProvisioningDeviceRegistration \
  COMPILER_INDEX_STORE_ENABLE=NO COCOAPODS_PARALLEL_CODE_SIGN=true \
  build > "$TMP/build.log" 2>&1 || { grep -E "error:" "$TMP/build.log" | head -20 >&2; echo "Build failed." >&2; exit 1; }
cd ..

APP=build/device/Build/Products/Release-iphoneos/Dubplate.app
BUNDLE=$(/usr/libexec/PlistBuddy -c "Print :CFBundleIdentifier" "$APP/Info.plist")
echo "Installing on your iPhone."
xcrun devicectl device install app --device "$UDID" "$APP" > /dev/null
if xcrun devicectl device process launch --device "$UDID" "$BUNDLE" > /dev/null 2>&1; then
  echo "Done. Dubplate is open on your iPhone."
else
  echo "Installed. The first time, trust the app on the iPhone:"
  echo "Settings > General > VPN & Device Management > your Apple ID > Trust."
fi
