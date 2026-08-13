import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiClientError, mergeHomeChanges, type HomeApiClient } from '@home/api-client';
import type { CommandRequestSchema, HomeSnapshot } from '@home/contracts';
import type { z } from 'zod';
import { shortPollingQueryOptions } from '../query-policy';

export const mobileQueryKeys = {
  session: (identity: string) => ['session', identity] as const,
  homes: (identity: string) => ['homes', identity] as const,
  portfolio: (identity: string) => ['portfolio', identity] as const,
  catalog: (identity: string, homeId: string) => ['catalog', identity, homeId] as const,
  plan: (identity: string, homeId: string, floorId: string) =>
    ['plan', identity, homeId, floorId] as const,
  snapshot: (identity: string, homeId: string) => ['snapshot', identity, homeId] as const,
  changes: (identity: string, homeId: string) => ['changes', identity, homeId] as const,
  activity: (identity: string, homeId: string) => ['activity', identity, homeId] as const,
  support: (identity: string, homeId: string) => ['support', identity, homeId] as const,
};

export function useHomeList(input: { api: HomeApiClient; identity: string; active?: boolean }) {
  return useQuery({
    queryKey: mobileQueryKeys.homes(input.identity),
    queryFn: ({ signal }) => input.api.homes(signal),
    enabled: input.active ?? true,
    staleTime: 60_000,
  });
}

export function useServicePortfolio(input: {
  api: HomeApiClient;
  identity: string;
  active?: boolean;
}) {
  return useQuery({
    queryKey: mobileQueryKeys.portfolio(input.identity),
    queryFn: ({ signal }) => input.api.portfolio(signal),
    enabled: input.active ?? true,
    ...shortPollingQueryOptions(15_000),
  });
}

export function useHomeCatalog(input: {
  api: HomeApiClient;
  identity: string;
  homeId: string;
  active?: boolean;
}) {
  return useQuery({
    queryKey: mobileQueryKeys.catalog(input.identity, input.homeId),
    queryFn: ({ signal }) => input.api.catalog(input.homeId, signal),
    enabled: input.active ?? true,
    staleTime: 5 * 60_000,
  });
}

export function useHomePlan(input: {
  api: HomeApiClient;
  identity: string;
  homeId: string;
  floorId: string;
  active?: boolean;
}) {
  return useQuery({
    queryKey: mobileQueryKeys.plan(input.identity, input.homeId, input.floorId),
    queryFn: ({ signal }) => input.api.plan(input.homeId, input.floorId, signal),
    enabled: Boolean(input.floorId) && (input.active ?? true),
    staleTime: 5 * 60_000,
  });
}

export function useLiveHome(input: {
  api: HomeApiClient;
  identity: string;
  homeId: string;
  active?: boolean;
}) {
  const queryClient = useQueryClient();
  const enabled = input.active ?? true;
  const snapshotKey = mobileQueryKeys.snapshot(input.identity, input.homeId);
  const snapshot = useQuery({
    queryKey: snapshotKey,
    queryFn: ({ signal }) => input.api.snapshot(input.homeId, signal),
    enabled,
    staleTime: 10_000,
  });
  const changes = useQuery({
    queryKey: mobileQueryKeys.changes(input.identity, input.homeId),
    queryFn: async ({ signal }) => {
      const current = queryClient.getQueryData<HomeSnapshot>(snapshotKey);
      if (!current) return undefined;
      const delta = await input.api.changes(input.homeId, current.revision, signal);
      try {
        queryClient.setQueryData(snapshotKey, mergeHomeChanges(current, delta));
      } catch (error) {
        if (error instanceof ApiClientError && error.code === 'REVISION_GAP') {
          await queryClient.invalidateQueries({ queryKey: snapshotKey });
        }
        throw error;
      }
      return delta;
    },
    enabled: enabled && snapshot.isSuccess,
    ...shortPollingQueryOptions(snapshot.data?.recommendedPollMs ?? 5_000),
  });
  return { snapshot, changes };
}

export function useHomeCommand(input: { api: HomeApiClient; identity: string; homeId: string }) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: z.input<typeof CommandRequestSchema>) => input.api.command(request),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: mobileQueryKeys.changes(input.identity, input.homeId),
        }),
        queryClient.invalidateQueries({
          queryKey: mobileQueryKeys.activity(input.identity, input.homeId),
        }),
      ]);
    },
  });
}

export function useResidentActivity(input: {
  api: HomeApiClient;
  identity: string;
  homeId: string;
  active?: boolean;
}) {
  return useQuery({
    queryKey: mobileQueryKeys.activity(input.identity, input.homeId),
    queryFn: ({ signal }) => input.api.activity(input.homeId, signal),
    enabled: input.active ?? true,
    ...shortPollingQueryOptions(10_000),
  });
}

export function useResidentSupport(input: {
  api: HomeApiClient;
  identity: string;
  homeId: string;
  active?: boolean;
}) {
  return useQuery({
    queryKey: mobileQueryKeys.support(input.identity, input.homeId),
    queryFn: ({ signal }) => input.api.support(input.homeId, signal),
    enabled: input.active ?? true,
    ...shortPollingQueryOptions(15_000),
  });
}
