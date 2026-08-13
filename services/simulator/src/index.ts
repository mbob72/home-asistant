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

function clone<T>(value: T): T {
  return structuredClone(value);
}

function residentActionForCommand(intent: Command['intent']): ResidentAction {
  switch (intent.kind) {
    case 'set_entity':
      return 'light.control';
    case 'run_scene':
      return 'scene.run';
    case 'cleaning_control':
      return intent.action === 'start' ? 'cleaning.run_preset' : 'cleaning.manage';
    case 'set_home_mode':
      return 'climate.control';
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

  constructor(source: unknown = datasetJson) {
    this.dataset = DatasetSchema.parse(source);
    this.virtualNow = Date.parse(this.dataset.generatedAt);
    for (const home of this.dataset.homes) {
      this.revisions.set(home.id, 1);
      this.changes.set(home.id, []);
    }
  }

  reset() {
    this.dataset = DatasetSchema.parse(datasetJson);
    this.virtualNow = Date.parse(this.dataset.generatedAt);
    this.paused = false;
    this.commands.clear();
    this.idempotency.clear();
    this.scheduled = [];
    this.audits = [];
    this.nextOutcome = 'succeeded';
    this.commandSequence = 0;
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
    this.paused = paused;
    return this.status();
  }

  setNextCommandOutcome(outcome: 'succeeded' | 'partial' | 'failed' | 'unknown') {
    this.nextOutcome = outcome;
    return this.status();
  }

  advance(milliseconds: number) {
    if (!this.paused) this.virtualNow += milliseconds;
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
    const residentHomeIds = new Set(
      session.residentMemberships.map((membership) => membership.homeId),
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
          session.residentMemberships.find((membership) => membership.homeId === home.id),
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
    const floorIds = new Set(
      this.dataset.floors.filter((floor) => floor.homeId === homeId).map((floor) => floor.id),
    );
    return {
      contractVersion: CONTRACT_VERSION,
      home: clone(home),
      floors: clone(this.dataset.floors.filter((floor) => floor.homeId === homeId)),
      areas: clone(this.dataset.areas.filter((area) => floorIds.has(area.floorId))),
      devices: clone(this.dataset.devices.filter((device) => device.homeId === homeId)),
      entities: clone(this.dataset.entities.filter((entity) => entity.homeId === homeId)),
      scenes: clone(this.dataset.scenes.filter((scene) => scene.homeId === homeId)),
      automations: clone(
        this.dataset.automations.filter((automation) => automation.homeId === homeId),
      ),
      cleaningPatterns: clone(
        this.dataset.cleaningPatterns.filter((pattern) => pattern.homeId === homeId),
      ),
    };
  }

  plan(userId: string, homeId: string, floorId: string) {
    this.requireHomeAccess(userId, homeId);
    const floor = this.required(this.dataset.floors, floorId, 'floor');
    if (floor.homeId !== homeId) throw new SimulatorError('NOT_FOUND', 'Floor not in home', 404);
    return {
      contractVersion: CONTRACT_VERSION,
      plan: clone(this.requiredBy(this.dataset.plans, (item) => item.floorId === floorId, 'plan')),
    };
  }

  snapshot(userId: string, homeId: string): HomeSnapshot {
    this.requireResidentHomeAccess(userId, homeId);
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
      states: this.dataset.states.filter((state) =>
        this.dataset.entities.some(
          (entity) => entity.homeId === homeId && entity.id === state.entityId,
        ),
      ),
      activeCommands: [...this.commands.values()].filter(
        (command) => command.homeId === homeId && !this.isTerminal(command.status),
      ),
      cleaningRuns: this.dataset.cleaningRuns.filter((run) => run.homeId === homeId),
      incidents: this.dataset.incidents
        .filter((incident) => incident.siteId === siteId)
        .map(({ serviceSummary: _private, ...incident }) => incident),
    });
  }

  homeChanges(userId: string, homeId: string, since: number): HomeChanges {
    this.requireResidentHomeAccess(userId, homeId);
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
        .map((entry) => entry.change),
    });
  }

  history(userId: string, homeId: string, entityId: string, hours = 24) {
    this.requireHomeAccess(userId, homeId);
    const entity = this.required(this.dataset.entities, entityId, 'entity');
    if (entity.homeId !== homeId) throw new SimulatorError('NOT_FOUND', 'Entity not in home', 404);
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
    const membership = this.requireResidentHomeAccess(userId, input.homeId);
    const home = this.required(this.dataset.homes, input.homeId, 'home');
    let areaId: string | undefined;
    if (input.intent.kind === 'set_entity') {
      const entity = this.required(this.dataset.entities, input.intent.entityId, 'entity');
      if (entity.homeId !== input.homeId)
        throw new SimulatorError('FORBIDDEN', 'Entity is outside command home', 403);
      areaId = entity.areaId;
    }
    if (input.intent.kind === 'run_scene') {
      const scene = this.required(this.dataset.scenes, input.intent.sceneId, 'scene');
      if (scene.homeId !== input.homeId)
        throw new SimulatorError('FORBIDDEN', 'Scene is outside command home', 403);
      if (!scene.publishedForRoles.includes(membership.role))
        throw new SimulatorError('FORBIDDEN', 'Scene is not published for current role', 403);
    }
    if (input.intent.kind === 'cleaning_control' && input.intent.patternId) {
      const pattern = this.required(
        this.dataset.cleaningPatterns,
        input.intent.patternId,
        'cleaning pattern',
      );
      if (pattern.homeId !== input.homeId)
        throw new SimulatorError('FORBIDDEN', 'Cleaning pattern is outside command home', 403);
    }
    const action = residentActionForCommand(input.intent);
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
    return membership;
  }

  private requireHomeAccess(userId: string, homeId: string) {
    const session = this.session(userId);
    if (session.residentMemberships.some((membership) => membership.homeId === homeId)) return;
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
