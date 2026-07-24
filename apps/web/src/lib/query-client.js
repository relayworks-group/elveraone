import { QueryClient } from '@tanstack/react-query';

/**
 * Single shared QueryClient. Defaults tuned for an authenticated dashboard:
 * - Treat any successful response as fresh for 30s so navigating between tabs
 *   doesn't re-fetch immediately.
 * - One retry on transient errors. Bypass retry on 4xx so unauthorized requests
 *   propagate to the session-expired handler without a delay.
 * - Refetch on window focus so users coming back to the tab see fresh data.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000,
      gcTime: 5 * 60 * 1000,
      retry: (failureCount, err) => {
        const status = err?.status;
        if (status && status >= 400 && status < 500) return false;
        return failureCount < 1;
      },
      refetchOnWindowFocus: true,
    },
    mutations: {
      retry: 0,
    },
  },
});
