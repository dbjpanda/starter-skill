import type { ReactNode } from "react";
import { ConvexReactClient, useAction } from "convex/react";
import { ConvexQueryClient, convexQuery, useConvexMutation } from "@convex-dev/react-query";
import { ConvexAuthProvider } from "@convex-dev/auth/react";
import {
  QueryClient,
  useQuery,
  useMutation,
  type UseQueryOptions,
  type UseMutationOptions,
} from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { get, set, del } from "idb-keyval";
import type { FunctionReference } from "convex/server";

const convexUrl = import.meta.env.VITE_CONVEX_URL;
if (!convexUrl) {
  throw new Error("Missing VITE_CONVEX_URL — copy it from the output of `bun run dev:convex`.");
}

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

const persister = {
  persistClient: (c: unknown) => set("tanstack-query", c),
  restoreClient: () => get("tanstack-query"),
  removeClient: () => del("tanstack-query"),
};
const persistOptions = { persister, maxAge: 1000 * 60 * 60 * 24, buster: "v1" };

export function AppConvexProvider({ children }: { children: ReactNode }) {
  return (
    <ConvexAuthProvider client={convex}>
      <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
        {children}
      </PersistQueryClientProvider>
    </ConvexAuthProvider>
  );
}

// Extra TanStack Query options callers may pass. `enabled` is kept a plain boolean
// on purpose — the function form carries the queryKey generic and conflicts with
// convexQuery's typed key.
type AppQueryOptions<T> = Omit<UseQueryOptions<T, Error>, "queryKey" | "queryFn" | "enabled"> & {
  enabled?: boolean;
};

/** Convex query via TanStack Query. Pass "skip" as args to disable conditionally. */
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
