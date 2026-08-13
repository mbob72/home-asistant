import datasetJson from '../../../data/generated/portfolio.dataset.json';

import {
  CONTRACT_VERSION,
  DatasetSchema,
  HomeChangesSchema,
  HomeSnapshotSchema,
  IncidentStatusSchema,
  WorkOrderStatusSchema,
  canTransitionIncident,
  canTransitionWorkOrder,
  isResidentActionAllowed,
  type AuditEvent,
  type Command,
  type Dataset,
  type HomeChanges,
  type HomeSnapshot,
  type ResidentAction,
} from '@home/contracts';

export class SimulatorError extends Error {
  constructor(
    readonly code:
      'AUTH_REQUIRED' | 'FORBIDDEN' | 'NOT_FOUND' | 'VALIDATION_FAILED' | 'VERSION_CONFLICT',
    message: string,
    readonly statusCode: number,
  ) {
    super(message);
  }
}

type Change = HomeChanges['changes'][number];
type ScheduledCommand = { commandId: string; dueAt: number; outcome: Command['status'] };
export type SimulatorOptions = {
  realtime?: boolean;
  wallClock?: () => number;
};
type ResidentServiceRequest = {
  id: string;
  homeId: string;
  category: 'climate' | 'cleaning' | 'safety' | 'other';
  summary: string;
  status: 'submitted' | 'in_progress' | 'completed';
  createdAt: string;
};

function clone<T>(value: T): T {
  return structuredClone(value);
}

function residentActionForCommand(
  intent: Command['intent'],
  entityCapability?: Dataset['entities'][number]['capability'],
  entityTarget?: Dataset['states'][number]['reported'],
): ResidentAction {
  switch (intent.kind) {
    case 'set_entity':
      if (entityCapability === 'temperature') return 'climate.control';
      if (
        entityCapability === 'lock' &&
        entityTarget?.kind === 'enum' &&
        entityTarget.value === 'unlocked'
      )
        return 'security.disarm';
      if (entityCapability === 'lock' || entityCapability === 'alarm') return 'security.arm';
      return 'light.control';
    case 'run_scene':
      return 'scene.run';
    case 'cleaning_control':
      return intent.action === 'start' ? 'cleaning.run_preset' : 'cleaning.manage';
    case 'set_home_mode':
      return 'mode.manage';
    case 'incident_transition':
    case 'work_order_transition':
      return 'service.request';
  }
}

export class HomeSimulator {
  private dataset: Dataset;
  private virtualNow: number;
  private paused = false;
  private commands = new Map<string, Command>();
  private idempotency = new Map<string, { fingerprint: string; commandId: string }>();
  private revisions = new Map<string, number>();
  private changes = new Map<string, { revision: number; change: Change }[]>();
  private scheduled: ScheduledCommand[] = [];
  private audits: AuditEvent[] = [];
  private nextOutcome: Command['status'] = 'succeeded';
  private commandSequence = 0;
  private serviceRequests: ResidentServiceRequest[] = [];
  private scheduledAutomationRuns = new Set<string>();
  private readonly realtime: boolean;
  private readonly wallClock: () => number;
  private lastWallClockAt: number;

  constructor(source: unknown = datasetJson, options: SimulatorOptions = {}) {
    this.dataset = DatasetSchema.parse(source);
    this.virtualNow = Date.parse(this.dataset.generatedAt);
    this.realtime = options.realtime ?? false;
    this.wallClock = options.wallClock ?? Date.now;
    this.lastWallClockAt = this.wallClock();
    for (const home of this.dataset.homes) {
      this.revisions.set(home.id, 1);
      this.changes.set(home.id, []);
    }
  }

  reset() {
    this.dataset = DatasetSchema.parse(datasetJson);
    this.virtualNow = Date.parse(this.dataset.generatedAt);
    this.lastWallClockAt = this.wallClock();
    this.paused = false;
    this.commands.clear();
    this.idempotency.clear();
    this.scheduled = [];
    this.audits = [];
    this.nextOutcome = 'succeeded';
    this.commandSequence = 0;
    this.serviceRequests = [];
    this.scheduledAutomationRuns.clear();
    this.revisions.clear();
    this.changes.clear();
    for (const home of this.dataset.homes) {
      this.revisions.set(home.id, 1);
      this.changes.set(home.id, []);
    }
    return this.status();
  }

  status() {
    return {
      now: new Date(this.virtualNow).toISOString(),
      paused: this.paused,
      seed: this.dataset.seed,
      pendingCommands: this.scheduled.length,
    };
  }

  pause(paused: boolean) {
    this.syncRealtimeClock();
    this.paused = paused;
    return this.status();
  }

  setNextCommandOutcome(outcome: 'succeeded' | 'partial' | 'failed' | 'unknown') {
    this.nextOutcome = outcome;
    return this.status();
  }

  advance(milliseconds: number) {
    this.syncRealtimeClock();
    const previousNow = this.virtualNow;
    if (!this.paused) this.virtualNow += milliseconds;
    this.processScheduledAutomations(previousNow, this.virtualNow);
    this.processDueCommands();
    return this.status();
  }

  session(userId: string) {
    const user = this.dataset.users.find((candidate) => candidate.id === userId);
    if (!user) throw new SimulatorError('AUTH_REQUIRED', 'Unknown demo identity', 401);
    return {
      contractVersion: CONTRACT_VERSION,
      user: clone(user),
      residentMemberships: clone(
        this.dataset.memberships.filter((membership) => membership.userId === userId),
      ),
      serviceAssignments: clone(
        this.dataset.serviceAssignments.filter((assignment) => assignment.userId === userId),
      ),
    };
  }

  listHomes(userId: string) {
    const session = this.session(userId);
    const at = new Date(this.virtualNow).toISOString();
    const activeResidentMemberships = session.residentMemberships.filter((membership) =>
      isResidentActionAllowed({ membership, action: 'home.read', homeId: membership.homeId, at }),
    );
    const residentHomeIds = new Set(
      activeResidentMemberships.map((membership) => membership.homeId),
    );
    const serviceSiteIds = new Set(
      session.serviceAssignments.flatMap((assignment) => assignment.siteIds),
    );
    return this.dataset.homes
      .filter((home) => residentHomeIds.has(home.id) || serviceSiteIds.has(home.siteId))
      .map((home) => ({
        home: clone(home),
        site: clone(this.required(this.dataset.sites, home.siteId, 'site')),
        membership: clone(
          activeResidentMemberships.find((membership) => membership.homeId === home.id),
        ),
      }));
  }

