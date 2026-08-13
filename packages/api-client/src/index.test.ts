import { describe, expect, it, vi } from 'vitest';

import { CONTRACT_VERSION, type HomeChanges, type HomeSnapshot } from '@home/contracts';

import { ApiClientError, createHomeApiClient, mergeHomeChanges } from './index';

const emptySnapshot: HomeSnapshot = {
  contractVersion: CONTRACT_VERSION,
  homeId: 'home-h01',
  revision: 1,
  generatedAt: '2026-08-13T12:00:00.000Z',
  recommendedPollMs: 5000,
  mode: 'home',
  overlays: [],
  states: [],
  activeCommands: [],
  cleaningRuns: [],
  incidents: [],
};

describe('validated API client', () => {
  it('sends identity and validates a response', async () => {
    const fetch = vi.fn(async (_input: string | URL | Request, init?: RequestInit) => {
      expect(new Headers(init?.headers).get('x-demo-user-id')).toBe('user-h01-adult');
      return new Response(JSON.stringify(emptySnapshot), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    });
    const client = createHomeApiClient({
      baseUrl: 'http://localhost:4100/',
      getIdentity: () => 'user-h01-adult',
      fetch,
    });
    expect((await client.snapshot('home-h01')).revision).toBe(1);
    expect(client.baseUrl).toBe('http://localhost:4100');
  });

  it('rejects a successful response that violates runtime contract', async () => {
    const client = createHomeApiClient({
      baseUrl: 'http://localhost:4100',
      getIdentity: () => 'user-h01-adult',
      fetch: async () => new Response(JSON.stringify({ revision: 1 }), { status: 200 }),
    });
    await expect(client.snapshot('home-h01')).rejects.toMatchObject({ code: 'CONTRACT_MISMATCH' });
  });

  it('preserves structured server errors', async () => {
    const client = createHomeApiClient({
      baseUrl: 'http://localhost:4100',
      getIdentity: () => undefined,
      fetch: async () =>
        new Response(
          JSON.stringify({
            contractVersion: CONTRACT_VERSION,
            error: {
              code: 'AUTH_REQUIRED',
              message: 'identity required',
              correlationId: 'corr-test-001',
            },
          }),
          { status: 401 },
        ),
    });
    await expect(client.session()).rejects.toEqual(
      new ApiClientError(401, 'AUTH_REQUIRED', 'identity required', 'corr-test-001'),
    );
  });
});

describe('revision reconciliation', () => {
  it('merges entity changes and advances revision', () => {
    const changes: HomeChanges = {
      contractVersion: CONTRACT_VERSION,
      homeId: 'home-h01',
      fromRevision: 1,
      toRevision: 2,
      generatedAt: '2026-08-13T12:00:01.000Z',
      recommendedPollMs: 5000,
      changes: [
        {
          resource: 'entity_state',
          operation: 'upsert',
          value: {
            entityId: 'entity-h01-001-1',
            reported: { kind: 'boolean', value: true },
            quality: 'good',
            observedAt: '2026-08-13T12:00:01.000Z',
            revision: 2,
          },
        },
      ],
    };
    const result = mergeHomeChanges(emptySnapshot, changes);
    expect(result.revision).toBe(2);
    expect(result.states[0]?.reported).toEqual({ kind: 'boolean', value: true });
  });

  it('rejects a revision gap', () => {
    expect(() =>
      mergeHomeChanges(emptySnapshot, {
        contractVersion: CONTRACT_VERSION,
        homeId: 'home-h01',
        fromRevision: 0,
        toRevision: 2,
        generatedAt: '2026-08-13T12:00:01.000Z',
        recommendedPollMs: 5000,
        changes: [],
      }),
    ).toThrow('Incremental changes do not continue');
  });

  it('rejects a revision rewind after simulator reset', () => {
    expect(() =>
      mergeHomeChanges(
        { ...emptySnapshot, revision: 12 },
        {
          contractVersion: CONTRACT_VERSION,
          homeId: 'home-h01',
          fromRevision: 12,
          toRevision: 1,
          generatedAt: '2026-08-13T12:00:00.000Z',
          recommendedPollMs: 5000,
          changes: [],
        },
      ),
    ).toThrow('Incremental changes do not continue');
  });
});
