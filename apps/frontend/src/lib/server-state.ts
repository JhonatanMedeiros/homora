import {
  QueryClient,
  useMutation,
  useQuery,
  type QueryKey,
  type UseMutationOptions,
} from '@tanstack/react-query';
import type { RequestArgs } from '@homora/contracts/client';
import type { ResponseOf, RouteContract } from '@homora/contracts';
import { api } from '@/lib/api-client';

/**
 * The cache of everything the web read from the server (ADR 0051). One client for the page; tests
 * clear it after each test because the Vitest worker shares modules between files.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    // A failed read shows its error and the next poll or action tries again, as before the cache.
    queries: { retry: false, refetchOnWindowFocus: false },
    mutations: { retry: false },
  },
});

type Read = RouteContract & { method: 'GET' };
type Where<C extends RouteContract> = Pick<RequestArgs<C>, 'params' | 'query'>;

/**
 * The cache key of a route's answer: its path first, so invalidating a contract refreshes every
 * answer of that route, then its parameters and query.
 */
export const queryKeyOf = <C extends RouteContract>(contract: C, where?: Where<C>): QueryKey => [
  contract.path,
  where?.params ?? null,
  where?.query ?? null,
];

export type ApiQueryOptions = {
  enabled?: boolean;
  /** Polls while the page is visible; a hidden tab waits and reads again when it comes back. */
  refetchInterval?: number | false;
};

/** Reads a GET route through the cache. */
export function useApiQuery<C extends Read>(
  contract: C,
  where?: Where<C>,
  options: ApiQueryOptions = {},
) {
  const polled = typeof options.refetchInterval === 'number';
  return useQuery<ResponseOf<C>>(
    {
      queryKey: queryKeyOf(contract, where),
      queryFn: ({ signal }) => api.request(contract, { ...where, signal } as RequestArgs<C>),
      enabled: options.enabled,
      refetchInterval: options.refetchInterval,
      refetchOnWindowFocus: polled,
    },
    queryClient,
  );
}

/** Reads a GET route once through the cache, outside a component (an event handler). */
export const fetchApi = <C extends Read>(contract: C, where?: Where<C>) =>
  queryClient.fetchQuery<ResponseOf<C>>({
    queryKey: queryKeyOf(contract, where),
    queryFn: ({ signal }) => api.request(contract, { ...where, signal } as RequestArgs<C>),
    staleTime: 0,
  });

/** Marks every cached answer of these routes as stale and reads again the ones on screen. */
export const invalidate = (...contracts: RouteContract[]) =>
  Promise.all(
    contracts.map((contract) => queryClient.invalidateQueries({ queryKey: [contract.path] })),
  ).then(() => {});

/** Replaces a cached answer, such as after a write that returned the new value. */
export const setApiData = <C extends Read>(
  contract: C,
  where: Where<C> | undefined,
  update: (current: ResponseOf<C> | undefined) => ResponseOf<C> | undefined,
) => queryClient.setQueryData<ResponseOf<C>>(queryKeyOf(contract, where), update);

/** A write with its pending state; `invalidates` lists the routes whose answers it changes. */
export function useApiMutation<Input, Output>(
  run: (input: Input) => Promise<Output>,
  {
    invalidates = [],
    ...options
  }: Omit<UseMutationOptions<Output, Error, Input>, 'mutationFn'> & {
    invalidates?: RouteContract[];
  } = {},
) {
  return useMutation(
    {
      ...options,
      mutationFn: run,
      onSuccess: async (...args) => {
        await invalidate(...invalidates);
        await options.onSuccess?.(...args);
      },
    },
    queryClient,
  );
}
