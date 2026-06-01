# starter-skill

A Claude Code skill (packaged as a marketplace plugin) that scaffolds a
**production-shaped Convex full-stack starter**:

- **Bun-workspace monorepo** with three packages sharing one backend
- **`packages/backend`** — Convex functions, schema, Convex Auth, components
- **`packages/web`** — React 19 + Vite + TanStack Router + TanStack Query +
  shadcn UI on **Base UI** + Tailwind v4
- **`packages/mobile`** — Expo SDK 56 + expo-router **NativeTabs** + **`@expo/ui`**
  (SwiftUI / Jetpack Compose) + NativeWind
- **Convex Auth** (Password) wired on **both** web and mobile (SecureStore on
  device)

The skill is **CLI-first** (drives `bun`, `convex`, `create-expo-app`, `expo
install`, `shadcn`), starts on a **local Convex deployment**, and **pulls the
relevant Convex/Expo/shadcn marketplace skills** before scaffolding.

## Install

From Claude Code:

```
/plugin marketplace add dbjpanda/starter-skill
/plugin install starter-skill@starter-skill
```

(Or add this repo as a marketplace and install the `starter-skill` plugin, which
ships a single skill — also named **`starter-skill`**.)

## Use

Just ask Claude to start a project, e.g.:

> "Spin up a new web + mobile app on Convex."
> "Bootstrap a Bun monorepo with a TanStack web app and an Expo native app."

The `starter-skill` triggers, confirms scope (backend / web / mobile), pulls the
supporting skills, and scaffolds each layer in order.

## Layout

```
starter-skill/
├── .claude-plugin/
│   ├── marketplace.json
│   └── plugin.json
└── skills/
    └── starter-skill/
        ├── SKILL.md                       # umbrella orchestrator
        └── references/
            ├── 01-monorepo.md             # Bun workspaces, root scripts, exports map
            ├── 02-backend-convex.md       # convex dev --once, schema/functions, components
            ├── 03-auth.md                 # Convex Auth on web + mobile (SecureStore)
            ├── 04-web-tanstack.md         # TanStack Router + Query ↔ Convex bridge
            ├── 05-web-components-baseui.md # Base UI shadcn (render, not asChild), Tailwind v4
            ├── 06-mobile-expo.md          # Expo 56, NativeTabs, @expo/ui, NativeWind, MMKV
            └── 07-cli-and-skills.md       # CLI cheatsheet, supporting skills, gotchas
```

Modeled on real production apps (a TanStack/Convex web platform and an Expo SDK
56/Convex native app) so the patterns are battle-tested, not invented.
