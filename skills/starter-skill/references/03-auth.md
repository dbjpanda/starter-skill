# 03 — Convex Auth (web AND mobile)

Both clients use **Convex Auth** with the **Password** provider against the same
backend. The only real difference is token storage: the browser uses its default
storage; React Native must store tokens in the device keychain via
`expo-secure-store`. Get the backend wired once, then point both clients at it.

> If the `convex-setup-auth` skill is available, invoke it for the backend wiring
> — it follows the official setup guide step by step. This reference adds the
> monorepo + mobile-specific pieces it doesn't cover.

## Backend setup (CLI does the key material)

The init command mints `JWT_PRIVATE_KEY` + `JWKS` on the deployment — never
hand-write these. It requires a configured `CONVEX_DEPLOYMENT`, so provision the
local deployment first.

```bash
cd packages/backend
bun add @convex-dev/auth @auth/core@0.37.0
CONVEX_AGENT_MODE=anonymous bunx convex dev --once   # ensure a deployment exists
bunx @convex-dev/auth                                # mints keys, scaffolds auth files
```

Then author the three files (the initializer creates skeletons; fill them in):

```ts
// packages/backend/src/auth.ts
import { Password } from "@convex-dev/auth/providers/Password";
import { convexAuth } from "@convex-dev/auth/server";

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [
    Password({
      // profile() runs on sign-up — persist any extra fields atomically here
      profile(params) {
        const email = String(params.email ?? "").trim().toLowerCase();
        const name = typeof params.name === "string" ? params.name.trim() : undefined;
        return { email, ...(name ? { name } : {}) };
      },
    }),
  ],
});
```

```ts
// packages/backend/src/auth.config.ts
export default {
  providers: [{ domain: process.env.CONVEX_SITE_URL, applicationID: "convex" }],
};
```

```ts
// packages/backend/src/http.ts
import { httpRouter } from "convex/server";
import { auth } from "./auth";
const http = httpRouter();
auth.addHttpRoutes(http);
export default http;
```

And spread `...authTables` into `schema.ts` (see `02-backend-convex.md`).
Re-run `bunx convex dev --once` to push. A clean build does **not** prove auth
works — verify a real sign-in.

## Web client

`ConvexAuthProvider` (from `@convex-dev/auth/react`) wraps the app. In this stack
it sits *outside* the TanStack Query provider so auth state is available to every
query (full provider tree is in `04-web-tanstack.md`):

```tsx
// packages/web/src/lib/convex.tsx (excerpt)
import { ConvexAuthProvider } from "@convex-dev/auth/react";
// ...
<ConvexAuthProvider client={convex}>
  <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
    {children}
  </PersistQueryClientProvider>
</ConvexAuthProvider>
```

Sign-in / sign-up use `useAuthActions()`; the `flow` field switches between them:

```tsx
// features/user/login-form.tsx
import { useAuthActions } from "@convex-dev/auth/react";
const { signIn } = useAuthActions();
await signIn("password", { email, password, flow: "signIn" });   // signUp for registration
```

Sign-out clears the query cache *before* signing out, so the next user can't
hydrate the previous user's cached data:

```ts
// lib/auth.ts
import { useAuthActions } from "@convex-dev/auth/react";
import { useQueryClient } from "@tanstack/react-query";
export function useSignOut() {
  const { signOut } = useAuthActions();
  const queryClient = useQueryClient();
  return async () => { queryClient.clear(); await signOut(); };
}
```

## Mobile client (the SecureStore adapter is the key difference)

Convex Auth defaults to `localStorage`, which doesn't exist in React Native.
Pass a `storage` adapter backed by `expo-secure-store` so the JWT + refresh token
land in the iOS Keychain / Android KeyStore:

```tsx
// packages/mobile/src/lib/convex.tsx (excerpt)
import { ConvexAuthProvider } from "@convex-dev/auth/react";
import * as SecureStore from "expo-secure-store";

const secureStorage = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

<ConvexAuthProvider client={convex} storage={secureStorage}>
  <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
    {children}
  </PersistQueryClientProvider>
</ConvexAuthProvider>
```

Install with the Expo CLI so the version matches the SDK:
`cd packages/mobile && bunx expo install expo-secure-store`, and add it to the
`plugins` array in `app.json`. Sign-in/up calls are **identical to web**
(`useAuthActions().signIn("password", { email, password, flow })`).

## Route gating (both clients use `useConvexAuth()`, not `beforeLoad`)

The reference apps gate inside **layout components** reacting to `useConvexAuth()`,
rather than router `beforeLoad`/loaders. Putting the redirect in the layout (not
the form) avoids a flash where the form navigates before auth state propagates
and bounces back to `/login`.

Web (TanStack Router), in `routes/(app)/layout.tsx`:

```tsx
import { useConvexAuth } from "convex/react";
import { useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

const { isAuthenticated, isLoading } = useConvexAuth();
const navigate = useNavigate();
useEffect(() => {
  if (!isLoading && !isAuthenticated) navigate({ to: "/login", replace: true });
}, [isAuthenticated, isLoading, navigate]);
if (!isLoading && !isAuthenticated) return null;
// ... render the authed shell
```

Mobile (expo-router), in `src/routes/(app)/_layout.tsx`:

```tsx
import { useConvexAuth } from "convex/react";
import { Redirect, Stack } from "expo-router";

const { isAuthenticated, isLoading } = useConvexAuth();
if (isLoading) return null;
if (!isAuthenticated) return <Redirect href="/login" />;
return <Stack screenOptions={{ headerShown: false }} />;
```

The `(auth)/` layout on each client does the inverse — redirect *authenticated*
users away from login/signup. On mobile, sign-out is a wrapper that resets
persisted stores and calls `queryClient.clear()` before `signOut()` (which clears
SecureStore internally); the auth layout then reactively redirects to `/login`.

→ Next: `04-web-tanstack.md`
