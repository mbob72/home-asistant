import { describe, expect, it } from 'vitest';
import { createMobileQueryClient, shortPollingQueryOptions } from './query-policy';

describe('mobile query foundation', () => {
  it('defines foreground-only short polling', () => {
    expect(shortPollingQueryOptions(5_000)).toEqual({
      refetchInterval: 5_000,
      refetchIntervalInBackground: false,
    });
    expect(() => shortPollingQueryOptions(0)).toThrow('intervalMs must be positive');
  });

  it('uses bounded retry defaults', () => {
    const client = createMobileQueryClient();
    const queries = client.getDefaultOptions().queries;

    expect(queries?.retry).toBe(2);
    expect(queries?.retryDelay).toBeTypeOf('function');
    if (typeof queries?.retryDelay === 'function') {
      expect(queries.retryDelay(0, new Error())).toBe(1_000);
      expect(queries.retryDelay(10, new Error())).toBe(30_000);
    }
  });
});
