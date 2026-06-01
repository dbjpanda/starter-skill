# 04 — Web app (Vite + TanStack Router + TanStack Query ↔ Convex)

`packages/web` is a React 19 SPA: Vite + **file-based TanStack Router** (route
tree is codegen) + **TanStack Query bridged to Convex** via
`@convex-dev/react-query`. Feature code lives under `src/features/<feature>/`.

## Scaffold (CLI)

```bash
cd packages
bunx create-vite@latest web -- --template react-ts
cd web
# router + query + convex bridge:
bun add @tanstack/react-router @tanstack/react-query @tanstack/react-query-persist-client \
        @convex-dev/react-query convex @convex-dev/auth idb-keyval
bun add -d @tanstack/router-plugin @tanstack/react-router-devtools @vitejs/plugin-react
# point web at the shared backend (quote the * so zsh doesn't glob it):
bun add '@app/backend@workspace:*'
```

(Add deps by `cd`-ing into the package, as above — `bun add … --filter @app/web`
misroutes the dep to the root `package.json` in bun 1.3.x. `bun install` with no
args is run from the repo root.)

## Vite + router plugin

```ts
// packages/web/vite.config.ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

export default defineConfig({
  plugins: [
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
      routesDirectory: "./src/routes",
      generatedRouteTree: "./src/routeTree.gen.ts",
      routeFileIgnorePrefix: "-",
      quoteStyle: "double",
      routeToken: "layout",          // a file named layout.tsx = pathless layout route
    }),
    react(),
    tailwindcss(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
      "@features": path.resolve(__dirname, "src/features"),
    },
  },
});
```

`routeToken: "layout"` is the convention that lets `(app)/layout.tsx` be the
shared shell for everything under `(app)/` without adding a URL segment.

## The Convex ↔ TanStack Query bridge (`src/lib/convex.tsx`)