  portfolio(userId: string) {
    const session = this.session(userId);
    const siteIds = new Set(session.serviceAssignments.flatMap((assignment) => assignment.siteIds));
    if (siteIds.size === 0)
      throw new SimulatorError('FORBIDDEN', 'Service assignment required', 403);
    return {
      contractVersion: CONTRACT_VERSION,
      sites: clone(this.dataset.sites.filter((site) => siteIds.has(site.id))),
      incidents: clone(this.dataset.incidents.filter((incident) => siteIds.has(incident.siteId))),
      workOrders: clone(this.dataset.workOrders.filter((order) => siteIds.has(order.siteId))),
    };
  }

  catalog(userId: string, homeId: string) {
    this.requireHomeAccess(userId, homeId);
    const home = this.required(this.dataset.homes, homeId, 'home');
    const membership = this.dataset.memberships.find(
      (candidate) => candidate.userId === userId && candidate.homeId === homeId && candidate.active,
    );
    const scopedAreaIds = membership?.scope.areaIds ? new Set(membership.scope.areaIds) : undefined;
    const allFloorIds = new Set(
      this.dataset.floors.filter((floor) => floor.homeId === homeId).map((floor) => floor.id),
    );
    const visibleAreas = this.dataset.areas.filter(
      (area) => allFloorIds.has(area.floorId) && (!scopedAreaIds || scopedAreaIds.has(area.id)),
    );
    const visibleAreaIds = new Set(visibleAreas.map((area) => area.id));
    const visibleFloorIds = new Set(visibleAreas.map((area) => area.floorId));
    const visibleEntities = this.dataset.entities.filter(
      (entity) =>
        entity.homeId === homeId && (!scopedAreaIds || visibleAreaIds.has(entity.areaId ?? '')),
    );
    const visibleEntityIds = new Set(visibleEntities.map((entity) => entity.id));
    return {
      contractVersion: CONTRACT_VERSION,
      home: clone(home),
      floors: clone(
        this.dataset.floors.filter(
          (floor) => floor.homeId === homeId && visibleFloorIds.has(floor.id),
        ),
      ),
      areas: clone(visibleAreas),
      devices: clone(
        this.dataset.devices.filter(
          (device) =>
            device.homeId === homeId && (!scopedAreaIds || visibleAreaIds.has(device.areaId ?? '')),
        ),
      ),
      entities: clone(visibleEntities),
      scenes: clone(
        this.dataset.scenes.filter(
          (scene) =>
            scene.homeId === homeId &&
            (!membership || scene.publishedForRoles.includes(membership.role)) &&
            scene.steps.every((step) => visibleEntityIds.has(step.entityId)),
        ),
      ),
      automations: clone(
        this.dataset.automations.filter(
          (automation) =>
            automation.homeId === homeId &&
            (!scopedAreaIds ||
              ((automation.trigger.kind !== 'entity' ||
                visibleEntityIds.has(automation.trigger.entityId)) &&
                automation.conditions.every((condition) =>
                  visibleEntityIds.has(condition.entityId),
                ) &&
                automation.actions.every((action) =>
                  'entityId' in action
                    ? visibleEntityIds.has(action.entityId)
                    : this.dataset.cleaningPatterns.some(
                        (pattern) =>
                          pattern.id === action.cleaningPatternId &&
                          pattern.areaIds.every((areaId) => visibleAreaIds.has(areaId)),
                      ),
                ))),
        ),
      ),
      cleaningPatterns: clone(
        this.dataset.cleaningPatterns.filter(
          (pattern) =>
            pattern.homeId === homeId &&
            (!membership || pattern.publishedForRoles.includes(membership.role)) &&
            pattern.areaIds.every((areaId) => visibleAreaIds.has(areaId)),
        ),
      ),
    };
  }

  plan(userId: string, homeId: string, floorId: string) {
    this.requireHomeAccess(userId, homeId);
    const floor = this.required(this.dataset.floors, floorId, 'floor');
    if (floor.homeId !== homeId) throw new SimulatorError('NOT_FOUND', 'Floor not in home', 404);
    const source = this.requiredBy(this.dataset.plans, (item) => item.floorId === floorId, 'plan');
    const membership = this.dataset.memberships.find(
      (candidate) => candidate.userId === userId && candidate.homeId === homeId && candidate.active,
    );
    const scopedAreaIds = membership?.scope.areaIds ? new Set(membership.scope.areaIds) : undefined;
    const plan = scopedAreaIds
      ? {
          ...source,
          areas: source.areas.filter((area) => scopedAreaIds.has(area.areaId)),
          devicePlacements: source.devicePlacements.filter(
            (placement) => placement.areaId && scopedAreaIds.has(placement.areaId),
          ),
        }
      : source;
    return {
      contractVersion: CONTRACT_VERSION,
      plan: clone(plan),
    };
  }

  snapshot(userId: string, homeId: string): HomeSnapshot {
    const membership = this.requireResidentHomeAccess(userId, homeId);
    this.syncRealtimeClock();
    this.processDueCommands();
    const home = this.required(this.dataset.homes, homeId, 'home');
    const siteId = home.siteId;
    return HomeSnapshotSchema.parse({
      contractVersion: CONTRACT_VERSION,
      homeId,
      revision: this.revisions.get(homeId) ?? 1,
      generatedAt: new Date(this.virtualNow).toISOString(),
      recommendedPollMs: 5000,
      mode: home.primaryMode,
      overlays: home.overlays,
      states: this.dataset.states.filter((state) => {
        const entity = this.dataset.entities.find(
          (candidate) => candidate.homeId === homeId && candidate.id === state.entityId,
        );
        return entity ? this.isAreaVisible(membership, entity.areaId) : false;
      }),
      activeCommands: [...this.commands.values()].filter(
        (command) =>
          command.homeId === homeId &&
          !this.isTerminal(command.status) &&
          (membership.role === 'adult' ||
            membership.role === 'supervisor' ||
            command.actorUserId === userId),
      ),
      cleaningRuns: this.dataset.cleaningRuns.filter((run) => {
        const pattern = this.dataset.cleaningPatterns.find((item) => item.id === run.patternId);
        return (
          run.homeId === homeId &&
          pattern?.areaIds.every((areaId) => this.isAreaVisible(membership, areaId))
        );
      }),
      incidents: this.dataset.incidents
        .filter((incident) => incident.siteId === siteId)
        .map(({ serviceSummary: _private, ...incident }) => incident),
    });
  }

