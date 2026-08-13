import { QueryClient } from '@tanstack/react-query';

export function createMobileQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: 2,
        retryDelay: (attempt) => Math.min(1_000 * 2 ** attempt, 30_000),
        refetchOnReconnect: true,
      },
    },
  });
}

export function shortPollingQueryOptions(intervalMs: number) {
  if (!Number.isFinite(intervalMs) || intervalMs <= 0) {
    throw new Error('intervalMs must be positive');
  }

  return {
    refetchInterval: intervalMs,
    refetchIntervalInBackground: false,
  } as const;
}