This file is the heart of the web data layer. Convex **queries** flow through
TanStack Query's `convexQuery()` (so you get caching + persistence + Suspense),
while **mutations**/**actions** go through Convex's own hooks wrapped in
`useMutation`. The query cache persists to IndexedDB so a reload is instant.

```tsx
import { ConvexReactClient, useAction } from "convex/react";
import { ConvexQueryClient, convexQuery, useConvexMutation } from "@convex-dev/react-query";
import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { QueryClient, useQuery, useMutation } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { get, set, del } from "idb-keyval";

const convexUrl = import.meta.env.VITE_CONVEX_URL;
if (!convexUrl) throw new Error("Missing VITE_CONVEX_URL — copy it from `bun run dev:convex`.");

const convex = new ConvexReactClient(convexUrl);
const convexQueryClient = new ConvexQueryClient(convex);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryKeyHashFn: convexQueryClient.hashFn(),
      queryFn: convexQueryClient.queryFn(),
      gcTime: 1000 * 60 * 60 * 24,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    },
  },
});
convexQueryClient.connect(queryClient);

// IndexedDB persister (keyed per deployment; bump `buster` to invalidate)
const persister = {
  persistClient: (c: unknown) => set("tanstack-query", c),
  restoreClient: () => get("tanstack-query"),
  removeClient: () => del("tanstack-query"),
};
const persistOptions = { persister, maxAge: 1000 * 60 * 60 * 24, buster: "v1" };

export function AppConvexProvider({ children }: { children: React.ReactNode }) {
  return (
    <ConvexAuthProvider client={convex}>
      <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
        {children}
      </PersistQueryClientProvider>
    </ConvexAuthProvider>
  );
}

// ---- Typed wrappers used everywhere (the app-wide data-access API) ----
// `enabled` is kept a plain boolean on purpose: TanStack's function-form `enabled`
// carries the queryKey generic and conflicts with convexQuery's typed key. Spreading
// `options` as a Record sidesteps that while still typing what callers pass in.
type AppQueryOptions<T> = Omit<UseQueryOptions<T, Error>, "queryKey" | "queryFn" | "enabled"> & {
  enabled?: boolean;
};

export function useAppQuery<Query extends FunctionReference<"query">>(
  query: Query,
  args: Query["_args"] | "skip",
  options?: AppQueryOptions<Query["_returnType"]>,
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
  mutation: Mutation,
  options?: UseMutationOptions<Mutation["_returnType"], Error, Mutation["_args"]>,
) {
  const mutate = useConvexMutation(mutation);
  return useMutation({ mutationFn: (args: Mutation["_args"]) => mutate(args), ...options });
}

export function useAppAction<Action extends FunctionReference<"action">>(
  action: Action,
  options?: UseMutationOptions<Action["_returnType"], Error, Action["_args"]>,
) {
  const run = useAction(action);
  return useMutation({ mutationFn: (args: Action["_args"]) => run(args), ...options });
}
```

> This exact wrapper was type-checked against `@tanstack/react-query@5.100` +
> `@convex-dev/react-query@0.1`. Requires importing the types it uses:
> `import { useQuery, useMutation, type UseQueryOptions, type UseMutationOptions } from "@tanstack/react-query"`
> and `import type { FunctionReference } from "convex/server"`. The full file is in
> `examples/packages/web/src/lib/convex.tsx`.

## Router instantiation (`src/main.tsx`)

```tsx
import { createRouter, RouterProvider } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { AppConvexProvider } from "./lib/convex";

const router = createRouter({ routeTree, defaultPreload: "intent", scrollRestoration: true });
declare module "@tanstack/react-router" {
  interface Register { router: typeof router }
}

createRoot(document.getElementById("root")!).render(
  <AppConvexProvider>
    <RouterProvider router={router} />
  </AppConvexProvider>,
);
```

## Routes — thin files that bind a feature page

```
src/routes/
├── __root.tsx                 # createRootRoute: <Outlet/> + notFound + error
├── (app)/
│   ├── layout.tsx             # auth gate + sidebar shell (see 03-auth.md, 05-…)
│   ├── index.tsx              # dashboard
│   └── tasks/index.tsx
└── (auth)/
    ├── layout.tsx             # centered card; redirects authed users away
    ├── login.tsx
    └── signup.tsx
```

`(app)` and `(auth)` are **route groups** (parentheses → no URL segment). A leaf
route just wires the feature component:

```tsx
// src/routes/(app)/tasks/index.tsx
import { createFileRoute } from "@tanstack/react-router";
import { TasksPage } from "@features/tasks";
export const Route = createFileRoute("/(app)/tasks/")({ component: TasksPage });
```

Validate search params inline when needed:

```tsx
export const Route = createFileRoute("/(app)/tasks/detail")({
  component: TaskDetail,
  validateSearch: (s: Record<string, unknown>) => ({ id: (s.id as string) || undefined }),
});
```

## Feature-based organization

Frontend features mirror backend domains. Each folder owns its page(s) and
re-exports through `index.ts`, so routes import a clean name:

```
src/features/tasks/
├── index.ts            // export { TasksPage } from "./tasks-page";
├── tasks-page.tsx      // list (useAppQuery / useAppMutation)
└── components/…
```

Using the data layer in a page (note the mirrored `api.features.*` path):

```tsx
// src/features/tasks/tasks-page.tsx
import { api } from "@app/backend/_generated/api";
import { useAppQuery, useAppMutation } from "@/lib/convex";
import { toast } from "sonner";

export function TasksPage() {
  const { data: tasks = [], isLoading } = useAppQuery(api.features.tasks.queries.list, {});
  const { mutate: create } = useAppMutation(api.features.tasks.mutations.create, {
    onSuccess: () => toast.success("Created"),
    onError: (e: Error) => toast.error(e.message),
  });
  // ...
}
```

The `"skip"` sentinel: pass `useAppQuery(api.x.y, condition ? args : "skip")` to
conditionally disable a query without violating hook rules.

→ Next: `05-web-components-baseui.md`
