const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// expo-sqlite's web worker imports its bundled wa-sqlite WebAssembly binary.
// Metro treats unknown extensions as source files, which makes the Basalt web
// preview report the binary as a missing module. Keep it as a static asset.
if (!config.resolver.assetExts.includes('wasm')) {
  config.resolver.assetExts.push('wasm');
}
const existing = config.resolver.blockList;
// Keep the separately installed Android tools and build cache out of Metro's scan.
config.resolver.blockList = [
  ...(Array.isArray(existing) ? existing : existing ? [existing] : []),
  /[/\\]\.local-build-tools[/\\]/,
];
module.exports = config;
