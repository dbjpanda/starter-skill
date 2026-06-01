module.exports = function (api) {
  api.cache(true);
  return {
    presets: [["babel-preset-expo"], "nativewind/babel"],
    // react-native-worklets/plugin MUST be last (Reanimated 4 requirement).
    plugins: ["react-native-worklets/plugin"],
  };
};
