import { describe, expect, it } from 'vitest';

import {
  CONTRACT_VERSION,
  CommandSchema,
  ErrorEnvelopeSchema,
  HomeMembershipSchema,
  HomeSnapshotSchema,
  canTransitionCommand,
  isResidentActionAllowed,
} from './index';
import { canTransitionIncident, canTransitionWorkOrder } from './validation';

const membership = HomeMembershipSchema.parse({
  id: 'membership-h01-child',
  userId: 'user-h01-child',
  homeId: 'home-h01',
  role: 'child',
  scope: { homeId: 'home-h01', areaIds: ['area-h01-child'] },
  assignedAreaIds: ['area-h01-child'],
  active: true,
});

describe('wire contracts', () => {
  it('validates an atomic empty snapshot', () => {
    expect(
      HomeSnapshotSchema.parse({
        contractVersion: CONTRACT_VERSION,
        homeId: 'home-h01',
        revision: 0,
        generatedAt: '2026-08-13T12:00:00.000+00:00',
        recommendedPollMs: 5000,
        mode: 'home',
        overlays: [],
        states: [],
        activeCommands: [],
        cleaningRuns: [],
        incidents: [],
      }).homeId,
    ).toBe('home-h01');
  });

  it('rejects missing structured command intent fields', () => {
    expect(() =>
      CommandSchema.parse({
        id: 'command-h01-001',
        idempotencyKey: 'idem-h01-001',
        actorUserId: 'user-h01-adult',
        siteId: 'site-h01',
        intent: { kind: 'set_entity' },
        status: 'pending',
        submittedAt: '2026-08-13T12:00:00.000+00:00',
        updatedAt: '2026-08-13T12:00:00.000+00:00',
        revision: 0,
      }),
    ).toThrow();
  });

  it('keeps errors in a stable envelope', () => {
    expect(
      ErrorEnvelopeSchema.parse({
        contractVersion: CONTRACT_VERSION,
        error: {
          code: 'FORBIDDEN',
          message: 'Action is outside the current home scope',
          correlationId: 'corr-forbidden-001',
        },
      }).error.code,
    ).toBe('FORBIDDEN');
  });
});

describe('permission and lifecycle invariants', () => {
  it('allows a child preset only inside the assigned area', () => {
    const base = { membership, homeId: 'home-h01', at: '2026-08-13T12:00:00.000Z' };
    expect(
      isResidentActionAllowed({ ...base, action: 'cleaning.run_preset', areaId: 'area-h01-child' }),
    ).toBe(true);
    expect(
      isResidentActionAllowed({
        ...base,
        action: 'cleaning.run_preset',
        areaId: 'area-h01-kitchen',
      }),
    ).toBe(false);
    expect(isResidentActionAllowed({ ...base, action: 'cleaning.manage' })).toBe(false);
  });

  it('does not let terminal commands move backwards', () => {
    expect(canTransitionCommand('pending', 'accepted')).toBe(true);
    expect(canTransitionCommand('executing', 'partial')).toBe(true);
    expect(canTransitionCommand('succeeded', 'executing')).toBe(false);
    expect(canTransitionCommand('unknown', 'succeeded')).toBe(true);
  });

  it('requires incident evidence flow and permits reopening monitoring', () => {
    expect(canTransitionIncident('open', 'acknowledged')).toBe(true);
    expect(canTransitionIncident('acknowledged', 'resolved')).toBe(false);
    expect(canTransitionIncident('resolved', 'monitoring')).toBe(true);
    expect(canTransitionIncident('closed', 'open')).toBe(false);
  });

  it('prevents work orders from skipping evidence states', () => {
    expect(canTransitionWorkOrder('assigned', 'en_route')).toBe(true);
    expect(canTransitionWorkOrder('assigned', 'completed')).toBe(false);
    expect(canTransitionWorkOrder('monitoring', 'in_progress')).toBe(true);
  });
});
