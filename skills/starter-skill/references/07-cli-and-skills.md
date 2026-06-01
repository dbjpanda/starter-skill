# 07 — CLI cheatsheet, supporting skills, and gotchas

Everything in one place. **Reach for a CLI before hand-writing** — it pins
compatible versions and writes the config the framework expects.

## Supporting skills to pull from the marketplace

Install/invoke these at the relevant phase instead of duplicating their
knowledge. Use `/plugin` to browse a marketplace, or the **`find-skills`** skill
to discover anything missing (e.g. a Bun or TanStack skill).

| Phase | Skill(s) |
| --- | --- |
| Backend create + env | `convex-quickstart` |
| Auth | `convex-setup-auth` |
| New Convex component | `convex-create-component` |
| Schema change / backfill | `convex-migration-helper` |
| Slow queries / OCC | `convex-performance-audit` |
| Mobile UI / tabs | `expo:building-native-ui` (centerpiece) |
| `@expo/ui` iOS | `expo:expo-ui-swift-ui` |
| `@expo/ui` Android | `expo:expo-ui-jetpack-compose` |
| NativeWind | `expo:expo-tailwind-setup` |
| Data fetching in RN | `expo:native-data-fetching` |
| Dev client / device builds | `expo:expo-dev-client` |
| Ship the app | `expo:expo-deployment`, `expo:eas-update-insights` |
| SDK upgrades | `expo:upgrading-expo` |
| Web UI components | `vercel:shadcn` |

## Bun

```bash
bun install                              # install all workspaces — run from repo ROOT
cd packages/web && bun add <pkg>         # add a dep to one package (see note)
cd packages/web && bun add -d <pkg>      # dev dep
cd packages/web && bun add '@app/backend@workspace:*'   # quote the * in zsh
# run scripts from the ROOT via filters:
bun run dev                              # web + convex together (concurrently)
bun run dev:web                          # vite only
bun run dev:convex                       # convex watcher only
bun run dev:mobile                       # expo start
bun run typecheck                        # tsc across all packages
```

Two bun gotchas verified during a real scaffold:
- **`bun add … --filter <ws>` does NOT work** in bun 1.3.x — it 404s on the
  workspace name or silently writes the dep into the **root** `package.json`
  instead of the target. Add deps by `cd`-ing into the package. (`bun install`
  with no args is still fine — and required — from the root.)
- **Quote `workspace:*` in zsh** (`'@app/backend@workspace:*'`) or the shell
  globs the `*` and the command aborts before bun runs.

For the Expo package specifically, prefer `bunx expo install <pkg>` over
`bun add` so native module versions stay SDK-compatible.

## Convex (from `packages/backend`)

```bash
# LOCAL FIRST — anonymous local deployment, no login, fast feedback:
CONVEX_AGENT_MODE=anonymous bunx convex dev --once     # provision + push + typecheck + validate
bun run dev                                            # = convex dev (watcher)

bunx @convex-dev/auth                                  # mint auth keys (needs a deployment first)
bunx convex env set KEY value                          # secrets live on the deployment, not .env
bunx convex env list
bunx convex dashboard                                  # open the dashboard

# Graduate to cloud when sharing/shipping:
bunx convex dev                                        # interactive: create cloud dev deployment
bunx convex deploy                                     # deploy to prod
```

## Web (create + UI)

```bash
bunx create-vite@latest web -- --template react-ts     # scaffold web
# Base UI components: copy from a Base UI reference or hand-port shadcn → Base UI.
# Do NOT `shadcn add` blindly (emits Radix `asChild`, breaks `render={...}`).
bunx shadcn@latest add <component>                      # only as a Radix DRAFT to convert
```

## Mobile (create + native modules)

```bash
bunx create-expo-app@latest mobile --template blank-typescript
bunx expo install <native-pkg>                          # ALWAYS for native modules (SDK-matched)
bunx expo start                                         # dev server
bunx expo run:ios | run:android                         # dev client (needed for NativeTabs/@expo/ui)
bunx expo prebuild                                       # regenerate native dirs after config changes
bunx @react-native-reusables/cli@latest add <component>  # RN UI primitives
```

## Golden rules (the gotchas that bite)

1. **`_generated/` is codegen** — gitignored, never hand-edited; shared via the
   backend `exports` map. Re-run `convex dev --once` to regenerate after edits.
2. **Auth on every public Convex function** — `getAuthUserId(ctx)` first;
   queries return empty when logged out, mutations throw. User-owned tables have
   `userId` + a `by_user` index; query through indexes, not `.filter()`.
3. **Web = Base UI** — compose with `render={<X/>}`, never `asChild`. Blind
   `shadcn add` overwrites with Radix and breaks call sites.
4. **Mobile = real native tabs** — `NativeTabs` with `sf`/`md` dual icons + a
   web `<Tabs>` fallback. Cross-tab screens are modal siblings, not hidden tabs.
   `@expo/ui` needs a dev client (not Expo Go).
5. **A clean build ≠ working auth.** `convex/auth.ts` compiles with
   `providers: []`. Always verify a real sign-up → authed query → sign-out round
   trip on each client.
6. **Local-first Convex.** Start anonymous/local; only create a cloud deployment
   when you need to share or ship. Explain the trade-off to the user.
7. **Reanimated worklets plugin goes LAST** in `babel.config.js`.
8. **`expo install`, not `bun add`,** for native modules — keeps versions
   SDK-compatible.

## Suggested CLAUDE.md for the generated project

Drop a short CLAUDE.md at the new repo root so future sessions stay consistent:

```md
# <Project>
Bun monorepo: packages/backend (Convex), packages/web (TanStack), packages/mobile (Expo SDK 56).
Read this file first, then docs/<relevant>.md.

## Commands (run from ROOT)
bun install · bun dev · bun dev:web · bun dev:mobile · bun dev:convex · bun typecheck
Convex (packages/backend): CONVEX_AGENT_MODE=anonymous bunx convex dev --once

## Conventions
- Web UI is @base-ui/react — use render={...}, NOT asChild. Don't `shadcn add` blindly.
- Mobile tabs are NativeTabs (expo-router/unstable-native-tabs) with sf/md icons.
- Every public Convex fn calls getAuthUserId(ctx); user tables have userId + by_user index.
- Data access via useAppQuery/useAppMutation/useAppAction wrappers, not raw hooks.
- Never edit packages/backend/src/_generated (codegen). Secrets via `bunx convex env set`.
```
