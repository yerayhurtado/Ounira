import { QueryClient } from '@tanstack/react-query';

import { toAppErrorCode } from '@/lib/errors';

/**
 * Server-state cache. Family data changes when other people act, so it is refetched
 * when a screen regains focus rather than trusted for long. A request the server
 * refused is not retried: asking again cannot change the answer.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: (failureCount, error) => toAppErrorCode(error) === 'network' && failureCount < 2,
    },
    mutations: {
      retry: false,
    },
  },
});