  homeChanges(userId: string, homeId: string, since: number): HomeChanges {
    const membership = this.requireResidentHomeAccess(userId, homeId);
    this.syncRealtimeClock();
    this.processDueCommands();
    const toRevision = this.revisions.get(homeId) ?? 1;
    return HomeChangesSchema.parse({
      contractVersion: CONTRACT_VERSION,
      homeId,
      fromRevision: since,
      toRevision,
      generatedAt: new Date(this.virtualNow).toISOString(),
      recommendedPollMs: 5000,
      changes: (this.changes.get(homeId) ?? [])
        .filter((entry) => entry.revision > since)
        .map((entry) => entry.change)
        .filter((change) => this.isChangeVisible(change, membership, userId)),
    });
  }

  history(userId: string, homeId: string, entityId: string, hours = 24) {
    this.requireHomeAccess(userId, homeId);
    const entity = this.required(this.dataset.entities, entityId, 'entity');
    if (entity.homeId !== homeId) throw new SimulatorError('NOT_FOUND', 'Entity not in home', 404);
    const membership = this.dataset.memberships.find(
      (candidate) => candidate.userId === userId && candidate.homeId === homeId && candidate.active,
    );
    if (membership && !this.isAreaVisible(membership, entity.areaId)) {
      throw new SimulatorError('FORBIDDEN', 'Entity is outside area scope', 403);
    }
    const state = this.requiredBy(
      this.dataset.states,
      (candidate) => candidate.entityId === entityId,
      'state',
    );
    const points = Array.from({ length: Math.min(hours, 168) }, (_, index) => ({
      at: new Date(this.virtualNow - (Math.min(hours, 168) - index) * 3_600_000).toISOString(),
      value:
        state.reported.kind === 'number'
          ? { ...state.reported, value: state.reported.value + ((index % 7) - 3) / 10 }
          : state.reported,
      quality: state.quality,
    }));
    return { contractVersion: CONTRACT_VERSION, entityId, points };
  }

  submitCommand(
    userId: string,
    input: { homeId: string; idempotencyKey: string; intent: Command['intent'] },
  ): Command {
    this.syncRealtimeClock();
    const membership = this.requireResidentHomeAccess(userId, input.homeId);
    const home = this.required(this.dataset.homes, input.homeId, 'home');
    let areaId: string | undefined;
    let entityCapability: Dataset['entities'][number]['capability'] | undefined;
    if (input.intent.kind === 'set_entity') {
      const entity = this.required(this.dataset.entities, input.intent.entityId, 'entity');
      if (entity.homeId !== input.homeId)
        throw new SimulatorError('FORBIDDEN', 'Entity is outside command home', 403);
      areaId = entity.areaId;
      entityCapability = entity.capability;
    }
    if (input.intent.kind === 'run_scene') {
      const scene = this.required(this.dataset.scenes, input.intent.sceneId, 'scene');
      if (scene.homeId !== input.homeId)
        throw new SimulatorError('FORBIDDEN', 'Scene is outside command home', 403);
      if (!scene.publishedForRoles.includes(membership.role))
        throw new SimulatorError('FORBIDDEN', 'Scene is not published for current role', 403);
      for (const step of scene.steps) {
        const entity = this.required(this.dataset.entities, step.entityId, 'entity');
        if (
          !isResidentActionAllowed({
            membership,
            action: 'scene.run',
            homeId: input.homeId,
            areaId: entity.areaId,
            at: new Date(this.virtualNow).toISOString(),
          })
        ) {
          throw new SimulatorError('FORBIDDEN', 'Scene exceeds area scope', 403);
        }
      }
    }
    if (input.intent.kind === 'cleaning_control' && input.intent.patternId) {
      const pattern = this.required(
        this.dataset.cleaningPatterns,
        input.intent.patternId,
        'cleaning pattern',
      );
      if (pattern.homeId !== input.homeId)
        throw new SimulatorError('FORBIDDEN', 'Cleaning pattern is outside command home', 403);
      if (!pattern.publishedForRoles.includes(membership.role))
        throw new SimulatorError(
          'FORBIDDEN',
          'Cleaning pattern is not published for current role',
          403,
        );
      if (
        !pattern.areaIds.every((patternAreaId) =>
          isResidentActionAllowed({
            membership,
            action: 'cleaning.run_preset',
            homeId: input.homeId,
            areaId: patternAreaId,
            at: new Date(this.virtualNow).toISOString(),
          }),
        )
      ) {
        throw new SimulatorError('FORBIDDEN', 'Cleaning pattern exceeds area scope', 403);
      }
    }
    if (input.intent.kind === 'cleaning_control') {
      if (input.intent.action === 'start' && !input.intent.patternId) {
        throw new SimulatorError(
          'VALIDATION_FAILED',
          'patternId is required to start cleaning',
          422,
        );
      }
      if (input.intent.action === 'start') {
        const activeRobotIds = new Set(
          this.dataset.cleaningRuns
            .filter(
              (run) =>
                run.homeId === input.homeId &&
                ['queued', 'running', 'paused', 'blocked', 'returning'].includes(run.status),
            )
            .map((run) => run.robotDeviceId),
        );
        const hasAvailableRobot = this.dataset.devices.some(
          (device) =>
            device.homeId === input.homeId &&
            device.kind === 'cleaning_robot' &&
            !activeRobotIds.has(device.id),
        );
        if (!hasAvailableRobot)
          throw new SimulatorError('VALIDATION_FAILED', 'No cleaning robot is available', 422);
      }
      if (input.intent.action !== 'start') {
        if (!input.intent.runId)
          throw new SimulatorError(
            'VALIDATION_FAILED',
            'runId is required to control cleaning',
            422,
          );
        const run = this.required(this.dataset.cleaningRuns, input.intent.runId, 'cleaning run');
        if (run.homeId !== input.homeId)
          throw new SimulatorError('FORBIDDEN', 'Cleaning run is outside command home', 403);
        if (
          (input.intent.action === 'resume' || input.intent.action === 'skip') &&
          run.status === 'blocked' &&
          run.blockedReason === 'maintenance'
        ) {
          throw new SimulatorError(
            'VALIDATION_FAILED',
            'Robot maintenance must be resolved by service',
            422,
          );
        }
        const allowedStatuses: Partial<Record<typeof input.intent.action, string[]>> = {
          pause: ['running'],
          resume: ['paused', 'blocked'],
          skip: ['running', 'paused', 'blocked'],
          return: ['running', 'paused', 'blocked'],
          cancel: ['queued', 'running', 'paused', 'blocked', 'returning'],
        };
        if (!allowedStatuses[input.intent.action]?.includes(run.status)) {
          throw new SimulatorError(
            'VALIDATION_FAILED',
            `Cannot ${input.intent.action} cleaning in ${run.status}`,
            422,
          );
        }
      }
    }
    const action = residentActionForCommand(
      input.intent,
      entityCapability,
      input.intent.kind === 'set_entity' ? input.intent.target : undefined,
    );
    if (
      !isResidentActionAllowed({
        membership,
        action,
        homeId: input.homeId,
        areaId,
        at: new Date(this.virtualNow).toISOString(),
      })
    ) {
      throw new SimulatorError(
        'FORBIDDEN',
        `Role ${membership.role} cannot perform ${action}`,
        403,
      );
    }
    if (input.intent.kind === 'set_entity') {
      const entity = this.required(this.dataset.entities, input.intent.entityId, 'entity');
      this.validateWritableTarget(entity, input.intent.target);
      if (
        entity.capability === 'temperature' &&
        (membership.role === 'child' || membership.role === 'guest') &&
        input.intent.target.kind === 'number' &&
        (input.intent.target.value < 18 || input.intent.target.value > 24)
      ) {
        throw new SimulatorError(
          'VALIDATION_FAILED',
          'Temperature is outside the delegated 18–24 °C range',
          422,
        );
      }
    }
    const key = `${userId}:${input.idempotencyKey}`;
    const fingerprint = JSON.stringify(input);
    const previous = this.idempotency.get(key);
    if (previous) {
      if (previous.fingerprint !== fingerprint) {
        throw new SimulatorError(
          'VERSION_CONFLICT',
          'Idempotency key reused for another intent',
          409,
        );
      }
      return clone(this.commands.get(previous.commandId)!);
    }
    this.commandSequence += 1;
    const now = new Date(this.virtualNow).toISOString();
    const command: Command = {
      id: `command-${String(this.commandSequence).padStart(6, '0')}`,
      idempotencyKey: input.idempotencyKey,
      actorUserId: userId,
      homeId: input.homeId,
      siteId: home.siteId,
      intent: clone(input.intent),
      status: 'accepted',
      submittedAt: now,
      updatedAt: now,
      revision: 1,
    };
    this.commands.set(command.id, command);
    this.idempotency.set(key, { fingerprint, commandId: command.id });
    this.record(input.homeId, { resource: 'command', operation: 'upsert', value: clone(command) });
    if (input.intent.kind === 'set_entity') {
      const intent = input.intent;
      const state = this.requiredBy(
        this.dataset.states,
        (candidate) => candidate.entityId === intent.entityId,
        'state',
      );
      state.desired = clone(intent.target);
      state.revision += 1;
      this.record(input.homeId, {
        resource: 'entity_state',
        operation: 'upsert',
        value: clone(state),
      });
    }
    this.scheduled.push({
      commandId: command.id,
      dueAt: this.virtualNow + 1000,
      outcome: this.nextOutcome,
    });
    this.addAudit(userId, home.siteId, 'command.submit', 'command', command.id, 'allowed');
    this.nextOutcome = 'succeeded';
    return clone(command);
  }

