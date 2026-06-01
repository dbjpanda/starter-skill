# 06 — Mobile app (Expo SDK 56 + NativeTabs + @expo/ui + Convex)

`packages/mobile` is an Expo SDK 56 app that feels native because it uses **real
native tabs** (`NativeTabs`) and **`@expo/ui`** (SwiftUI / Jetpack Compose) for
inherently-native surfaces, with NativeWind for everything else. It talks to the
same Convex backend with the same TanStack bridge as web, plus SecureStore auth.

> Invoke the `expo:building-native-ui` skill at this phase — it's the canonical
> reference for NativeTabs, navigation, and styling. Also pull
> `expo:expo-ui-swift-ui`, `expo:expo-ui-jetpack-compose`,
> `expo:expo-tailwind-setup`, and `expo:native-data-fetching`. This file is the
> Convex-integration + project-shape layer on top of those.

## Scaffold (CLI) — let the tools pin SDK-compatible versions

```bash
cd packages
bunx create-expo-app@latest mobile --template blank-typescript
cd mobile
# native modules — ALWAYS via `expo install` so versions match the SDK:
bunx expo install expo-router expo-secure-store expo-constants expo-linking expo-status-bar \
                  react-native-reanimated react-native-worklets react-native-gesture-handler \
                  react-native-safe-area-context react-native-screens react-native-mmkv
bunx expo install @expo/ui
# data + auth (plain bun add is fine for non-native JS deps; quote the workspace * in zsh):
bun add convex @convex-dev/auth @convex-dev/react-query @tanstack/react-query \
        @tanstack/react-query-persist-client '@app/backend@workspace:*'
# UI: NativeWind + React Native Reusables
bunx expo install nativewind tailwindcss react-native-reanimated
bun add -d prettier-plugin-tailwindcss
```

> Don't hardcode versions from this doc — `expo install` resolves the right ones
> for whatever SDK 56 patch is current. The key packages to expect: `expo` (SDK
> 56), `expo-router`, `@expo/ui`, `expo-secure-store`, `react-native-reanimated`
> v4 + `react-native-worklets`, `react-native-mmkv`, `nativewind` v4,
> `@convex-dev/auth`, `@convex-dev/react-query`.

## `app.json` — the config that enables native feel

```jsonc
{
  "expo": {
    "scheme": "myapp",
    "userInterfaceStyle": "automatic",
    "experiments": { "typedRoutes": true, "reactCompiler": true },
    "plugins": [
      ["expo-router", { "root": "./src/routes" }],   // relocate the routes dir
      "expo-splash-screen",
      "expo-secure-store",
      ["expo-build-properties", { "ios": { "deploymentTarget": "17.0" } }],
      "expo-font"
    ]
  }
}
```

- `typedRoutes: true` gives compile-time-checked `<Link href>` and `router.push`.
- `["expo-router", { "root": "./src/routes" }]` is the reference convention —
  the app tree lives in `src/routes/`, not `app/`. Omit it if you prefer the
  default `app/` dir.
- iOS `deploymentTarget: "17.0"`+ is needed for the newest native tab/glass
  behaviors.

## Metro + Babel (workspace + NativeWind + Reanimated)

```js
// metro.config.js — watch BOTH node_modules roots (hoisted monorepo) + NativeWind
const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");
const path = require("node:path");

const projectRoot = __dirname;
const workspaceRoot = path.resolve(projectRoot, "../..");
const config = getDefaultConfig(projectRoot);
config.watchFolders = [...(config.watchFolders ?? []), workspaceRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(workspaceRoot, "node_modules"),
];
module.exports = withNativeWind(config, { input: "./global.css", inlineRem: 16 });
```

```js
// babel.config.js — worklets plugin MUST be last (Reanimated 4 requirement)
module.exports = function (api) {
  api.cache(true);
  return {
    presets: [["babel-preset-expo"], "nativewind/babel"],
    plugins: ["react-native-worklets/plugin"],
  };
};
```

