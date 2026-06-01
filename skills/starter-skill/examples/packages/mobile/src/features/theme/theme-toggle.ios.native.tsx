// iOS — a real SwiftUI segmented Picker via @expo/ui.
// The <Host> wrapper is the required bridge that lets the SwiftUI view participate
// in RN layout; selection binding is done with the tag() modifier on each child.
import { Host, Picker, Text } from "@expo/ui/swift-ui";
import { pickerStyle, tag } from "@expo/ui/swift-ui/modifiers";
import type { ThemePref, ThemeToggleProps } from "./theme-toggle";

const OPTIONS: { value: ThemePref; label: string }[] = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "system", label: "System" },
];

export function ThemeToggleIOS({ pref, setPref }: ThemeToggleProps) {
  return (
    <Host matchContents>
      <Picker
        selection={pref}
        onSelectionChange={(next) => next && setPref(next as ThemePref)}
        modifiers={[pickerStyle("segmented")]}
      >
        {OPTIONS.map((o) => (
          <Text key={o.value} modifiers={[tag(o.value)]}>
            {o.label}
          </Text>
        ))}
      </Picker>
    </Host>
  );
}
