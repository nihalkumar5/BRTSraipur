const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// macOS writes "._*" AppleDouble files on exFAT/external drives; Metro must not bundle them.
config.resolver.blockList = [/(^|[\/\\])\._[^\/\\]*$/];

module.exports = config;
