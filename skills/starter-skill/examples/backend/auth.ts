import { Password } from "@convex-dev/auth/providers/Password";
import { convexAuth } from "@convex-dev/auth/server";

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [
    Password({
      // Runs on sign-up — persist any extra profile fields atomically here.
      profile(params) {
        const email = String(params.email ?? "").trim().toLowerCase();
        const name = typeof params.name === "string" ? params.name.trim() : undefined;
        return { email, ...(name ? { name } : {}) };
      },
    }),
  ],
});
