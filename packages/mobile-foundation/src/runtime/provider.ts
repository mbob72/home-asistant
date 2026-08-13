import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';
import { Platform } from 'react-native';
import { onlineManager } from '@tanstack/react-query';
import { createHomeApiClient, type HomeApiClient } from '@home/api-client';
import { createMobileQueryClient } from '../query-policy';
import { MobileQueryProvider } from '../query-provider';

type MobileRuntime = {
  api: HomeApiClient;
  apiBaseUrl: string;
  identity: string;
  identityHydrated: boolean;
  online: boolean;
  setIdentity: (identity: string) => Promise<void>;
};

const RuntimeContext = createContext<MobileRuntime | undefined>(undefined);

async function getSecureValue(key: string) {
  if (Platform.OS === 'web') return AsyncStorage.getItem(key);
  return SecureStore.getItemAsync(key);
}

async function setSecureValue(key: string, value: string) {
  if (Platform.OS === 'web') return AsyncStorage.setItem(key, value);
  return SecureStore.setItemAsync(key, value, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export function MobileRuntimeProvider({
  children,
  defaultIdentity,
  identityStorageKey,
  apiBaseUrl = process.env.EXPO_PUBLIC_API_URL ?? 'http://127.0.0.1:4100',
}: PropsWithChildren<{
  defaultIdentity: string;
  identityStorageKey: string;
  apiBaseUrl?: string;
}>) {
  const [queryClient] = useState(createMobileQueryClient);
  const [identity, setIdentityState] = useState(defaultIdentity);
  const [identityHydrated, setIdentityHydrated] = useState(false);
  const [online, setOnline] = useState(onlineManager.isOnline());

  useEffect(() => {
    let mounted = true;
    void getSecureValue(identityStorageKey)
      .then((stored) => {
        if (mounted && stored) setIdentityState(stored);
      })
      .catch(() => undefined)
      .finally(() => {
        if (mounted) setIdentityHydrated(true);
      });
    return () => {
      mounted = false;
    };
  }, [identityStorageKey]);

  useEffect(() => onlineManager.subscribe(setOnline), []);

  const api = useMemo(
    () => createHomeApiClient({ baseUrl: apiBaseUrl, getIdentity: () => identity }),
    [apiBaseUrl, identity],
  );
  const setIdentity = useCallback(
    async (nextIdentity: string) => {
      if (!nextIdentity || nextIdentity === identity) return;
      await queryClient.cancelQueries();
      queryClient.clear();
      await setSecureValue(identityStorageKey, nextIdentity).catch(() => undefined);
      setIdentityState(nextIdentity);
    },
    [identity, identityStorageKey, queryClient],
  );
  const value = useMemo(
    () => ({ api, apiBaseUrl, identity, identityHydrated, online, setIdentity }),
    [api, apiBaseUrl, identity, identityHydrated, online, setIdentity],
  );

  return createElement(
    MobileQueryProvider,
    { client: queryClient },
    createElement(RuntimeContext.Provider, { value }, children),
  );
}

export function useMobileRuntime(): MobileRuntime {
  const value = useContext(RuntimeContext);
  if (!value) throw new Error('useMobileRuntime must be used inside MobileRuntimeProvider');
  return value;
}
