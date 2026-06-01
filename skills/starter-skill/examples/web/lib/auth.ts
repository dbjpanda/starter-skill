import { useAuthActions } from "@convex-dev/auth/react";
import { useQueryClient } from "@tanstack/react-query";

/**
 * Sign out and clear the persisted query cache FIRST, so the next user can't
 * hydrate the previous user's cached data from IndexedDB.
 */
export function useSignOut() {
  const { signOut } = useAuthActions();
  const queryClient = useQueryClient();
  return async () => {
    queryClient.clear();
    await signOut();
  };
}
