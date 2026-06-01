// Android — Jetpack Compose segmented buttons via @expo/ui.
// No <Host> wrapper needed for these Compose components; children are plain RN Text.
import { SegmentedButton, SingleChoiceSegmentedButtonRow } from "@expo/ui/jetpack-compose";
import { Text } from "react-native";
import type { ThemePref, ThemeToggleProps } from "./theme-toggle";

const OPTIONS: { value: ThemePref; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

export function ThemeToggleAndroid({ pref, setPref }: ThemeToggleProps) {
  return (
    <SingleChoiceSegmentedButtonRow>
      {OPTIONS.map((o) => (
        <SegmentedButton
          key={o.value}
          selected={pref === o.value}
          onClick={() => setPref(o.value)}
        >
          <Text>{o.label}</Text>
        </SegmentedButton>
      ))}
    </SingleChoiceSegmentedButtonRow>
  );
}