  transitionIncident(userId: string, incidentId: string, target: string, expectedRevision: number) {
    const incident = this.required(this.dataset.incidents, incidentId, 'incident');
    this.requireServiceSiteAccess(userId, incident.siteId);
    const parsedTarget = IncidentStatusSchema.parse(target);
    if (incident.revision !== expectedRevision)
      throw new SimulatorError('VERSION_CONFLICT', 'Incident revision changed', 409);
    if (!canTransitionIncident(incident.status, parsedTarget))
      throw new SimulatorError('VALIDATION_FAILED', 'Illegal incident transition', 422);
    incident.status = parsedTarget;
    incident.revision += 1;
    this.addAudit(
      userId,
      incident.siteId,
      'incident.transition',
      'incident',
      incident.id,
      'allowed',
    );
    return clone(incident);
  }

  transitionWorkOrder(userId: string, orderId: string, target: string, expectedRevision: number) {
    const order = this.required(this.dataset.workOrders, orderId, 'work order');
    this.requireServiceSiteAccess(userId, order.siteId);
    const parsedTarget = WorkOrderStatusSchema.parse(target);
    if (order.revision !== expectedRevision)
      throw new SimulatorError('VERSION_CONFLICT', 'Work order revision changed', 409);
    if (!canTransitionWorkOrder(order.status, parsedTarget))
      throw new SimulatorError('VALIDATION_FAILED', 'Illegal work order transition', 422);
    order.status = parsedTarget;
    order.revision += 1;
    this.addAudit(userId, order.siteId, 'work_order.transition', 'work_order', order.id, 'allowed');
    return clone(order);
  }

  upsertScene(
    userId: string,
    homeId: string,
    sceneId: string,
    input: Omit<Dataset['scenes'][number], 'id' | 'homeId' | 'version'> & {
      expectedVersion: number;
    },
  ) {
    const membership = this.requireResidentHomeAccess(userId, homeId);
    if (
      !isResidentActionAllowed({
        membership,
        action: 'scene.manage',
        homeId,
        at: new Date(this.virtualNow).toISOString(),
      })
    ) {
      throw new SimulatorError('FORBIDDEN', 'Role cannot manage scenes', 403);
    }
    for (const step of input.steps) {
      const entity = this.required(this.dataset.entities, step.entityId, 'entity');
      if (entity.homeId !== homeId)
        throw new SimulatorError('FORBIDDEN', 'Scene step is outside home', 403);
      this.validateWritableTarget(entity, step.target);
    }
    const existing = this.dataset.scenes.find((scene) => scene.id === sceneId);
    if (existing && existing.homeId !== homeId)
      throw new SimulatorError('FORBIDDEN', 'Scene is outside home', 403);
    const currentVersion = existing?.version ?? 0;
    if (currentVersion !== input.expectedVersion)
      throw new SimulatorError('VERSION_CONFLICT', 'Scene version changed', 409);
    const { expectedVersion: _expected, ...values } = input;
    const next = { id: sceneId, homeId, version: currentVersion + 1, ...values };
    if (existing) Object.assign(existing, next);
    else this.dataset.scenes.push(next);
    const siteId = this.required(this.dataset.homes, homeId, 'home').siteId;
    this.addAudit(userId, siteId, 'scene.upsert', 'scene', sceneId, 'allowed');
    return clone(next);
  }

