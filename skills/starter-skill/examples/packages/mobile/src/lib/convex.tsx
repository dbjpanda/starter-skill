import type { ReactNode } from "react";
import { ConvexReactClient } from "convex/react";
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
import { MMKV } from "react-native-mmkv";
import * as SecureStore from "expo-secure-store";
import type { FunctionReference } from "convex/server";

// Only EXPO_PUBLIC_* vars are bundled into the client. Copy CONVEX_URL from
// packages/backend/.env.local into packages/mobile/.env.local as EXPO_PUBLIC_CONVEX_URL.
const convexUrl = process.env.EXPO_PUBLIC_CONVEX_URL;
if (!convexUrl) {
  throw new Error("Missing EXPO_PUBLIC_CONVEX_URL — copy .env.example to .env.local.");
}

const convex = new ConvexReactClient(convexUrl, { unsavedChangesWarning: false });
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

// Persist the query cache to MMKV (the RN equivalent of the web's IndexedDB).
const mmkv = new MMKV({ id: "tanstack-query" });
const persister = {
  persistClient: async (c: unknown) => mmkv.set("client", JSON.stringify(c)),
  restoreClient: async () => {
    const v = mmkv.getString("client");
    return v ? JSON.parse(v) : undefined;
  },
  removeClient: async () => mmkv.delete("client"),
};
const persistOptions = { persister, maxAge: 1000 * 60 * 60 * 24, buster: "v1" };

// THE mobile difference: Convex Auth defaults to localStorage (web-only). Pass a
// storage adapter backed by expo-secure-store so tokens land in the Keychain/KeyStore.
const secureStorage = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

export function AppConvexProvider({ children }: { children: ReactNode }) {
  return (
    <ConvexAuthProvider client={convex} storage={secureStorage}>
      <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
        {children}
      </PersistQueryClientProvider>
    </ConvexAuthProvider>
  );
}

// Same wrappers as web (kept identical on purpose).
export function useAppQuery<Query extends FunctionReference<"query">>(
  query: Query,
  args: Query["_args"] | "skip",
  options?: Omit<UseQueryOptions, "queryKey" | "queryFn">,
) {
  const skipped = args === "skip";
  return useQuery({
    ...convexQuery(query, skipped ? ({} as Query["_args"]) : args),
    ...options,
    enabled: skipped ? false : options?.enabled,
  });
}

export function useAppMutation<Mutation extends FunctionReference<"mutation">>(
  mutation: Mutation,
  options?: UseMutationOptions<Mutation["_returnType"], Error, Mutation["_args"]>,
) {
  const mutate = useConvexMutation(mutation);
  return useMutation({ mutationFn: (args: Mutation["_args"]) => mutate(args), ...options });
}