`inlineRem: 16` is required because React Native has no DOM font-size to resolve
`rem` against. Create `global.css` with `@tailwind base/components/utilities`
and a `tailwind.config.js` with `darkMode: "class"` and `content` globbing
`./src/**/*.{ts,tsx}`.

## Convex client + auth (MMKV-persisted) — `src/lib/convex.tsx`

Same bridge as web, with two RN swaps: `EXPO_PUBLIC_CONVEX_URL` for the URL,
**MMKV** instead of IndexedDB for the persister, and the SecureStore `storage`
adapter on `ConvexAuthProvider` (full auth detail in `03-auth.md`).

```tsx
import { ConvexReactClient } from "convex/react";
import { ConvexQueryClient, convexQuery, useConvexMutation } from "@convex-dev/react-query";
import { ConvexAuthProvider } from "@convex-dev/auth/react";
import {
  QueryClient, useQuery, useMutation,
  type UseQueryOptions, type UseMutationOptions,
} from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { createMMKV } from "react-native-mmkv"; // v4: MMKV is a type; construct via createMMKV
import * as SecureStore from "expo-secure-store";
import type { FunctionReference } from "convex/server";

const convexUrl = process.env.EXPO_PUBLIC_CONVEX_URL;
if (!convexUrl) throw new Error("Missing EXPO_PUBLIC_CONVEX_URL — copy .env.example to .env.local.");

const convex = new ConvexReactClient(convexUrl, { unsavedChangesWarning: false });
const convexQueryClient = new ConvexQueryClient(convex);
const queryClient = new QueryClient({
  defaultOptions: { queries: {
    queryKeyHashFn: convexQueryClient.hashFn(),
    queryFn: convexQueryClient.queryFn(),
    gcTime: 1000 * 60 * 60 * 24,
    refetchOnWindowFocus: false, refetchOnReconnect: false,
  }},
});
convexQueryClient.connect(queryClient);

const mmkv = createMMKV({ id: "tanstack-query" });
const persister = {
  persistClient: async (c: unknown) => mmkv.set("client", JSON.stringify(c)),
  restoreClient: async () => { const v = mmkv.getString("client"); return v ? JSON.parse(v) : undefined; },
  removeClient: async () => { mmkv.remove("client"); }, // v4: .remove() (returns boolean — discard it)
};
const persistOptions = { persister, maxAge: 1000 * 60 * 60 * 24, buster: "v1" };

const secureStorage = {
  getItem: (k: string) => SecureStore.getItemAsync(k),
  setItem: (k: string, v: string) => SecureStore.setItemAsync(k, v),
  removeItem: (k: string) => SecureStore.deleteItemAsync(k),
};

export function AppConvexProvider({ children }: { children: React.ReactNode }) {
  return (
    <ConvexAuthProvider client={convex} storage={secureStorage}>
      <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
        {children}
      </PersistQueryClientProvider>
    </ConvexAuthProvider>
  );
}

// Same typed wrappers as web (see 04-web-tanstack.md for the why behind `enabled`):
type AppQueryOptions<T> = Omit<UseQueryOptions<T, Error>, "queryKey" | "queryFn" | "enabled"> & {
  enabled?: boolean;
};
export function useAppQuery<Query extends FunctionReference<"query">>(
  query: Query, args: Query["_args"] | "skip", options?: AppQueryOptions<Query["_returnType"]>,
) {
  const skipped = args === "skip";
  const enabled = skipped ? false : (options?.enabled ?? true);
  return useQuery({
    ...(options as Record<string, unknown>),
    ...convexQuery(query, skipped ? ({} as Query["_args"]) : args),
    enabled,
  });
}
export function useAppMutation<Mutation extends FunctionReference<"mutation">>(
  mutation: Mutation, options?: UseMutationOptions<Mutation["_returnType"], Error, Mutation["_args"]>,
) {
  const mutate = useConvexMutation(mutation);
  return useMutation({ mutationFn: (args: Mutation["_args"]) => mutate(args), ...options });
}
```

