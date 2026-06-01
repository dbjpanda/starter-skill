# examples/ — copy-ready template files

These are the **canonical, no-CLI, easy-to-get-wrong** files for the starter,
shown as a coherent end-to-end **"tasks"** slice across all three packages. The
`references/` files explain the *why*; these are the literal *what* — copy a file,
then rename `tasks`/`@app` to your project's names.

> ⚠️ These are **templates**, not a verified runnable app. Always create each
> package with its CLI first (`bun init`, `bunx convex dev --once`,
> `bunx create-vite`, `bunx create-expo-app`), then drop these files in. Versions
> are intentionally omitted where a CLI should pin them (`expo install`, etc.).

## Map

```
examples/
├── root/                         # workspace glue
│   ├── package.json              # workspaces + dev scripts (concurrently)
│   ├── bunfig.toml
│   └── tsconfig.base.json
├── backend/                      # @app/backend (Convex)
│   ├── convex.json
│   ├── convex.config.ts          # Convex Components via app.use(...)
│   ├── schema.ts                 # ...authTables + per-feature tables
│   ├── auth.ts  auth.config.ts  http.ts        # Convex Auth (Password)
│   └── features/tasks/{schema,queries,mutations}.ts
├── web/                          # @app/web (Vite + TanStack + Base UI)
│   ├── vite.config.ts
│   ├── lib/convex.tsx            # ★ TanStack↔Convex bridge + useApp* wrappers
│   ├── lib/auth.ts  lib/utils.ts
│   └── components/ui/button.tsx  # ★ Base UI pattern (render, not asChild)
└── mobile/                       # @app/mobile (Expo SDK 56)
    ├── app.json  metro.config.js  babel.config.js
    ├── lib/convex.tsx            # ★ MMKV persist + SecureStore auth adapter
    ├── routes/(app)/(tabs)/_layout.tsx   # ★ NativeTabs
    └── features/theme/theme-toggle*.tsx  # ★ @expo/ui platform split
```

★ = the files most worth copying verbatim; the rest are conventional and a CLI
may already produce a close starting point.
