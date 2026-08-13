import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { HomeSimulator } from '@home/simulator';

import { createApi } from './app';

const adult = { 'x-demo-user-id': 'user-h01-adult' };
const child = { 'x-demo-user-id': 'user-h01-child' };
const supervisor = { 'x-demo-user-id': 'user-h01-supervisor' };
const dispatcher = { 'x-demo-user-id': 'user-service-dispatcher' };

describe('Stage 4 API', () => {
  let app: ReturnType<typeof createApi>;

  beforeEach(() => {
    app = createApi(new HomeSimulator());
  });

  afterEach(async () => {
    await app.close();
  });

  it('requires an explicit mock identity', async () => {
    const response = await app.inject({ method: 'GET', url: '/v1/session' });
    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe('AUTH_REQUIRED');
    expect(response.headers['x-correlation-id']).toBe(response.json().error.correlationId);
  });

  it('isolates resident homes and service portfolio', async () => {
    const homes = await app.inject({ method: 'GET', url: '/v1/homes', headers: adult });
    expect(homes.statusCode).toBe(200);
    expect(homes.json().items.map((item: { home: { id: string } }) => item.home.id)).toEqual([
      'home-h01',
    ]);

    const forbidden = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h02/snapshot',
      headers: adult,
    });
    expect(forbidden.statusCode).toBe(403);

    const portfolio = await app.inject({
      method: 'GET',
      url: '/v1/portfolio',
      headers: dispatcher,
    });
    expect(portfolio.statusCode).toBe(200);
    expect(portfolio.json().sites).toHaveLength(8);
  });

  it('does not expose service-only incident text in resident snapshot', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/snapshot',
      headers: adult,
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().incidents[0]).not.toHaveProperty('serviceSummary');
    expect(response.headers.etag).toBe('"revision-1"');
  });

  it('enforces area scope for a child', async () => {
    const catalog = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/catalog',
      headers: adult,
    });
    const entity = catalog
      .json()
      .entities.find((candidate: { areaId: string }) => candidate.areaId === 'area-h01-1-2');
    const response = await app.inject({
      method: 'POST',
      url: '/v1/commands',
      headers: child,
      payload: {
        homeId: 'home-h01',
        idempotencyKey: 'child-outside-area-001',
        intent: {
          kind: 'set_entity',
          entityId: entity.id,
          target: { kind: 'boolean', value: true },
        },
      },
    });
    expect(response.statusCode).toBe(403);
    expect(response.json().error.code).toBe('FORBIDDEN');
  });

  it('deduplicates commands and converges through incremental changes', async () => {
    const catalog = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/catalog',
      headers: adult,
    });
    const entity = catalog
      .json()
      .entities.find((candidate: { capability: string }) => candidate.capability === 'switch');
    const request = {
      method: 'POST' as const,
      url: '/v1/commands',
      headers: adult,
      payload: {
        homeId: 'home-h01',
        idempotencyKey: 'adult-light-command-001',
        intent: {
          kind: 'set_entity',
          entityId: entity.id,
          target: { kind: 'boolean', value: true },
        },
      },
    };
    const first = await app.inject(request);
    const duplicate = await app.inject(request);
    expect(first.statusCode).toBe(202);
    expect(duplicate.json().command.id).toBe(first.json().command.id);

    const acceptedSnapshot = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/snapshot',
      headers: adult,
    });
    expect(
      acceptedSnapshot
        .json()
        .states.find((state: { entityId: string }) => state.entityId === entity.id).desired,
    ).toEqual({ kind: 'boolean', value: true });

    await app.inject({
      method: 'POST',
      url: '/v1/simulator/control',
      headers: dispatcher,
      payload: { action: 'advance', milliseconds: 1000 },
    });
    const changes = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/changes?since=1',
      headers: adult,
    });
    expect(changes.statusCode).toBe(200);
    expect(
      changes
        .json()
        .changes.some((change: { resource: string }) => change.resource === 'entity_state'),
    ).toBe(true);
    expect(changes.json().changes.at(-1).value.status).toBe('succeeded');
    const confirmedSnapshot = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/snapshot',
      headers: adult,
    });
    const confirmedState = confirmedSnapshot
      .json()
      .states.find((state: { entityId: string }) => state.entityId === entity.id);
    expect(confirmedState.reported).toEqual({ kind: 'boolean', value: true });
    expect(confirmedState).not.toHaveProperty('desired');
  });

  it('advances accepted commands from wall time in live-server mode', async () => {
    let wallNow = 10_000;
    const liveApp = createApi(
      new HomeSimulator(undefined, { realtime: true, wallClock: () => wallNow }),
    );
    try {
      const accepted = await liveApp.inject({
        method: 'POST',
        url: '/v1/commands',
        headers: supervisor,
        payload: {
          homeId: 'home-h01',
          idempotencyKey: 'live-mode-command-001',
          intent: { kind: 'set_home_mode', mode: 'away' },
        },
      });
      expect(accepted.statusCode).toBe(202);
      expect(accepted.json().command.status).toBe('accepted');

      wallNow += 1000;
      const snapshot = await liveApp.inject({
        method: 'GET',
        url: '/v1/homes/home-h01/snapshot',
        headers: supervisor,
      });
      expect(snapshot.statusCode).toBe(200);
      expect(snapshot.json().mode).toBe('away');
      expect(snapshot.json().activeCommands).toEqual([]);
    } finally {
      await liveApp.close();
    }
  });

  it('reconciles an unknown command later without duplicate execution', async () => {
    await app.inject({
      method: 'POST',
      url: '/v1/simulator/control',
      headers: dispatcher,
      payload: { action: 'next_command_outcome', outcome: 'unknown' },
    });
    const response = await app.inject({
      method: 'POST',
      url: '/v1/commands',
      headers: adult,
      payload: {
        homeId: 'home-h01',
        idempotencyKey: 'unknown-mode-command-001',
        intent: { kind: 'set_home_mode', mode: 'night' },
      },
    });
    expect(response.statusCode).toBe(202);
    await app.inject({
      method: 'POST',
      url: '/v1/simulator/control',
      headers: dispatcher,
      payload: { action: 'advance', milliseconds: 1000 },
    });
    const changes = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/changes?since=1',
      headers: adult,
    });
    expect(changes.json().changes.at(-1).value.status).toBe('unknown');
    await app.inject({
      method: 'POST',
      url: '/v1/simulator/control',
      headers: dispatcher,
      payload: { action: 'advance', milliseconds: 5000 },
    });
    const reconciled = await app.inject({
      method: 'GET',
      url: `/v1/homes/home-h01/changes?since=${changes.json().toRevision}`,
      headers: adult,
    });
    expect(reconciled.json().changes.at(-1).value.status).toBe('succeeded');
  });

  it('serves concurrent polling clients without changing revision', async () => {
    const responses = await Promise.all(
      Array.from({ length: 40 }, () =>
        app.inject({
          method: 'GET',
          url: '/v1/homes/home-h01/changes?since=1',
          headers: adult,
        }),
      ),
    );
    expect(responses.every((response) => response.statusCode === 200)).toBe(true);
    expect(new Set(responses.map((response) => response.json().toRevision))).toEqual(new Set([1]));
  });

  it('resets to the same virtual epoch', async () => {
    await app.inject({
      method: 'POST',
      url: '/v1/simulator/control',
      headers: dispatcher,
      payload: { action: 'advance', milliseconds: 5000 },
    });
    const reset = await app.inject({
      method: 'POST',
      url: '/v1/simulator/control',
      headers: dispatcher,
      payload: { action: 'reset' },
    });
    expect(reset.json().now).toBe('2026-08-13T12:00:00.000Z');
    expect(reset.json().seed).toBe(20260813);
  });

  it('rejects a cross-home entity reference even for an unrestricted adult', async () => {
    const h02Catalog = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h02/catalog',
      headers: dispatcher,
    });
    const foreignEntity = h02Catalog.json().entities[0];
    const response = await app.inject({
      method: 'POST',
      url: '/v1/commands',
      headers: adult,
      payload: {
        homeId: 'home-h01',
        idempotencyKey: 'cross-home-attack-001',
        intent: {
          kind: 'set_entity',
          entityId: foreignEntity.id,
          target: { kind: 'boolean', value: true },
        },
      },
    });
    expect(response.statusCode).toBe(403);
  });

  it('uses optimistic concurrency for scenes and records an audit event', async () => {
    const catalog = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/catalog',
      headers: adult,
    });
    const entityId = catalog
      .json()
      .entities.find(
        (entity: { capability: string; writable: boolean }) =>
          entity.capability === 'switch' && entity.writable,
      ).id;
    const payload = {
      expectedVersion: 0,
      name: 'Тестовый свет',
      steps: [{ entityId, target: { kind: 'boolean', value: true } }],
      publishedForRoles: ['adult', 'supervisor'],
      kind: 'lighting',
      previewSeconds: 10,
    };
    const created = await app.inject({
      method: 'PUT',
      url: '/v1/homes/home-h01/scenes/scene-h01-test',
      headers: adult,
      payload,
    });
    expect(created.statusCode).toBe(200);
    expect(created.json().scene.version).toBe(1);
    const conflict = await app.inject({
      method: 'PUT',
      url: '/v1/homes/home-h01/scenes/scene-h01-test',
      headers: adult,
      payload,
    });
    expect(conflict.statusCode).toBe(409);
    const audit = await app.inject({
      method: 'GET',
      url: '/v1/audit?siteId=site-h01',
      headers: dispatcher,
    });
    expect(audit.json().items.at(-1).action).toBe('scene.upsert');
  });

  it('lets a supervisor choose among assigned homes', async () => {
    const response = await app.inject({ method: 'GET', url: '/v1/homes', headers: supervisor });
    expect(response.statusCode).toBe(200);
    expect(response.json().items.map((item: { home: { id: string } }) => item.home.id)).toEqual([
      'home-h01',
      'home-h03',
      'home-h06',
    ]);
  });

  it('previews a scene without changing actual state', async () => {
    const catalog = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/catalog',
      headers: adult,
    });
    const scene = catalog.json().scenes[0];
    const before = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/snapshot',
      headers: adult,
    });
    const reportedBefore = before
      .json()
      .states.find(
        (state: { entityId: string }) => state.entityId === scene.steps[0].entityId,
      ).reported;
    await app.inject({
      method: 'POST',
      url: '/v1/commands',
      headers: adult,
      payload: {
        homeId: 'home-h01',
        idempotencyKey: 'scene-preview-001',
        intent: { kind: 'run_scene', sceneId: scene.id, preview: true },
      },
    });
    await app.inject({
      method: 'POST',
      url: '/v1/simulator/control',
      headers: dispatcher,
      payload: { action: 'advance', milliseconds: 1000 },
    });
    const after = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/snapshot',
      headers: adult,
    });
    expect(
      after
        .json()
        .states.find((state: { entityId: string }) => state.entityId === scene.steps[0].entityId)
        .reported,
    ).toEqual(reportedBefore);
  });

  it('applies only the first scene step for a partial command', async () => {
    const catalog = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/catalog',
      headers: adult,
    });
    const entities = catalog
      .json()
      .entities.filter((entity: { capability: string }) => entity.capability === 'switch')
      .slice(0, 2);
    const before = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/snapshot',
      headers: adult,
    });
    const statesBefore = entities.map(
      (entity: { id: string }) =>
        before.json().states.find((state: { entityId: string }) => state.entityId === entity.id)
          .reported.value,
    );
    await app.inject({
      method: 'PUT',
      url: '/v1/homes/home-h01/scenes/scene-h01-partial-test',
      headers: adult,
      payload: {
        expectedVersion: 0,
        name: 'Partial test',
        steps: entities.map((entity: { id: string }, index: number) => ({
          entityId: entity.id,
          target: { kind: 'boolean', value: !statesBefore[index] },
        })),
        publishedForRoles: ['adult'],
        kind: 'lighting',
        previewSeconds: 10,
      },
    });
    await app.inject({
      method: 'POST',
      url: '/v1/simulator/control',
      headers: dispatcher,
      payload: { action: 'next_command_outcome', outcome: 'partial' },
    });
    await app.inject({
      method: 'POST',
      url: '/v1/commands',
      headers: adult,
      payload: {
        homeId: 'home-h01',
        idempotencyKey: 'scene-partial-001',
        intent: { kind: 'run_scene', sceneId: 'scene-h01-partial-test', preview: false },
      },
    });
    await app.inject({
      method: 'POST',
      url: '/v1/simulator/control',
      headers: dispatcher,
      payload: { action: 'advance', milliseconds: 1000 },
    });
    const after = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/snapshot',
      headers: adult,
    });
    const valuesAfter = entities.map(
      (entity: { id: string }) =>
        after.json().states.find((state: { entityId: string }) => state.entityId === entity.id)
          .reported.value,
    );
    expect(valuesAfter).toEqual([!statesBefore[0], statesBefore[1]]);
  });

  it('protects scene management and resident activity by role', async () => {
    const catalog = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/catalog',
      headers: adult,
    });
    const entityId = catalog.json().entities[0].id;
    const forbidden = await app.inject({
      method: 'PUT',
      url: '/v1/homes/home-h01/scenes/scene-h01-child-private',
      headers: child,
      payload: {
        expectedVersion: 0,
        name: 'Child private',
        steps: [{ entityId, target: { kind: 'boolean', value: true } }],
        publishedForRoles: ['child'],
        kind: 'lighting',
        previewSeconds: 10,
      },
    });
    expect(forbidden.statusCode).toBe(403);

    await app.inject({
      method: 'POST',
      url: '/v1/commands',
      headers: adult,
      payload: {
        homeId: 'home-h01',
        idempotencyKey: 'adult-private-activity-001',
        intent: { kind: 'set_home_mode', mode: 'night' },
      },
    });
    const childActivity = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/activity',
      headers: child,
    });
    const adultActivity = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/activity',
      headers: adult,
    });
    expect(childActivity.json().items).toHaveLength(0);
    expect(adultActivity.json().items.some((item: { actor: string }) => item.actor === 'you')).toBe(
      true,
    );
  });
});
