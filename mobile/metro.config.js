// Metro, as Expo sets it up, plus .bin files as assets: the released catalog's fingerprint index
// (assets/catalog/deathbell.bin) ships with the app and is read with expo-asset.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push('bin');

module.exports = config;