Set the URL: copy `packages/backend/.env.local`'s `CONVEX_URL` into
`packages/mobile/.env.local` as `EXPO_PUBLIC_CONVEX_URL=...`. Only `EXPO_PUBLIC_*`
vars are bundled into the client.

## Route tree

```
src/routes/
├── _layout.tsx                 # root: fonts + theme + AppConvexProvider + Stack
├── (auth)/_layout.tsx          # redirect OUT if authenticated
├── (auth)/login.tsx · signup.tsx
├── (app)/_layout.tsx           # auth GATE (see 03-auth.md) + Stack(tabs + modals)
├── (app)/(tabs)/_layout.tsx    # ★ NATIVE TABS
├── (app)/(tabs)/home/_layout.tsx · index.tsx
├── (app)/(tabs)/tasks/_layout.tsx · index.tsx
└── (app)/settings.tsx          # modal sibling of (tabs)
```

Root layout wires providers and the `Stack`:

```tsx
// src/routes/_layout.tsx
import { Stack } from "expo-router";
import { AppConvexProvider } from "@/lib/convex";
import { StatusBar } from "expo-status-bar";

export default function RootLayout() {
  return (
    <AppConvexProvider>
      <StatusBar style="auto" />
      <Stack screenOptions={{ headerShown: false }} />
    </AppConvexProvider>
  );
}
```

## ★ NATIVE TABS — the native-feel centerpiece

Use `NativeTabs` from `expo-router/unstable-native-tabs`. On iOS 26+ it renders
Apple's Liquid-Glass `UITabBar`; on Android it maps to Material 3
`NavigationBar`. Provide a `Platform.OS === "web"` fallback to JS `<Tabs>`. Icons
use **dual props**: `sf` (iOS SF Symbol) + `md` (Android Material icon).

```tsx
// src/routes/(app)/(tabs)/_layout.tsx
import { Tabs } from "expo-router";
import { NativeTabs } from "expo-router/unstable-native-tabs";
import { Platform } from "react-native";

const TINT = "#facc15";

export default function TabsLayout() {
  if (Platform.OS === "web") {
    return <Tabs screenOptions={{ tabBarActiveTintColor: TINT }} />;   // JS fallback
  }
  return (
    <NativeTabs tintColor={TINT} labelVisibilityMode="labeled">
      <NativeTabs.Trigger name="home">
        <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="house.fill" md="home" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="tasks">
        <NativeTabs.Trigger.Label>Tasks</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="checklist" md="checklist" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
```

Native-feel gotchas worth honoring (from the reference app):
- If a `(tabs)/index.tsx` exists, hide it from the bar with
  `<NativeTabs.Trigger name="index" hidden>` so it doesn't show up as a tab.
- **Don't** route to a hidden trigger across tabs on Android — it's unreliable
  and causes active-tab flicker. Make cross-cutting screens (settings,
  notifications) **modal siblings of `(tabs)`** instead:
  `<Stack.Screen name="settings" options={{ presentation: "modal" }} />`.
- Each tab's `_layout.tsx` is a one-liner re-exporting a shared native `Stack`
  so per-tab headers/transitions are OS-rendered:
  ```tsx
  // (tabs)/home/_layout.tsx
  export { TabStack as default } from "@/components/layout/tab-stack";
  ```
  In `tab-stack.tsx`, set `headerTitle: () => <View />` (an empty View, **not**
  `null`) — iOS treats `null` as "use the route filename" and would show "index".
- Don't manually pad screens for the tab bar; NativeTabs auto-handles safe area
  (SDK 55+). Use `collapsable={false}` on the screen's outer `View` so the
  `ScrollView` is recognized as the first child (enables native scroll-to-top).

## @expo/ui — native components for native surfaces

