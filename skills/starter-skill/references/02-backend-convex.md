# 02 — Backend (Convex)

The backend is `packages/backend` (`@app/backend`). It is created and validated
entirely through the Convex CLI — you never hand-write `_generated/`.

> First, if the `convex-quickstart` skill is available, invoke it — it carries
> upstream-current detail on project creation and env wiring. This reference is
> the *monorepo-specific* layer on top.

## Create the local deployment (CLI, local-first)

From `packages/backend`:

```bash
bun add convex
CONVEX_AGENT_MODE=anonymous bunx convex dev --once
```

`--once` provisions an **anonymous local deployment** (no login/team prompts),
writes `CONVEX_DEPLOYMENT` + `CONVEX_URL` to `packages/backend/.env.local`,
generates `src/_generated/`, pushes the code, and **typechecks + validates the
schema** in one shot. Re-run it after every schema/function edit — its output is
your fastest feedback loop. Keep the watcher running during active dev with:

```bash
bun run dev          # = convex dev (from packages/backend), or `bun dev:convex` from root
```

Only graduate to a cloud deployment when sharing/shipping:
`bunx convex dev` (interactive, creates the cloud dev deployment) → later
`bunx convex deploy`. Set secrets on the deployment, never in `.env.local`:
`bunx convex env set SOME_KEY value`.

## File layout

```
packages/backend/
├── convex.json                 # { "functions": "src/" }
├── .env.local                  # CONVEX_DEPLOYMENT, CONVEX_URL  (gitignored)
└── src/
    ├── schema.ts               # defineSchema — composes authTables + per-feature tables
    ├── auth.ts                 # convexAuth({ providers: [...] })   (see 03-auth.md)
    ├── auth.config.ts
    ├── http.ts                 # auth.addHttpRoutes(http)
    ├── convex.config.ts        # app.use(<component>)  — Convex Components
    ├── crons.ts                # optional scheduled jobs
    ├── _generated/             # CODEGEN — gitignored, never edit
    └── features/<domain>/
        ├── schema.ts           # table definition for this domain
        ├── queries.ts
        ├── mutations.ts
        └── actions.ts          # only when you need Node APIs ("use node")
```

Feature-foldering the backend (`features/<domain>/queries.ts`) is what lets the
frontend import a predictable, mirrored API path:
`api.features.<domain>.queries.<fn>`.

## Schema conventions

`schema.ts` spreads Convex Auth's tables and composes per-feature table defs:

```ts
import { defineSchema } from "convex/server";
import { authTables } from "@convex-dev/auth/server";
import { taskTable } from "./features/tasks/schema";

export default defineSchema({
  ...authTables,
  tasks: taskTable,
});
```

Every **user-owned** table carries `userId` and indexes by it — this is the
ownership backbone that makes per-user queries cheap and auth checks trivial:

```ts
// features/tasks/schema.ts
import { defineTable } from "convex/server";
import { v } from "convex/values";

export const taskTable = defineTable({
  userId: v.id("users"),
  title: v.string(),
  status: v.union(v.literal("todo"), v.literal("doing"), v.literal("done")),
})
  .index("by_user", ["userId"])
  .index("by_user_status", ["userId", "status"]);
```

## Function conventions (object form + auth on every public function)

Public functions use the **object form** and call `getAuthUserId(ctx)` first.
Queries return empty when unauthenticated (so the UI can render a logged-out
state without throwing); mutations throw. Always query **through an index**:

```ts
// features/tasks/queries.ts
import { query } from "../../_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";

export const list = query({
  args: { status: v.optional(v.union(v.literal("todo"), v.literal("doing"), v.literal("done"))) },
  handler: async (ctx, { status }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];                                  // logged-out → empty
    const q = status
      ? ctx.db.query("tasks").withIndex("by_user_status", (i) => i.eq("userId", userId).eq("status", status))
      : ctx.db.query("tasks").withIndex("by_user", (i) => i.eq("userId", userId));
    return q.order("desc").collect();
  },
});
```

```ts
// features/tasks/mutations.ts
import { mutation } from "../../_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";

export const create = mutation({
  args: { title: v.string() },
  handler: async (ctx, { title }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");        // mutation → throw
    return ctx.db.insert("tasks", { userId, title, status: "todo" });
  },
});
```

Actions that need Node APIs (HTTP to a third party, crypto, etc.) declare
`"use node"` at the top of the file and call queries/mutations via
`ctx.runQuery(internal.features.<domain>.queries.<fn>, …)`:

```ts
"use node";
import { action } from "../../_generated/server";
import { internal } from "../../_generated/api";

export const sync = action({
  args: {},
  handler: async (ctx) => {
    const data = await fetch("https://api.example.com").then((r) => r.json());
    await ctx.runMutation(internal.features.tasks.mutations.ingest, { data });
  },
});
```

## Convex Components — prefer them over rolling your own infra

Convex Components are installable backend modules with isolated tables and a
typed API. Register them in `convex.config.ts`; instantiate against
`components.<name>` from the generated api. The reference apps lean on these
heavily instead of hand-building rate limiting, retries, workflows, etc.

```ts
// convex.config.ts
import { defineApp } from "convex/server";
import rateLimiter from "@convex-dev/rate-limiter/convex.config";
import actionRetrier from "@convex-dev/action-retrier/convex.config";
import workpool from "@convex-dev/workpool/convex.config";

const app = defineApp();
app.use(rateLimiter);
app.use(actionRetrier);
app.use(workpool, { name: "syncPool" });   // named instance — reference it by this name
export default app;
```

Install the package first (`cd packages/backend && bun add @convex-dev/rate-limiter`),
add the `app.use(...)` line, then re-run `bunx convex dev --once` to regenerate.
Usage example:

```ts
// features/tasks/ratelimit.ts
import { RateLimiter, SECOND } from "@convex-dev/rate-limiter";
import { components } from "../../_generated/api";

export const limiter = new RateLimiter(components.rateLimiter, {
  syncCalls: { kind: "token bucket", rate: 5, period: SECOND, capacity: 10 },
});
```

Components worth knowing (install as needed): `@convex-dev/auth` (always — see
03), `@convex-dev/rate-limiter`, `@convex-dev/action-retrier`,
`@convex-dev/workflow`, `@convex-dev/workpool`, `@convex-dev/aggregate`,
`@convex-dev/migrations`, `@convex-dev/expo-push-notifications` (for the mobile
app's push tokens). For building a *new* component, use the
`convex-create-component` skill; for schema changes, `convex-migration-helper`.

## Push notifications (only if mobile is in scope)

The mobile app registers an Expo push token against the backend. Add the
component and a tiny surface so the contract exists before the app calls it:

```ts
// convex.config.ts → app.use(pushNotifications)
import pushNotifications from "@convex-dev/expo-push-notifications/convex.config.js";
```

```ts
// features/notifications/mutations.ts
export const registerPushToken = mutation({
  args: { expoPushToken: v.string(), platform: v.union(v.literal("ios"), v.literal("android")) },
  handler: async (ctx, { expoPushToken, platform }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");
    /* persist token via the component client */
  },
});
```

→ Next: `03-auth.md`
