// Workspace-aware Metro config + NativeWind.
const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");
const path = require("node:path");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../..");

const config = getDefaultConfig(projectRoot);

// Watch the whole monorepo and resolve from BOTH node_modules roots (hoisted install).
config.watchFolders = [...(config.watchFolders ?? []), workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];

// inlineRem: 16 is required — React Native has no DOM font-size to resolve `rem` against.
module.exports = withNativeWind(config, { input: "./global.css", inlineRem: 16 });