Use `@expo/ui` where a native control matters (pickers, segmented controls,
bottom sheets); use NativeWind `className` for the rest. The platform split uses
`.ios.native.tsx` / `.android.native.tsx` files behind a `Platform.OS`
dispatcher.

iOS — SwiftUI segmented Picker (note the required `<Host>` bridge + `modifiers`):

```tsx
// src/features/theme/theme-toggle.ios.native.tsx
import { Host, Picker, Text } from "@expo/ui/swift-ui";
import { pickerStyle, tag } from "@expo/ui/swift-ui/modifiers";

export function ThemeToggleIOS({ pref, setPref }: Props) {
  return (
    <Host matchContents>
      <Picker selection={pref} onSelectionChange={(n) => n && setPref(n)} modifiers={[pickerStyle("segmented")]}>
        {OPTIONS.map((o) => <Text key={o.value} modifiers={[tag(o.value)]}>{o.label}</Text>)}
      </Picker>
    </Host>
  );
}
```

Android — Jetpack Compose segmented buttons:

```tsx
// src/features/theme/theme-toggle.android.native.tsx
import { SegmentedButton, SingleChoiceSegmentedButtonRow } from "@expo/ui/jetpack-compose";
import { Text } from "react-native";

export function ThemeToggleAndroid({ pref, setPref }: Props) {
  return (
    <SingleChoiceSegmentedButtonRow>
      {OPTIONS.map((o) => (
        <SegmentedButton key={o.value} selected={pref === o.value} onClick={() => setPref(o.value)}>
          <Text>{o.label}</Text>
        </SegmentedButton>
      ))}
    </SingleChoiceSegmentedButtonRow>
  );
}
```

Dispatcher:

```tsx
// src/features/theme/theme-toggle.tsx
import { Platform, View } from "react-native";
import { ThemeToggleIOS } from "./theme-toggle.ios.native";
import { ThemeToggleAndroid } from "./theme-toggle.android.native";
export function ThemeToggle(props: Props) {
  if (Platform.OS === "ios") return <ThemeToggleIOS {...props} />;
  if (Platform.OS === "android") return <ThemeToggleAndroid {...props} />;
  return <View />;
}
```

Bottom sheet (`@expo/ui/community/bottom-sheet`) → SwiftUI sheet on iOS,
Material 3 `ModalBottomSheet` on Android:

```tsx
import { BottomSheetModal, BottomSheetView } from "@expo/ui/community/bottom-sheet";
<BottomSheetModal ref={ref} snapPoints={["60%", "90%"]} enablePanDownToClose>
  <BottomSheetView>{/* NativeWind-styled rows */}</BottomSheetView>
</BottomSheetModal>
```

## Using Convex in a screen

```tsx
// src/routes/(app)/(tabs)/tasks/index.tsx
import { api } from "@app/backend/_generated/api";
import { useAppQuery, useAppMutation } from "@/lib/convex";

export default function TasksScreen() {
  const { data: tasks = [] } = useAppQuery(api.features.tasks.queries.list, {});
  const create = useAppMutation(api.features.tasks.mutations.create);
  // create.mutate({ title })
}
```

## Push notifications (optional)

Register the Expo push token on launch and send it to the backend's
`registerPushToken` (from `02-backend-convex.md`):

```tsx
import * as Notifications from "expo-notifications";
const { status } = await Notifications.requestPermissionsAsync();
if (status === "granted") {
  const token = (await Notifications.getExpoPushTokenAsync()).data;
  register.mutate({ expoPushToken: token, platform: Platform.OS === "ios" ? "ios" : "android" });
}
```

## Run it

```bash
bun run dev:mobile             # = cd packages/mobile && bunx expo start
# NativeTabs + @expo/ui need a dev client (not Expo Go):
cd packages/mobile && bunx expo run:ios      # or run:android
bunx expo prebuild             # when you add native config/plugins
```

→ Next: `07-cli-and-skills.md`
