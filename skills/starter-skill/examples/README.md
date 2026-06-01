# examples/ — a literal mirror of the target repo

This folder is shaped **exactly like the monorepo the skill scaffolds**, so the
mental model is simply: *"copy `examples/` into your empty repo and rename
`my-app`/`@app`/`tasks`."* Top-level files land at your repo root; everything
under `packages/` is a workspace.

It's a coherent end-to-end **"tasks"** slice covering the canonical,
**no-CLI, easy-to-get-wrong** files. The `references/` files explain the *why*;
these are the literal *what*.

> ⚠️ These are **templates**, not a verified runnable app. Always create each
> package with its CLI first (`bun init` at the root, `bunx convex dev --once`
> in backend, `bunx create-vite` for web, `bunx create-expo-app` for mobile),
> then drop these files in. Versions are intentionally omitted where a CLI should
> pin them (`expo install`, etc.).

## Tree (mirrors your project)

```
examples/                         →  <your repo root>/
├── package.json                  # workspaces + dev scripts (concurrently)
├── bunfig.toml
├── tsconfig.base.json
└── packages/
    ├── backend/                  # @app/backend (Convex)
    │   ├── convex.json           # { "functions": "src/" }
    │   └── src/
    │       ├── convex.config.ts  # Convex Components via app.use(...)
    │       ├── schema.ts         # ...authTables + per-feature tables
    │       ├── auth.ts  auth.config.ts  http.ts      # Convex Auth (Password)
    │       └── features/tasks/{schema,queries,mutations}.ts
    ├── web/                      # @app/web (Vite + TanStack + Base UI)
    │   ├── vite.config.ts
    │   └── src/
    │       ├── lib/convex.tsx    # ★ TanStack↔Convex bridge + useApp* wrappers
    │       ├── lib/auth.ts  lib/utils.ts
    │       └── components/ui/button.tsx   # ★ Base UI pattern (render, not asChild)
    └── mobile/                   # @app/mobile (Expo SDK 56)
        ├── app.json  metro.config.js  babel.config.js
        └── src/
            ├── lib/convex.tsx               # ★ MMKV persist + SecureStore auth adapter
            ├── routes/(app)/(tabs)/_layout.tsx   # ★ NativeTabs
            └── features/theme/theme-toggle*.tsx  # ★ @expo/ui platform split
```

★ = the files most worth copying verbatim; the rest are conventional and a CLI
may already produce a close starting point.
