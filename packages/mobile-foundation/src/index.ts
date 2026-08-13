import AsyncStorage from '@react-native-async-storage/async-storage';
import { createElement, useCallback, useEffect, useState, type PropsWithChildren } from 'react';
import { AppState, Platform } from 'react-native';
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMobileQueryClient } from './query-policy';

export { createMobileQueryClient, shortPollingQueryOptions } from './query-policy';

function useReactNativeQueryFocus(queryClient: QueryClient) {
  useEffect(() => {
    if (Platform.OS === 'web') return;

    const updateFocus = (state: string) => {
      const active = state === 'active';
      focusManager.setFocused(active);
      if (!active) void queryClient.cancelQueries();
    };

    updateFocus(AppState.currentState);
    const subscription = AppState.addEventListener('change', (state) => {
      updateFocus(state);
    });

    return () => {
      subscription.remove();
      focusManager.setFocused(undefined);
    };
  }, [queryClient]);
}

export function MobileQueryProvider({ children }: PropsWithChildren) {
  const [queryClient] = useState(createMobileQueryClient);
  useReactNativeQueryFocus(queryClient);

  return createElement(QueryClientProvider, { client: queryClient }, children);
}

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
