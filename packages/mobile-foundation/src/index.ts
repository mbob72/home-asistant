import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

export { createMobileQueryClient, shortPollingQueryOptions } from './query-policy';

export { MobileQueryProvider } from './query-provider';

export function usePersistedString(key: string, initialValue: string) {
  const [value, setValue] = useState(initialValue);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let current = true;
    void AsyncStorage.getItem(key)
      .then((stored) => {
        if (current && stored !== null) setValue(stored);
      })
      .finally(() => {
        if (current) setHydrated(true);
      });
    return () => {
      current = false;
    };
  }, [key]);

  const persist = useCallback(
    (nextValue: string) => {
      setValue(nextValue);
      void AsyncStorage.setItem(key, nextValue);
    },
    [key],
  );

  return { value, setValue: persist, hydrated };
}

export * from './runtime/home-queries';
export * from './runtime/provider';
