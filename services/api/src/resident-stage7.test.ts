import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { HomeSimulator } from '@home/simulator';

import { createApi } from './app';

const adult = { 'x-demo-user-id': 'user-h01-adult' };
const child = { 'x-demo-user-id': 'user-h01-child' };
const guest = { 'x-demo-user-id': 'user-h01-guest' };
const supervisor = { 'x-demo-user-id': 'user-h01-supervisor' };
const dispatcher = { 'x-demo-user-id': 'user-service-dispatcher' };

describe('Stage 7 resident workflows', () => {
  let app: ReturnType<typeof createApi>;

  beforeEach(() => {
    app = createApi(new HomeSimulator());
  });

  afterEach(async () => {
    await app.close();
  });

  const advance = () =>
    app.inject({
      method: 'POST',
      url: '/v1/simulator/control',
      headers: dispatcher,
      payload: { action: 'advance', milliseconds: 1000 },
    });

  it('routes climate through scoped permissions and delegated limits', async () => {
    const catalog = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/catalog',
      headers: adult,
    });
    const climate = catalog
      .json()
      .entities.find(
        (entity: { capability: string; writable: boolean; areaId: string }) =>
          entity.capability === 'temperature' &&
          entity.writable &&
          entity.areaId === 'area-h01-1-1',
      );
    const intent = {
      kind: 'set_entity',
      entityId: climate.id,
      target: { kind: 'number', value: 22, unit: '°C' },
    };
    const allowedChild = await app.inject({
      method: 'POST',
      url: '/v1/commands',
      headers: child,
      payload: { homeId: 'home-h01', idempotencyKey: 'child-climate-allowed-001', intent },
    });
    const allowed = await app.inject({
      method: 'POST',
      url: '/v1/commands',
      headers: adult,
      payload: { homeId: 'home-h01', idempotencyKey: 'adult-climate-allowed-001', intent },
    });
    const limited = await app.inject({
      method: 'POST',
      url: '/v1/commands',
      headers: child,
      payload: {
        homeId: 'home-h01',
        idempotencyKey: 'child-climate-limit-001',
        intent: { ...intent, target: { kind: 'number', value: 27, unit: '°C' } },
      },
    });
    expect(allowedChild.statusCode).toBe(202);
    expect(limited.statusCode).toBe(422);
    expect(allowed.statusCode).toBe(202);
  });

  it('enforces mode ownership and projects child catalog, plan, snapshot and changes', async () => {
    const modeDenied = await app.inject({
      method: 'POST',
      url: '/v1/commands',
      headers: child,
      payload: {
        homeId: 'home-h01',
        idempotencyKey: 'child-mode-denied-001',
        intent: { kind: 'set_home_mode', mode: 'away' },
      },
    });
    expect(modeDenied.statusCode).toBe(403);

    const childCatalog = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/catalog',
      headers: child,
    });
    expect(childCatalog.json().areas.map((area: { id: string }) => area.id)).toEqual([
      'area-h01-1-1',
    ]);
    expect(
      childCatalog
        .json()
        .entities.every((entity: { areaId: string }) => entity.areaId === 'area-h01-1-1'),
    ).toBe(true);
    const childPlan = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/plans/floor-h01-1',
      headers: child,
    });
    expect(childPlan.json().plan.areas).toHaveLength(1);

    const adultCatalog = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/catalog',
      headers: adult,
    });
    const foreignEntity = adultCatalog
      .json()
      .entities.find(
        (entity: { capability: string; areaId: string }) =>
          entity.capability === 'switch' && entity.areaId !== 'area-h01-1-1',
      );
    await app.inject({
      method: 'POST',
      url: '/v1/commands',
      headers: adult,
      payload: {
        homeId: 'home-h01',
        idempotencyKey: 'adult-foreign-change-001',
        intent: {
          kind: 'set_entity',
          entityId: foreignEntity.id,
          target: { kind: 'boolean', value: true },
        },
      },
    });
    await advance();
    const childSnapshot = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/snapshot',
      headers: child,
    });
    expect(
      childSnapshot
        .json()
        .states.some((state: { entityId: string }) => state.entityId === foreignEntity.id),
    ).toBe(false);
    const childChanges = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/changes?since=1',
      headers: child,
    });
    expect(
      childChanges
        .json()
        .changes.some(
          (change: { resource: string; value: { entityId?: string; actorUserId?: string } }) =>
            change.value.entityId === foreignEntity.id ||
            change.value.actorUserId === 'user-h01-adult',
        ),
    ).toBe(false);
  });

  it('runs, pauses and resumes cleaning while publishing cleaning state', async () => {
    const started = await app.inject({
      method: 'POST',
      url: '/v1/commands',
      headers: adult,
      payload: {
        homeId: 'home-h01',
        idempotencyKey: 'cleaning-start-001',
        intent: {
          kind: 'cleaning_control',
          action: 'start',
          patternId: 'cleaning-pattern-h01-floor-one',
        },
      },
    });
    expect(started.statusCode).toBe(202);
    await advance();
    let snapshot = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/snapshot',
      headers: adult,
    });
    const run = snapshot
      .json()
      .cleaningRuns.find((item: { id: string }) => item.id.includes(started.json().command.id));
    expect(run.status).toBe('running');

    await app.inject({
      method: 'POST',
      url: '/v1/commands',
      headers: adult,
      payload: {
        homeId: 'home-h01',
        idempotencyKey: 'cleaning-pause-001',
        intent: { kind: 'cleaning_control', action: 'pause', runId: run.id },
      },
    });
    await advance();
    snapshot = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/snapshot',
      headers: adult,
    });
    expect(
      snapshot.json().cleaningRuns.find((item: { id: string }) => item.id === run.id).status,
    ).toBe('paused');

    await app.inject({
      method: 'POST',
      url: '/v1/commands',
      headers: adult,
      payload: {
        homeId: 'home-h01',
        idempotencyKey: 'cleaning-resume-001',
        intent: { kind: 'cleaning_control', action: 'resume', runId: run.id },
      },
    });
    await advance();
    snapshot = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/snapshot',
      headers: adult,
    });
    expect(
      snapshot.json().cleaningRuns.find((item: { id: string }) => item.id === run.id).status,
    ).toBe('running');
  });

  it('models partial cleaning as a closed-door block on the second H01 robot', async () => {
    await app.inject({
      method: 'POST',
      url: '/v1/commands',
      headers: adult,
      payload: {
        homeId: 'home-h01',
        idempotencyKey: 'cleaning-first-robot-001',
        intent: {
          kind: 'cleaning_control',
          action: 'start',
          patternId: 'cleaning-pattern-h01-quick',
        },
      },
    });
    await advance();
    await app.inject({
      method: 'POST',
      url: '/v1/simulator/control',
      headers: dispatcher,
      payload: { action: 'next_command_outcome', outcome: 'partial' },
    });
    const second = await app.inject({
      method: 'POST',
      url: '/v1/commands',
      headers: adult,
      payload: {
        homeId: 'home-h01',
        idempotencyKey: 'cleaning-second-robot-001',
        intent: {
          kind: 'cleaning_control',
          action: 'start',
          patternId: 'cleaning-pattern-h01-floor-one',
        },
      },
    });
    await advance();
    const snapshot = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/snapshot',
      headers: adult,
    });
    const blocked = snapshot
      .json()
      .cleaningRuns.find((item: { id: string }) => item.id.includes(second.json().command.id));
    expect(blocked.status).toBe('blocked');
    expect(blocked.blockedReason).toBe('closed_door');
    expect(blocked.completedAreaIds).toHaveLength(1);

    const third = await app.inject({
      method: 'POST',
      url: '/v1/commands',
      headers: adult,
      payload: {
        homeId: 'home-h01',
        idempotencyKey: 'cleaning-no-robot-001',
        intent: {
          kind: 'cleaning_control',
          action: 'start',
          patternId: 'cleaning-pattern-h01-quick',
        },
      },
    });
    expect(third.statusCode).toBe(422);
  });

  it('enforces published cleaning presets and exposes H06 blocked recovery', async () => {
    const guestDenied = await app.inject({
      method: 'POST',
      url: '/v1/commands',
      headers: guest,
      payload: {
        homeId: 'home-h01',
        idempotencyKey: 'guest-cleaning-denied-001',
        intent: {
          kind: 'cleaning_control',
          action: 'start',
          patternId: 'cleaning-pattern-h01-quick',
        },
      },
    });
    const childAdultPreset = await app.inject({
      method: 'POST',
      url: '/v1/commands',
      headers: child,
      payload: {
        homeId: 'home-h01',
        idempotencyKey: 'child-cleaning-denied-001',
        intent: {
          kind: 'cleaning_control',
          action: 'start',
          patternId: 'cleaning-pattern-h01-floor-one',
        },
      },
    });
    expect(guestDenied.statusCode).toBe(403);
    expect(childAdultPreset.statusCode).toBe(403);

    const h06 = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h06/snapshot',
      headers: supervisor,
    });
    const blocked = h06
      .json()
      .cleaningRuns.find((run: { status: string }) => run.status === 'blocked');
    expect(blocked.blockedReason).toBe('maintenance');
    const resume = await app.inject({
      method: 'POST',
      url: '/v1/commands',
      headers: supervisor,
      payload: {
        homeId: 'home-h06',
        idempotencyKey: 'h06-cleaning-resume-001',
        intent: { kind: 'cleaning_control', action: 'resume', runId: blocked.id },
      },
    });
    expect(resume.statusCode).toBe(422);
    const skip = await app.inject({
      method: 'POST',
      url: '/v1/commands',
      headers: supervisor,
      payload: {
        homeId: 'home-h06',
        idempotencyKey: 'h06-cleaning-skip-001',
        intent: { kind: 'cleaning_control', action: 'skip', runId: blocked.id },
      },
    });
    expect(skip.statusCode).toBe(422);
  });

  it('creates, versions, toggles and deletes an automation', async () => {
    const catalog = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/catalog',
      headers: adult,
    });
    const entityId = catalog
      .json()
      .entities.find((entity: { capability: string }) => entity.capability === 'switch').id;
    const payload = {
      expectedVersion: 0,
      name: 'Return home',
      enabled: true,
      trigger: { kind: 'mode', mode: 'home' },
      conditions: [],
      actions: [{ entityId, target: { kind: 'boolean', value: true } }],
      priority: 80,
      summary: 'Mode home turns on entrance light.',
    };
    const created = await app.inject({
      method: 'PUT',
      url: '/v1/homes/home-h01/automations/automation-h01-return-test',
      headers: adult,
      payload,
    });
    expect(created.statusCode).toBe(200);
    const conflict = await app.inject({
      method: 'PUT',
      url: '/v1/homes/home-h01/automations/automation-h01-return-test',
      headers: adult,
      payload,
    });
    expect(conflict.statusCode).toBe(409);
    const toggled = await app.inject({
      method: 'PUT',
      url: '/v1/homes/home-h01/automations/automation-h01-return-test',
      headers: adult,
      payload: { ...payload, expectedVersion: 1, enabled: false },
    });
    expect(toggled.json().automation.version).toBe(2);
    expect(toggled.json().automation.enabled).toBe(false);
    const removed = await app.inject({
      method: 'DELETE',
      url: '/v1/homes/home-h01/automations/automation-h01-return-test',
      headers: adult,
      payload: { expectedVersion: 2 },
    });
    expect(removed.statusCode).toBe(200);
    const childDenied = await app.inject({
      method: 'PUT',
      url: '/v1/homes/home-h01/automations/automation-h01-child-test',
      headers: child,
      payload,
    });
    expect(childDenied.statusCode).toBe(403);
  });

  it('acknowledges safety without resolving the incident', async () => {
    const before = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/snapshot',
      headers: adult,
    });
    const incident = before.json().incidents[0];
    const response = await app.inject({
      method: 'POST',
      url: `/v1/homes/home-h01/incidents/${incident.id}/acknowledge`,
      headers: adult,
    });
    const after = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/snapshot',
      headers: adult,
    });
    expect(response.json().acknowledgedByResident).toBe(true);
    expect(response.json().incidentStatus).toBe(incident.status);
    expect(after.json().incidents[0].status).toBe(incident.status);
  });

  it('supports resident service requests and supervisor grant lifecycle', async () => {
    const request = await app.inject({
      method: 'POST',
      url: '/v1/homes/home-h01/service-requests',
      headers: adult,
      payload: { category: 'climate', summary: 'Проверить вентиляцию кабинета' },
    });
    expect(request.statusCode).toBe(200);
    const childDenied = await app.inject({
      method: 'POST',
      url: '/v1/homes/home-h01/service-requests',
      headers: child,
      payload: { category: 'other', summary: 'Недоступный запрос ребёнка' },
    });
    expect(childDenied.statusCode).toBe(403);
    const createdGrant = await app.inject({
      method: 'POST',
      url: '/v1/homes/home-h01/service-grants',
      headers: supervisor,
      payload: {
        purpose: 'Remote diagnostics',
        permissions: ['telemetry.read', 'diagnostics.run'],
        validFrom: '2026-08-13T12:00:00.000+00:00',
        validUntil: '2026-08-14T12:00:00.000+00:00',
      },
    });
    expect(createdGrant.statusCode).toBe(200);
    const revoked = await app.inject({
      method: 'POST',
      url: `/v1/homes/home-h01/service-grants/${createdGrant.json().grant.id}/revoke`,
      headers: supervisor,
    });
    expect(revoked.json().grant.revokedAt).toBeTruthy();
    const support = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/support',
      headers: adult,
    });
    expect(support.json().requests).toHaveLength(1);
    expect(support.json().grants.some((item: { revokedAt?: string }) => item.revokedAt)).toBe(true);
  });

  it('removes an expired guest membership from the home list and hides service details', async () => {
    const childSupport = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/support',
      headers: child,
    });
    expect(childSupport.statusCode).toBe(200);
    expect(childSupport.json().grants).toEqual([]);
    expect(childSupport.json().requests).toEqual([]);

    for (let day = 0; day < 7; day += 1) {
      const advance = await app.inject({
        method: 'POST',
        url: '/v1/simulator/control',
        headers: dispatcher,
        payload: { action: 'advance', milliseconds: 86_400_000 },
      });
      expect(advance.statusCode).toBe(200);
    }

    const homes = await app.inject({
      method: 'GET',
      url: '/v1/homes',
      headers: guest,
    });
    expect(homes.statusCode).toBe(200);
    expect(homes.json().items).toEqual([]);

    const snapshot = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/snapshot',
      headers: guest,
    });
    expect(snapshot.statusCode).toBe(403);
  });

  it('publishes home mode as an incremental change', async () => {
    const before = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/snapshot',
      headers: adult,
    });
    await app.inject({
      method: 'POST',
      url: '/v1/commands',
      headers: adult,
      payload: {
        homeId: 'home-h01',
        idempotencyKey: 'mode-away-incremental-001',
        intent: { kind: 'set_home_mode', mode: 'away' },
      },
    });
    await advance();
    const changes = await app.inject({
      method: 'GET',
      url: `/v1/homes/home-h01/changes?since=${before.json().revision}`,
      headers: adult,
    });
    expect(
      changes
        .json()
        .changes.some(
          (change: { resource: string; value: string }) =>
            change.resource === 'home_mode' && change.value === 'away',
        ),
    ).toBe(true);
    expect(
      changes
        .json()
        .changes.some((change: { resource: string }) => change.resource === 'cleaning_run'),
    ).toBe(true);
    expect(
      changes
        .json()
        .changes.some((change: { resource: string }) => change.resource === 'home_overlays'),
    ).toBe(true);
  });

  it('runs the H01 cleaning schedule once when virtual time crosses Friday 11:00 UTC', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/v1/simulator/control',
      headers: dispatcher,
      payload: { action: 'advance', milliseconds: 23 * 60 * 60 * 1000 },
    });
    expect(response.statusCode).toBe(200);
    const snapshot = await app.inject({
      method: 'GET',
      url: '/v1/homes/home-h01/snapshot',
      headers: adult,
    });
    expect(
      snapshot
        .json()
        .cleaningRuns.some(
          (run: { patternId: string; status: string }) =>
            run.patternId === 'cleaning-pattern-h01-floor-one' && run.status === 'running',
        ),
    ).toBe(true);
  });
});
