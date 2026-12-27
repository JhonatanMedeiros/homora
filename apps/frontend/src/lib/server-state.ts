import {
  keepPreviousData,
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
    // Moving between screens reuses what was read in the last half minute; writes invalidate what
    // they change and polled queries keep their own interval.
    queries: { retry: false, refetchOnWindowFocus: false, staleTime: 30_000 },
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

export type ApiQueryOptions<Data = unknown> = {
  enabled?: boolean;
  /**
   * Polls while the page is visible; a hidden tab waits and reads again when it comes back. A
   * function picks the pace from the last answer.
   */
  refetchInterval?: number | false | ((data: Data | undefined) => number);
  /** Keeps the last answer on screen while a different query of the same route is read. */
  keepPrevious?: boolean;
};

/** Reads a GET route through the cache. */
export function useApiQuery<C extends Read>(
  contract: C,
  where?: Where<C>,
  options: ApiQueryOptions<ResponseOf<C>> = {},
) {
  const { refetchInterval: interval } = options;
  const polled = interval !== undefined && interval !== false;
  return useQuery<ResponseOf<C>>(
    {
      queryKey: queryKeyOf(contract, where),
      queryFn: ({ signal }) => api.request(contract, { ...where, signal } as RequestArgs<C>),
      enabled: options.enabled,
      refetchInterval:
        typeof interval === 'function' ? (query) => interval(query.state.data) : interval,
      refetchOnWindowFocus: polled,
      placeholderData: options.keepPrevious ? keepPreviousData : undefined,
    },
    queryClient,
  );
}

/**
 * Reads a GET route now, outside a component (an event handler), and caches the answer. A read
 * already under way started before the change that asked for this one, so it is cancelled rather
 * than joined: joining it could answer with the state from before a write.
 */
export async function fetchApi<C extends Read>(contract: C, where?: Where<C>) {
  const queryKey = queryKeyOf(contract, where);
  await queryClient.cancelQueries({ queryKey, exact: true });
  return queryClient.fetchQuery<ResponseOf<C>>({
    queryKey,
    queryFn: ({ signal }) => api.request(contract, { ...where, signal } as RequestArgs<C>),
    staleTime: 0,
  });
}

/**
 * Reads a GET route outside a component, sharing the answer the screen has just read or is
 * reading. For startup, where several parts ask for the same list at once.
 */
export function shareApi<C extends Read>(contract: C, signal?: AbortSignal) {
  const shared = queryClient.fetchQuery<ResponseOf<C>>({
    queryKey: queryKeyOf(contract),
    queryFn: ({ signal: own }) => api.request(contract, { signal: own } as RequestArgs<C>),
    staleTime: 5000,
  });
  // The request is everyone's: an abort only drops this caller's wait for it.
  return signal ? Promise.race([shared, aborted(signal)]) : shared;
}

const aborted = (signal: AbortSignal) =>
  new Promise<never>((_resolve, reject) => {
    const fail = () =>
      reject(
        signal.reason instanceof Error
          ? signal.reason
          : new Error('Aborted', { cause: signal.reason }),
      );
    if (signal.aborted) fail();
    else signal.addEventListener('abort', fail, { once: true });
  });

/** Marks every cached answer of these routes as stale and reads again the ones on screen. */
export async function invalidate(...contracts: RouteContract[]): Promise<void> {
  await Promise.all(
    contracts.map((contract) => queryClient.invalidateQueries({ queryKey: [contract.path] })),
  );
}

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