  upsertAutomation(
    userId: string,
    homeId: string,
    automationId: string,
    input: Omit<Dataset['automations'][number], 'id' | 'homeId' | 'version'> & {
      expectedVersion: number;
    },
  ) {
    const membership = this.requireResidentHomeAccess(userId, homeId);
    if (
      !isResidentActionAllowed({
        membership,
        action: 'automation.manage',
        homeId,
        at: new Date(this.virtualNow).toISOString(),
      })
    ) {
      throw new SimulatorError('FORBIDDEN', 'Role cannot manage automations', 403);
    }
    for (const condition of input.conditions) {
      const entity = this.required(this.dataset.entities, condition.entityId, 'entity');
      if (entity.homeId !== homeId)
        throw new SimulatorError('FORBIDDEN', 'Automation references another home', 403);
    }
    for (const action of input.actions) {
      if ('entityId' in action) {
        const entity = this.required(this.dataset.entities, action.entityId, 'entity');
        if (entity.homeId !== homeId)
          throw new SimulatorError('FORBIDDEN', 'Automation references another home', 403);
        this.validateWritableTarget(entity, action.target);
      } else {
        const pattern = this.required(
          this.dataset.cleaningPatterns,
          action.cleaningPatternId,
          'cleaning pattern',
        );
        if (pattern.homeId !== homeId)
          throw new SimulatorError('FORBIDDEN', 'Automation references another home', 403);
      }
    }
    if (input.trigger.kind === 'entity') {
      const entity = this.required(this.dataset.entities, input.trigger.entityId, 'entity');
      if (entity.homeId !== homeId)
        throw new SimulatorError('FORBIDDEN', 'Automation trigger references another home', 403);
    }
    const existing = this.dataset.automations.find((item) => item.id === automationId);
    if (existing && existing.homeId !== homeId)
      throw new SimulatorError('FORBIDDEN', 'Automation is outside home', 403);
    const currentVersion = existing?.version ?? 0;
    if (currentVersion !== input.expectedVersion)
      throw new SimulatorError('VERSION_CONFLICT', 'Automation version changed', 409);
    const { expectedVersion: _expected, ...values } = input;
    const next = { id: automationId, homeId, version: currentVersion + 1, ...values };
    if (existing) Object.assign(existing, next);
    else this.dataset.automations.push(next);
    const siteId = this.required(this.dataset.homes, homeId, 'home').siteId;
    this.addAudit(userId, siteId, 'automation.upsert', 'automation', automationId, 'allowed');
    return clone(next);
  }

  deleteAutomation(userId: string, homeId: string, automationId: string, expectedVersion: number) {
    const membership = this.requireResidentHomeAccess(userId, homeId);
    if (
      !isResidentActionAllowed({
        membership,
        action: 'automation.manage',
        homeId,
        at: new Date(this.virtualNow).toISOString(),
      })
    ) {
      throw new SimulatorError('FORBIDDEN', 'Role cannot manage automations', 403);
    }
    const index = this.dataset.automations.findIndex((item) => item.id === automationId);
    if (index < 0) throw new SimulatorError('NOT_FOUND', 'Unknown automation', 404);
    const automation = this.dataset.automations[index];
    if (automation.homeId !== homeId)
      throw new SimulatorError('FORBIDDEN', 'Automation is outside home', 403);
    if (automation.version !== expectedVersion)
      throw new SimulatorError('VERSION_CONFLICT', 'Automation version changed', 409);
    this.dataset.automations.splice(index, 1);
    const siteId = this.required(this.dataset.homes, homeId, 'home').siteId;
    this.addAudit(userId, siteId, 'automation.delete', 'automation', automationId, 'allowed');
    return automationId;
  }

  residentSupport(userId: string, homeId: string) {
    const membership = this.requireResidentHomeAccess(userId, homeId);
    const home = this.required(this.dataset.homes, homeId, 'home');
    const site = this.required(this.dataset.sites, home.siteId, 'site');
    const canManageService = membership.role === 'adult' || membership.role === 'supervisor';
    return {
      homeId,
      contractActive: this.dataset.contracts.some(
        (contract) => contract.siteId === home.siteId && contract.active,
      ),
      serviceStatus: site.status === 'offline' ? ('unavailable' as const) : ('available' as const),
      grants: canManageService
        ? clone(this.dataset.grants.filter((grant) => grant.homeId === homeId))
        : [],
      requests: canManageService
        ? clone(this.serviceRequests.filter((request) => request.homeId === homeId))
        : [],
    };
  }

  createServiceRequest(
    userId: string,
    homeId: string,
    input: Pick<ResidentServiceRequest, 'category' | 'summary'>,
  ) {
    const membership = this.requireResidentHomeAccess(userId, homeId);
    if (
      !isResidentActionAllowed({
        membership,
        action: 'service.request',
        homeId,
        at: new Date(this.virtualNow).toISOString(),
      })
    ) {
      throw new SimulatorError('FORBIDDEN', 'Role cannot create service requests', 403);
    }
    const request: ResidentServiceRequest = {
      id: `service-request-${String(this.serviceRequests.length + 1).padStart(6, '0')}`,
      homeId,
      category: input.category,
      summary: input.summary,
      status: 'submitted',
      createdAt: new Date(this.virtualNow).toISOString(),
    };
    this.serviceRequests.push(request);
    const siteId = this.required(this.dataset.homes, homeId, 'home').siteId;
    this.addAudit(
      userId,
      siteId,
      'service_request.create',
      'service_request',
      request.id,
      'allowed',
    );
    return clone(request);
  }

