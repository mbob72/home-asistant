import { createElement, useEffect, useState, type PropsWithChildren } from 'react';
import { AppState, Platform } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import {
  focusManager,
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { createMobileQueryClient } from './query-policy';

function useReactNativeQueryFocus(queryClient: QueryClient) {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const updateFocus = (state: string) => {
      const active = state === 'active';
      focusManager.setFocused(active);
      if (!active) void queryClient.cancelQueries();
    };
    updateFocus(AppState.currentState);
    const subscription = AppState.addEventListener('change', updateFocus);
    return () => {
      subscription.remove();
      focusManager.setFocused(undefined);
    };
  }, [queryClient]);
}

function useReactNativeOnlineState() {
  useEffect(
    () =>
      NetInfo.addEventListener((state) => {
        onlineManager.setOnline(state.isConnected === true && state.isInternetReachable !== false);
      }),
    [],
  );
}

export function MobileQueryProvider({
  children,
  client,
}: PropsWithChildren<{ client?: QueryClient }>) {
  const [ownedClient] = useState(createMobileQueryClient);
  const queryClient = client ?? ownedClient;
  useReactNativeQueryFocus(queryClient);
  useReactNativeOnlineState();
  return createElement(QueryClientProvider, { client: queryClient }, children);
}
