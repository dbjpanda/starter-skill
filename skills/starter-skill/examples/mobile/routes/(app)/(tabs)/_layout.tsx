// REAL native tabs. On iOS 26+ this renders Apple's Liquid-Glass UITabBar; on
// Android, Material 3 NavigationBar. Web falls back to JS <Tabs>.
import { Tabs } from "expo-router";
import { NativeTabs } from "expo-router/unstable-native-tabs";
import { Platform } from "react-native";

const TINT = "#facc15";

export default function TabsLayout() {
  if (Platform.OS === "web") {
    return <Tabs screenOptions={{ tabBarActiveTintColor: TINT }} />;
  }

  return (
    <NativeTabs tintColor={TINT} labelVisibilityMode="labeled">
      {/* If a (tabs)/index.tsx exists, hide it from the bar: */}
      {/* <NativeTabs.Trigger name="index" hidden /> */}
      <NativeTabs.Trigger name="home">
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        {/* Dual icons: sf = iOS SF Symbol, md = Android Material icon */}
        <NativeTabs.Trigger.Icon sf="house.fill" md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="tasks">
        <NativeTabs.Trigger.Label>Tasks</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="checklist" md="checklist" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