  createServiceGrant(
    userId: string,
    homeId: string,
    input: Pick<Dataset['grants'][number], 'purpose' | 'permissions' | 'validFrom' | 'validUntil'>,
  ) {
    const membership = this.requireResidentHomeAccess(userId, homeId);
    if (
      !isResidentActionAllowed({
        membership,
        action: 'service.grant',
        homeId,
        at: new Date(this.virtualNow).toISOString(),
      })
    ) {
      throw new SimulatorError('FORBIDDEN', 'Role cannot grant service access', 403);
    }
    if (Date.parse(input.validUntil) <= Date.parse(input.validFrom))
      throw new SimulatorError('VALIDATION_FAILED', 'Grant end must be after start', 422);
    const grant: Dataset['grants'][number] = {
      id: `grant-resident-${String(this.dataset.grants.length + 1).padStart(4, '0')}`,
      homeId,
      issuedByMembershipId: membership.id,
      ...input,
    };
    this.dataset.grants.push(grant);
    const siteId = this.required(this.dataset.homes, homeId, 'home').siteId;
    this.addAudit(userId, siteId, 'grant.create', 'grant', grant.id, 'allowed');
    return clone(grant);
  }

  revokeServiceGrant(userId: string, homeId: string, grantId: string) {
    const membership = this.requireResidentHomeAccess(userId, homeId);
    if (
      !isResidentActionAllowed({
        membership,
        action: 'service.grant',
        homeId,
        at: new Date(this.virtualNow).toISOString(),
      })
    ) {
      throw new SimulatorError('FORBIDDEN', 'Role cannot revoke service access', 403);
    }
    const grant = this.required(this.dataset.grants, grantId, 'service grant');
    if (grant.homeId !== homeId)
      throw new SimulatorError('FORBIDDEN', 'Grant is outside home', 403);
    grant.revokedAt = new Date(this.virtualNow).toISOString();
    const siteId = this.required(this.dataset.homes, homeId, 'home').siteId;
    this.addAudit(userId, siteId, 'grant.revoke', 'grant', grant.id, 'allowed');
    return clone(grant);
  }

  acknowledgeResidentIncident(userId: string, homeId: string, incidentId: string) {
    this.requireResidentHomeAccess(userId, homeId);
    const home = this.required(this.dataset.homes, homeId, 'home');
    const incident = this.required(this.dataset.incidents, incidentId, 'incident');
    if (incident.siteId !== home.siteId)
      throw new SimulatorError('FORBIDDEN', 'Incident is outside home', 403);
    const acknowledgedAt = new Date(this.virtualNow).toISOString();
    this.addAudit(
      userId,
      home.siteId,
      'incident.resident_acknowledge',
      'incident',
      incident.id,
      'allowed',
    );
    return {
      incidentId,
      incidentStatus: incident.status,
      acknowledgedByResident: true as const,
      acknowledgedAt,
    };
  }

  audit(userId: string, siteId: string) {
    this.requireServiceSiteAccess(userId, siteId);
    return clone(this.audits.filter((event) => event.siteId === siteId));
  }

  residentActivity(userId: string, homeId: string) {
    const membership = this.requireResidentHomeAccess(userId, homeId);
    const siteId = this.required(this.dataset.homes, homeId, 'home').siteId;
    return this.audits
      .filter(
        (event) =>
          event.siteId === siteId &&
          (membership.role === 'adult' ||
            membership.role === 'supervisor' ||
            event.actorUserId === userId),
      )
      .map((event) => ({
        id: event.id,
        action: event.action,
        subjectType: event.subjectType,
        subjectId: event.subjectId,
        occurredAt: event.occurredAt,
        outcome: event.outcome,
        actor: event.actorUserId === userId ? ('you' as const) : ('household' as const),
      }));
  }

  private processDueCommands() {
    const due = this.scheduled.filter((item) => item.dueAt <= this.virtualNow);
    this.scheduled = this.scheduled.filter((item) => item.dueAt > this.virtualNow);
    for (const item of due) {
      const command = this.commands.get(item.commandId);
      if (!command || !command.homeId) continue;
      command.status = item.outcome;
      command.updatedAt = new Date(this.virtualNow).toISOString();
      command.revision += 1;
      if (item.outcome === 'failed') command.errorCode = 'SIMULATED_FAILURE';
      if (item.outcome === 'unknown') {
        this.scheduled.push({
          commandId: command.id,
          dueAt: this.virtualNow + 5000,
          outcome: 'succeeded',
        });
      }
      this.applySuccessfulIntent(command);
      if (item.outcome === 'failed' && command.intent.kind === 'set_entity') {
        const intent = command.intent;
        const state = this.requiredBy(
          this.dataset.states,
          (candidate) => candidate.entityId === intent.entityId,
          'state',
        );
        state.desired = undefined;
        state.revision += 1;
        this.record(command.homeId, {
          resource: 'entity_state',
          operation: 'upsert',
          value: clone(state),
        });
      }
      this.record(command.homeId, {
        resource: 'command',
        operation: 'upsert',
        value: clone(command),
      });
      this.addAudit(
        command.actorUserId,
        command.siteId,
        'command.outcome',
        'command',
        command.id,
        command.status === 'succeeded'
          ? 'allowed'
          : command.status === 'partial'
            ? 'partial'
            : 'failed',
      );
    }
  }

  private syncRealtimeClock() {
    if (!this.realtime) return;
    const wallNow = this.wallClock();
    const elapsed = Math.max(0, wallNow - this.lastWallClockAt);
    this.lastWallClockAt = wallNow;
    if (this.paused || elapsed === 0) return;
    const previousNow = this.virtualNow;
    this.virtualNow += elapsed;
    this.processScheduledAutomations(previousNow, this.virtualNow);
  }

