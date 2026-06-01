// Dispatcher: pick the native control per platform. The .ios.native.tsx /
// .android.native.tsx files are picked up by Metro's platform-extension resolution.
import { Platform, View } from "react-native";
import { ThemeToggleIOS } from "./theme-toggle.ios.native";
import { ThemeToggleAndroid } from "./theme-toggle.android.native";

export type ThemePref = "light" | "dark" | "system";
export type ThemeToggleProps = { pref: ThemePref; setPref: (p: ThemePref) => void };

export function ThemeToggle(props: ThemeToggleProps) {
  if (Platform.OS === "ios") return <ThemeToggleIOS {...props} />;
  if (Platform.OS === "android") return <ThemeToggleAndroid {...props} />;
  return <View />; // web/other — render your NativeWind fallback here
}