  private processScheduledAutomations(from: number, to: number) {
    if (to <= from) return;
    const scheduled = this.dataset.automations.filter(
      (automation) => automation.enabled && automation.trigger.kind === 'schedule',
    );
    const firstMinute = Math.floor(from / 60_000) * 60_000 + 60_000;
    for (let instant = firstMinute; instant <= to; instant += 60_000) {
      const date = new Date(instant);
      for (const automation of scheduled) {
        if (automation.trigger.kind !== 'schedule') continue;
        const [minute, hour, , , days] = automation.trigger.cron.split(' ');
        const allowedDays = days?.split(',').map(Number) ?? [];
        if (
          Number(minute) !== date.getUTCMinutes() ||
          Number(hour) !== date.getUTCHours() ||
          (!days?.includes('*') && !allowedDays.includes(date.getUTCDay()))
        ) {
          continue;
        }
        const runKey = `${automation.id}:${date.toISOString()}`;
        if (this.scheduledAutomationRuns.has(runKey)) continue;
        this.scheduledAutomationRuns.add(runKey);
        const siteId = this.required(this.dataset.homes, automation.homeId, 'home').siteId;
        let outcome: AuditEvent['outcome'] = 'allowed';
        for (const action of automation.actions) {
          if ('cleaningPatternId' in action) {
            const run = this.createCleaningRun(
              automation.homeId,
              action.cleaningPatternId,
              `cleaning-run-${automation.id}-${Math.floor(instant / 60_000)}`,
            );
            if (!run) outcome = 'failed';
          }
        }
        const supervisor = this.dataset.memberships.find(
          (membership) =>
            membership.homeId === automation.homeId && membership.role === 'supervisor',
        );
        this.addAudit(
          supervisor?.userId ?? 'system-automation',
          siteId,
          `automation.schedule:${automation.summary}`,
          'automation',
          automation.id,
          outcome,
        );
      }
    }
  }

  private applySuccessfulIntent(command: Command) {
    if ((command.status !== 'succeeded' && command.status !== 'partial') || !command.homeId) return;
    if (command.intent.kind === 'set_entity') {
      const intent = command.intent;
      const state = this.requiredBy(
        this.dataset.states,
        (candidate) => candidate.entityId === intent.entityId,
        'state',
      );
      state.reported = clone(intent.target);
      state.desired = undefined;
      state.quality = 'good';
      state.observedAt = new Date(this.virtualNow).toISOString();
      state.revision += 1;
      this.record(command.homeId, {
        resource: 'entity_state',
        operation: 'upsert',
        value: clone(state),
      });
    }
    if (command.intent.kind === 'set_home_mode') {
      this.required(this.dataset.homes, command.homeId, 'home').primaryMode = command.intent.mode;
      this.record(command.homeId, {
        resource: 'home_mode',
        operation: 'upsert',
        value: command.intent.mode,
      });
      this.applyModeAutomations(command.actorUserId, command.homeId, command.intent.mode);
    }
    if (command.intent.kind === 'run_scene' && !command.intent.preview) {
      const scene = this.required(this.dataset.scenes, command.intent.sceneId, 'scene');
      const steps = command.status === 'partial' ? scene.steps.slice(0, 1) : scene.steps;
      for (const step of steps) {
        const state = this.requiredBy(
          this.dataset.states,
          (candidate) => candidate.entityId === step.entityId,
          'state',
        );
        state.reported = clone(step.target);
        state.desired = undefined;
        state.quality = 'good';
        state.observedAt = new Date(this.virtualNow).toISOString();
        state.revision += 1;
        this.record(command.homeId, {
          resource: 'entity_state',
          operation: 'upsert',
          value: clone(state),
        });
      }
    }
    if (command.intent.kind === 'cleaning_control') {
      const intent = command.intent;
      if (intent.action === 'start' && intent.patternId) {
        this.createCleaningRun(
          command.homeId,
          intent.patternId,
          `cleaning-run-${command.id}`,
          command.status === 'partial',
        );
      } else if (intent.runId) {
        const run = this.required(this.dataset.cleaningRuns, intent.runId, 'cleaning run');
        const pattern = this.required(
          this.dataset.cleaningPatterns,
          run.patternId,
          'cleaning pattern',
        );
        if (intent.action === 'pause') run.status = 'paused';
        if (intent.action === 'resume') {
          run.status = 'running';
          run.blockedReason = undefined;
        }
        if (intent.action === 'skip' && run.currentAreaId) {
          run.skippedAreaIds.push(run.currentAreaId);
          const nextArea = pattern.areaIds.find(
            (areaId) =>
              !run.completedAreaIds.includes(areaId) && !run.skippedAreaIds.includes(areaId),
          );
          run.currentAreaId = nextArea;
          run.status = nextArea ? 'running' : 'completed';
        }
        if (intent.action === 'return') run.status = 'returning';
        if (intent.action === 'cancel') run.status = 'cancelled';
        run.revision += 1;
        this.record(command.homeId, {
          resource: 'cleaning_run',
          operation: 'upsert',
          value: clone(run),
        });
        if (run.status === 'cancelled' || run.status === 'completed') {
          this.refreshCleaningOverlay(command.homeId);
        }
      }
    }
  }

  private createCleaningRun(homeId: string, patternId: string, runId: string, partial = false) {
    const pattern = this.required(this.dataset.cleaningPatterns, patternId, 'cleaning pattern');
    const activeRobotIds = new Set(
      this.dataset.cleaningRuns
        .filter(
          (run) =>
            run.homeId === homeId &&
            ['queued', 'running', 'paused', 'blocked', 'returning'].includes(run.status),
        )
        .map((run) => run.robotDeviceId),
    );
    const robot = this.dataset.devices.find(
      (device) =>
        device.homeId === homeId &&
        device.kind === 'cleaning_robot' &&
        !activeRobotIds.has(device.id),
    );
    if (!robot) return undefined;
    const run: Dataset['cleaningRuns'][number] = {
      id: runId,
      homeId,
      robotDeviceId: robot.id,
      patternId: pattern.id,
      status: partial ? 'blocked' : 'running',
      currentAreaId: pattern.areaIds[partial && pattern.areaIds.length > 1 ? 1 : 0],
      completedAreaIds: partial ? pattern.areaIds.slice(0, 1) : [],
      skippedAreaIds: [],
      blockedReason: partial ? 'closed_door' : undefined,
      revision: 1,
    };
    this.dataset.cleaningRuns.push(run);
    this.record(homeId, { resource: 'cleaning_run', operation: 'upsert', value: clone(run) });
    const home = this.required(this.dataset.homes, homeId, 'home');
    if (!home.overlays.includes('cleaning')) {
      home.overlays.push('cleaning');
      this.record(homeId, {
        resource: 'home_overlays',
        operation: 'upsert',
        value: clone(home.overlays),
      });
    }
    return run;
  }

  private refreshCleaningOverlay(homeId: string) {
    const home = this.required(this.dataset.homes, homeId, 'home');
    const hasActive = this.dataset.cleaningRuns.some(
      (run) =>
        run.homeId === homeId &&
        ['queued', 'running', 'paused', 'blocked', 'returning'].includes(run.status),
    );
    if (!hasActive && home.overlays.includes('cleaning')) {
      home.overlays = home.overlays.filter((overlay) => overlay !== 'cleaning');
      this.record(homeId, {
        resource: 'home_overlays',
        operation: 'upsert',
        value: clone(home.overlays),
      });
    }
  }

  private applyModeAutomations(
    actorUserId: string,
    homeId: string,
    mode: Dataset['homes'][number]['primaryMode'],
  ) {
    const automations = this.dataset.automations
      .filter(
        (automation) =>
          automation.homeId === homeId &&
          automation.enabled &&
          automation.trigger.kind === 'mode' &&
          automation.trigger.mode === mode,
      )
      .sort((left, right) => left.priority - right.priority);
    const siteId = this.required(this.dataset.homes, homeId, 'home').siteId;
    for (const automation of automations) {
      for (const action of automation.actions) {
        if ('entityId' in action) {
          const state = this.requiredBy(
            this.dataset.states,
            (candidate) => candidate.entityId === action.entityId,
            'state',
          );
          state.reported = clone(action.target);
          state.desired = undefined;
          state.quality = 'good';
          state.observedAt = new Date(this.virtualNow).toISOString();
          state.revision += 1;
          this.record(homeId, {
            resource: 'entity_state',
            operation: 'upsert',
            value: clone(state),
          });
        } else {
          this.createCleaningRun(
            homeId,
            action.cleaningPatternId,
            `cleaning-run-${automation.id}-${this.revisions.get(homeId) ?? 1}`,
          );
        }
      }
      this.addAudit(
        actorUserId,
        siteId,
        `automation.execute:${automation.summary}`,
        'automation',
        automation.id,
        'allowed',
      );
    }
  }

  private validateWritableTarget(
    entity: Dataset['entities'][number],
    target: Dataset['states'][number]['reported'],
  ) {
    if (!entity.writable) throw new SimulatorError('VALIDATION_FAILED', 'Entity is read-only', 422);
    const numberCapabilities = ['brightness', 'color_temperature', 'position', 'temperature'];
    const valid =
      (entity.capability === 'switch' && target.kind === 'boolean') ||
      (numberCapabilities.includes(entity.capability) && target.kind === 'number') ||
      (entity.capability === 'lock' && target.kind === 'enum');
    if (!valid)
      throw new SimulatorError('VALIDATION_FAILED', 'Target does not match entity capability', 422);
  }

  private record(homeId: string, change: Change) {
    const revision = (this.revisions.get(homeId) ?? 1) + 1;
    this.revisions.set(homeId, revision);
    this.changes.get(homeId)?.push({ revision, change });
  }

  private requireResidentHomeAccess(userId: string, homeId: string) {
    this.session(userId);
    const membership = this.dataset.memberships.find(
      (candidate) => candidate.userId === userId && candidate.homeId === homeId && candidate.active,
    );
    if (!membership) throw new SimulatorError('FORBIDDEN', 'Active home membership required', 403);
    if (
      !isResidentActionAllowed({
        membership,
        action: 'home.read',
        homeId,
        at: new Date(this.virtualNow).toISOString(),
      })
    ) {
      throw new SimulatorError('FORBIDDEN', 'Home membership is outside its validity window', 403);
    }
    return membership;
  }

  private requireHomeAccess(userId: string, homeId: string) {
    const session = this.session(userId);
    if (session.residentMemberships.some((membership) => membership.homeId === homeId)) {
      this.requireResidentHomeAccess(userId, homeId);
      return;
    }
    const siteId = this.required(this.dataset.homes, homeId, 'home').siteId;
    if (session.serviceAssignments.some((assignment) => assignment.siteIds.includes(siteId)))
      return;
    throw new SimulatorError('FORBIDDEN', 'Home is outside assignment', 403);
  }

  private requireServiceSiteAccess(userId: string, siteId: string) {
    const session = this.session(userId);
    if (!session.serviceAssignments.some((assignment) => assignment.siteIds.includes(siteId)))
      throw new SimulatorError('FORBIDDEN', 'Site is outside service assignment', 403);
  }

  private addAudit(
    userId: string,
    siteId: string,
    action: string,
    subjectType: AuditEvent['subjectType'],
    subjectId: string,
    outcome: AuditEvent['outcome'],
  ) {
    const sequence = this.audits.length + 1;
    this.audits.push({
      id: `audit-${String(sequence).padStart(6, '0')}`,
      siteId,
      actorUserId: userId,
      action,
      subjectType,
      subjectId,
      occurredAt: new Date(this.virtualNow).toISOString(),
      outcome,
      correlationId: `correlation-audit-${String(sequence).padStart(6, '0')}`,
    });
  }

  private isAreaVisible(membership: Dataset['memberships'][number], areaId: string | undefined) {
    return (
      !membership.scope.areaIds || Boolean(areaId && membership.scope.areaIds.includes(areaId))
    );
  }

  private isChangeVisible(
    change: Change,
    membership: Dataset['memberships'][number],
    userId: string,
  ) {
    if (change.resource === 'entity_state') {
      const entity = this.dataset.entities.find((item) => item.id === change.value.entityId);
      return entity ? this.isAreaVisible(membership, entity.areaId) : false;
    }
    if (change.resource === 'command') {
      return (
        membership.role === 'adult' ||
        membership.role === 'supervisor' ||
        change.value.actorUserId === userId
      );
    }
    if (change.resource === 'cleaning_run') {
      const pattern = this.dataset.cleaningPatterns.find(
        (item) => item.id === change.value.patternId,
      );
      return Boolean(pattern?.areaIds.every((areaId) => this.isAreaVisible(membership, areaId)));
    }
    return true;
  }

  private required<T extends { id: string }>(items: readonly T[], id: string, label: string): T {
    return this.requiredBy(items, (item) => item.id === id, label);
  }

  private requiredBy<T>(items: readonly T[], predicate: (item: T) => boolean, label: string): T {
    const value = items.find(predicate);
    if (!value) throw new SimulatorError('NOT_FOUND', `Unknown ${label}`, 404);
    return value;
  }

  private isTerminal(status: Command['status']) {
    return ['succeeded', 'partial', 'failed', 'cancelled'].includes(status);
  }
}
