import { z } from 'zod';

export const CONTRACT_VERSION = '2.1.0' as const;

export const IdSchema = z.string().regex(/^[a-z0-9][a-z0-9._-]{2,79}$/);
export const IsoDateTimeSchema = z.iso.datetime({ offset: true });
export const DataOriginSchema = z.enum(['source', 'derived', 'synthetic', 'curated']);
export const OperationalStatusSchema = z.enum([
  'normal',
  'warning',
  'major',
  'critical',
  'offline',
]);
export const ProvenanceSchema = z.object({
  dataOrigin: DataOriginSchema,
  sourceRef: z.string().min(1).optional(),
  transformationVersion: z.string().min(1).optional(),
});

export const ServiceCompanySchema = z.object({
  id: IdSchema,
  name: z.string().min(1),
});

export const ServiceRegionSchema = z.object({
  id: IdSchema,
  companyId: IdSchema,
  name: z.string().min(1),
  timezone: z.string().min(1),
});

export const GeoPointSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  precision: z.enum(['approximate', 'exact']),
});

export const SiteSchema = z.object({
  id: IdSchema,
  companyId: IdSchema,
  regionId: IdSchema,
  name: z.string().min(1),
  timezone: z.string().min(1),
  location: GeoPointSchema,
  status: OperationalStatusSchema,
  provenance: ProvenanceSchema,
});

export const HomeModeSchema = z.enum(['home', 'away', 'night', 'vacation']);
export const HomeOverlaySchema = z.enum(['guest', 'service', 'cleaning', 'emergency']);
export const HomeSchema = z.object({
  id: IdSchema,
  siteId: IdSchema,
  name: z.string().min(1),
  primaryMode: HomeModeSchema,
  overlays: z.array(HomeOverlaySchema),
  catalogVersion: z.number().int().positive(),
  planVersion: z.number().int().positive(),
  provenance: ProvenanceSchema,
});

export const FloorSchema = z.object({
  id: IdSchema,
  homeId: IdSchema,
  level: z.number().int(),
  name: z.string().min(1),
  provenance: ProvenanceSchema,
});

export const AreaKindSchema = z.enum(['room', 'circulation', 'service', 'outdoor']);
export const AreaSchema = z.object({
  id: IdSchema,
  floorId: IdSchema,
  name: z.string().min(1),
  kind: AreaKindSchema,
  private: z.boolean(),
  provenance: ProvenanceSchema,
});

export const PlanPointSchema = z.object({ x: z.number(), y: z.number() });
export const PreparedPlanAreaSchema = z.object({
  areaId: IdSchema,
  polygon: z.array(PlanPointSchema).min(3),
  labelPoint: PlanPointSchema,
});
export const DevicePlacementSchema = z.object({
  deviceId: IdSchema,
  floorId: IdSchema,
  areaId: IdSchema.optional(),
  point: PlanPointSchema,
});
export const PreparedFloorSceneSchema = z.object({
  floorId: IdSchema,
  version: z.number().int().positive(),
  width: z.number().positive(),
  height: z.number().positive(),
  areas: z.array(PreparedPlanAreaSchema),
  devicePlacements: z.array(DevicePlacementSchema),
  provenance: ProvenanceSchema,
});

export const DeviceKindSchema = z.enum([
  'light',
  'climate',
  'sensor',
  'cover',
  'lock',
  'safety',
  'meter',
  'cleaning_robot',
  'gateway',
  'camera_status',
  'valve',
  'ev_charger',
  'irrigation',
]);
export const CapabilitySchema = z.enum([
  'switch',
  'brightness',
  'color_temperature',
  'position',
  'temperature',
  'humidity',
  'co2',
  'presence',
  'illuminance',
  'contact',
  'leak',
  'smoke',
  'gas',
  'power',
  'energy',
  'battery',
  'connectivity',
  'cleaning',
  'alarm',
  'lock',
]);
export const DeviceSchema = z.object({
  id: IdSchema,
  homeId: IdSchema,
  areaId: IdSchema.optional(),
  name: z.string().min(1),
  kind: DeviceKindSchema,
  model: z.string().min(1),
  capabilities: z.array(CapabilitySchema).min(1),
  provenance: ProvenanceSchema,
});

export const EntitySchema = z.object({
  id: IdSchema,
  deviceId: IdSchema,
  homeId: IdSchema,
  areaId: IdSchema.optional(),
  name: z.string().min(1),
  capability: CapabilitySchema,
  writable: z.boolean(),
  binding: z.object({
    adapter: z.literal('simulator'),
    channel: IdSchema,
    provenance: ProvenanceSchema,
  }),
});

export const StateValueSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('boolean'), value: z.boolean() }),
  z.object({ kind: z.literal('number'), value: z.number(), unit: z.string().optional() }),
  z.object({ kind: z.literal('text'), value: z.string() }),
  z.object({ kind: z.literal('enum'), value: z.string(), options: z.array(z.string()).min(1) }),
]);
export const StateQualitySchema = z.enum(['good', 'uncertain', 'bad', 'stale']);
export const EntityStateSchema = z.object({
  entityId: IdSchema,
  reported: StateValueSchema,
  desired: StateValueSchema.optional(),
  quality: StateQualitySchema,
  observedAt: IsoDateTimeSchema,
  revision: z.number().int().nonnegative(),
});

export const ResidentRoleSchema = z.enum(['child', 'guest', 'adult', 'supervisor']);
export const ServiceRoleSchema = z.enum([
  'dispatcher',
  'engineer',
  'field_technician',
  'service_supervisor',
]);
export const UserSchema = z.object({
  id: IdSchema,
  displayName: z.string().min(1),
  kind: z.enum(['resident', 'service']),
  synthetic: z.literal(true),
});
export const PermissionScopeSchema = z.object({
  homeId: IdSchema,
  areaIds: z.array(IdSchema).optional(),
  validFrom: IsoDateTimeSchema.optional(),
  validUntil: IsoDateTimeSchema.optional(),
});
export const HomeMembershipSchema = z.object({
  id: IdSchema,
  userId: IdSchema,
  homeId: IdSchema,
  role: ResidentRoleSchema,
  scope: PermissionScopeSchema,
  assignedAreaIds: z.array(IdSchema),
  active: z.boolean(),
});
export const ServiceAssignmentSchema = z.object({
  id: IdSchema,
  userId: IdSchema,
  companyId: IdSchema,
  role: ServiceRoleSchema,
  regionIds: z.array(IdSchema),
  siteIds: z.array(IdSchema),
  active: z.boolean(),
});

export const ResidentActionSchema = z.enum([
  'home.read',
  'presence.read_household',
  'light.control',
  'scene.run',
  'scene.manage',
  'automation.manage',
  'mode.manage',
  'cleaning.run_preset',
  'cleaning.manage',
  'climate.control',
  'security.arm',
  'security.disarm',
  'users.manage',
  'service.request',
  'service.grant',
]);
export type ResidentRole = z.infer<typeof ResidentRoleSchema>;
export type ResidentAction = z.infer<typeof ResidentActionSchema>;

const residentPermissionMatrix: Record<ResidentRole, ReadonlySet<ResidentAction>> = {
  child: new Set([
    'home.read',
    'light.control',
    'scene.run',
    'cleaning.run_preset',
    'climate.control',
  ]),
  guest: new Set(['home.read', 'light.control', 'scene.run', 'climate.control']),
  adult: new Set([
    'home.read',
    'presence.read_household',
    'light.control',
    'scene.run',
    'scene.manage',
    'automation.manage',
    'mode.manage',
    'cleaning.run_preset',
    'cleaning.manage',
    'climate.control',
    'security.arm',
    'security.disarm',
    'service.request',
  ]),
  supervisor: new Set(ResidentActionSchema.options),
};

export function isResidentActionAllowed(input: {
  membership: z.infer<typeof HomeMembershipSchema>;
  action: ResidentAction;
  homeId: string;
  areaId?: string;
  at: string;
}): boolean {
  const { membership, action, homeId, areaId, at } = input;
  if (!membership.active || membership.homeId !== homeId || membership.scope.homeId !== homeId) {
    return false;
  }
  const instant = Date.parse(at);
  if (
    (membership.scope.validFrom && instant < Date.parse(membership.scope.validFrom)) ||
    (membership.scope.validUntil && instant >= Date.parse(membership.scope.validUntil))
  ) {
    return false;
  }
  if (areaId && membership.scope.areaIds && !membership.scope.areaIds.includes(areaId)) {
    return false;
  }
  return residentPermissionMatrix[membership.role].has(action);
}

export const SceneStepSchema = z.object({
  entityId: IdSchema,
  target: StateValueSchema,
});
export const AutomationActionSchema = z.union([
  SceneStepSchema,
  z.object({ cleaningPatternId: IdSchema }),
]);
export const SceneSchema = z.object({
  id: IdSchema,
  homeId: IdSchema,
  name: z.string().min(1),
  version: z.number().int().positive(),
  steps: z.array(SceneStepSchema).min(1),
  publishedForRoles: z.array(ResidentRoleSchema),
});
export const LightingPatternSchema = SceneSchema.extend({
  kind: z.literal('lighting'),
  previewSeconds: z.number().int().min(1).max(120),
});

export const AutomationSchema = z.object({
  id: IdSchema,
  homeId: IdSchema,
  name: z.string().min(1),
  version: z.number().int().positive(),
  enabled: z.boolean(),
  trigger: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('schedule'), cron: z.string().min(1) }),
    z.object({ kind: z.literal('entity'), entityId: IdSchema, equals: StateValueSchema }),
    z.object({ kind: z.literal('mode'), mode: HomeModeSchema }),
  ]),
  conditions: z.array(
    z.object({ entityId: IdSchema, operator: z.enum(['eq', 'lt', 'gt']), value: StateValueSchema }),
  ),
  actions: z.array(AutomationActionSchema).min(1),
  priority: z.number().int().min(0).max(100),
  summary: z.string().min(1),
});
export const VersionedAutomationRequestSchema = AutomationSchema.omit({
  id: true,
  homeId: true,
  version: true,
}).extend({ expectedVersion: z.number().int().nonnegative() });
export const AutomationResponseSchema = z.object({
  contractVersion: z.literal(CONTRACT_VERSION),
  automation: AutomationSchema,
});
export const VersionedDeleteRequestSchema = z.object({
  expectedVersion: z.number().int().positive(),
});
export const DeleteResponseSchema = z.object({
  contractVersion: z.literal(CONTRACT_VERSION),
  deletedId: IdSchema,
});

export const CleaningPatternSchema = z.object({
  id: IdSchema,
  homeId: IdSchema,
  name: z.string().min(1),
  version: z.number().int().positive(),
  areaIds: z.array(IdSchema).min(1),
  mode: z.enum(['vacuum', 'wet', 'vacuum_and_wet']),
  quiet: z.boolean(),
  petSafe: z.boolean(),
  noGoAreaIds: z.array(IdSchema),
  publishedForRoles: z.array(ResidentRoleSchema),
});
export const CleaningRunStatusSchema = z.enum([
  'queued',
  'running',
  'paused',
  'blocked',
  'returning',
  'completed',
  'cancelled',
  'failed',
]);
export const CleaningRunSchema = z.object({
  id: IdSchema,
  homeId: IdSchema,
  robotDeviceId: IdSchema,
  patternId: IdSchema,
  status: CleaningRunStatusSchema,
  currentAreaId: IdSchema.optional(),
  completedAreaIds: z.array(IdSchema),
  skippedAreaIds: z.array(IdSchema),
  blockedReason: z.enum(['obstacle', 'closed_door', 'maintenance', 'unknown']).optional(),
  revision: z.number().int().nonnegative(),
});

export const ServiceContractSchema = z.object({
  id: IdSchema,
  companyId: IdSchema,
  siteId: IdSchema,
  active: z.boolean(),
  slaMinutes: z.object({
    critical: z.number().int().positive(),
    major: z.number().int().positive(),
  }),
});
export const ServiceAccessGrantSchema = z.object({
  id: IdSchema,
  homeId: IdSchema,
  issuedByMembershipId: IdSchema,
  serviceUserId: IdSchema.optional(),
  purpose: z.string().min(1),
  permissions: z.array(z.enum(['telemetry.read', 'diagnostics.run', 'device.command', 'visit'])),
  validFrom: IsoDateTimeSchema,
  validUntil: IsoDateTimeSchema,
  revokedAt: IsoDateTimeSchema.optional(),
});
export const ServiceAccessGrantRequestSchema = ServiceAccessGrantSchema.pick({
  purpose: true,
  permissions: true,
  validFrom: true,
  validUntil: true,
});
export const ServiceAccessGrantResponseSchema = z.object({
  contractVersion: z.literal(CONTRACT_VERSION),
  grant: ServiceAccessGrantSchema,
});
export const ResidentServiceRequestSchema = z.object({
  id: IdSchema,
  homeId: IdSchema,
  category: z.enum(['climate', 'cleaning', 'safety', 'other']),
  summary: z.string().min(3).max(300),
  status: z.enum(['submitted', 'in_progress', 'completed']),
  createdAt: IsoDateTimeSchema,
});
export const ResidentServiceRequestInputSchema = ResidentServiceRequestSchema.pick({
  category: true,
  summary: true,
});
export const ResidentSupportResponseSchema = z.object({
  contractVersion: z.literal(CONTRACT_VERSION),
  homeId: IdSchema,
  contractActive: z.boolean(),
  serviceStatus: z.enum(['available', 'degraded', 'unavailable']),
  grants: z.array(ServiceAccessGrantSchema),
  requests: z.array(ResidentServiceRequestSchema),
});
export const ResidentServiceRequestResponseSchema = z.object({
  contractVersion: z.literal(CONTRACT_VERSION),
  request: ResidentServiceRequestSchema,
});

export const DetectionSchema = z.object({
  id: IdSchema,
  siteId: IdSchema,
  entityId: IdSchema,
  kind: z.enum(['threshold', 'absence', 'connectivity', 'device_fault', 'manual']),
  severity: z.enum(['warning', 'major', 'critical']),
  summary: z.string().min(1),
  detectedAt: IsoDateTimeSchema,
});
export const IncidentStatusSchema = z.enum([
  'open',
  'acknowledged',
  'triaged',
  'monitoring',
  'resolved',
  'closed',
]);
export const IncidentSchema = z.object({
  id: IdSchema,
  siteId: IdSchema,
  detectionIds: z.array(IdSchema).min(1),
  severity: z.enum(['warning', 'major', 'critical']),
  status: IncidentStatusSchema,
  title: z.string().min(1),
  residentSummary: z.string().min(1),
  serviceSummary: z.string().min(1),
  revision: z.number().int().nonnegative(),
  openedAt: IsoDateTimeSchema,
});
export const ResidentIncidentSchema = IncidentSchema.omit({ serviceSummary: true });
export const WorkOrderStatusSchema = z.enum([
  'draft',
  'assigned',
  'en_route',
  'in_progress',
  'monitoring',
  'completed',
  'cancelled',
]);
export const WorkOrderSchema = z.object({
  id: IdSchema,
  siteId: IdSchema,
  incidentId: IdSchema.optional(),
  assigneeUserId: IdSchema.optional(),
  status: WorkOrderStatusSchema,
  title: z.string().min(1),
  checklist: z.array(z.object({ id: IdSchema, title: z.string(), completed: z.boolean() })),
  revision: z.number().int().nonnegative(),
});

export const CommandStatusSchema = z.enum([
  'pending',
  'accepted',
  'executing',
  'succeeded',
  'partial',
  'failed',
  'unknown',
  'cancelled',
]);
export const CommandIntentSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('set_entity'), entityId: IdSchema, target: StateValueSchema }),
  z.object({ kind: z.literal('run_scene'), sceneId: IdSchema, preview: z.boolean() }),
  z.object({
    kind: z.literal('cleaning_control'),
    runId: IdSchema.optional(),
    patternId: IdSchema.optional(),
    action: z.enum(['start', 'pause', 'resume', 'skip', 'return', 'cancel']),
  }),
  z.object({ kind: z.literal('set_home_mode'), mode: HomeModeSchema }),
  z.object({
    kind: z.literal('incident_transition'),
    incidentId: IdSchema,
    target: IncidentStatusSchema,
  }),
  z.object({
    kind: z.literal('work_order_transition'),
    workOrderId: IdSchema,
    target: WorkOrderStatusSchema,
  }),
]);
export const CommandSchema = z.object({
  id: IdSchema,
  idempotencyKey: z.string().min(8).max(100),
  actorUserId: IdSchema,
  homeId: IdSchema.optional(),
  siteId: IdSchema,
  intent: CommandIntentSchema,
  status: CommandStatusSchema,
  submittedAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
  revision: z.number().int().nonnegative(),
  errorCode: z.string().optional(),
});

const commandTransitions: Record<z.infer<typeof CommandStatusSchema>, readonly string[]> = {
  pending: ['accepted', 'failed', 'unknown', 'cancelled'],
  accepted: ['executing', 'failed', 'unknown', 'cancelled'],
  executing: ['succeeded', 'partial', 'failed', 'unknown', 'cancelled'],
  succeeded: [],
  partial: [],
  failed: [],
  unknown: ['succeeded', 'partial', 'failed'],
  cancelled: [],
};
export function canTransitionCommand(
  from: z.infer<typeof CommandStatusSchema>,
  to: z.infer<typeof CommandStatusSchema>,
): boolean {
  return commandTransitions[from].includes(to);
}

export const AuditEventSchema = z.object({
  id: IdSchema,
  siteId: IdSchema,
  actorUserId: IdSchema,
  action: z.string().min(1),
  subjectType: z.enum([
    'entity',
    'scene',
    'automation',
    'cleaning_run',
    'command',
    'incident',
    'work_order',
    'grant',
    'service_request',
  ]),
  subjectId: IdSchema,
  occurredAt: IsoDateTimeSchema,
  outcome: z.enum(['allowed', 'denied', 'partial', 'failed']),
  correlationId: IdSchema,
});

export const HomeSnapshotSchema = z.object({
  contractVersion: z.literal(CONTRACT_VERSION),
  homeId: IdSchema,
  revision: z.number().int().nonnegative(),
  generatedAt: IsoDateTimeSchema,
  recommendedPollMs: z.number().int().min(1000).max(60000),
  mode: HomeModeSchema,
  overlays: z.array(HomeOverlaySchema),
  states: z.array(EntityStateSchema),
  activeCommands: z.array(CommandSchema),
  cleaningRuns: z.array(CleaningRunSchema),
  incidents: z.array(ResidentIncidentSchema),
});
export const ChangeSchema = z.discriminatedUnion('resource', [
  z.object({
    resource: z.literal('home_mode'),
    operation: z.literal('upsert'),
    value: HomeModeSchema,
  }),
  z.object({
    resource: z.literal('home_overlays'),
    operation: z.literal('upsert'),
    value: z.array(HomeOverlaySchema),
  }),
  z.object({
    resource: z.literal('entity_state'),
    operation: z.literal('upsert'),
    value: EntityStateSchema,
  }),
  z.object({
    resource: z.literal('command'),
    operation: z.literal('upsert'),
    value: CommandSchema,
  }),
  z.object({
    resource: z.literal('cleaning_run'),
    operation: z.literal('upsert'),
    value: CleaningRunSchema,
  }),
  z.object({
    resource: z.literal('incident'),
    operation: z.literal('upsert'),
    value: IncidentSchema,
  }),
]);
export const HomeChangesSchema = z.object({
  contractVersion: z.literal(CONTRACT_VERSION),
  homeId: IdSchema,
  fromRevision: z.number().int().nonnegative(),
  toRevision: z.number().int().nonnegative(),
  generatedAt: IsoDateTimeSchema,
  recommendedPollMs: z.number().int().min(1000).max(60000),
  changes: z.array(ChangeSchema),
});
export const ErrorEnvelopeSchema = z.object({
  contractVersion: z.literal(CONTRACT_VERSION),
  error: z.object({
    code: z.enum([
      'AUTH_REQUIRED',
      'FORBIDDEN',
      'NOT_FOUND',
      'VALIDATION_FAILED',
      'VERSION_CONFLICT',
      'RATE_LIMITED',
      'INTERNAL',
    ]),
    message: z.string().min(1),
    correlationId: IdSchema,
    retryAfterMs: z.number().int().positive().optional(),
    fieldErrors: z.record(z.string(), z.array(z.string())).optional(),
  }),
});

export const SessionSchema = z.object({
  contractVersion: z.literal(CONTRACT_VERSION),
  user: UserSchema,
  residentMemberships: z.array(HomeMembershipSchema),
  serviceAssignments: z.array(ServiceAssignmentSchema),
});
export const HomeListItemSchema = z.object({
  home: HomeSchema,
  site: SiteSchema,
  membership: HomeMembershipSchema.optional(),
});
export const HomeListResponseSchema = z.object({
  contractVersion: z.literal(CONTRACT_VERSION),
  items: z.array(HomeListItemSchema),
});
export const CatalogResponseSchema = z.object({
  contractVersion: z.literal(CONTRACT_VERSION),
  home: HomeSchema,
  floors: z.array(FloorSchema),
  areas: z.array(AreaSchema),
  devices: z.array(DeviceSchema),
  entities: z.array(EntitySchema),
  scenes: z.array(LightingPatternSchema),
  automations: z.array(AutomationSchema),
  cleaningPatterns: z.array(CleaningPatternSchema),
});
export const PlanResponseSchema = z.object({
  contractVersion: z.literal(CONTRACT_VERSION),
  plan: PreparedFloorSceneSchema,
});
export const CommandRequestSchema = z.object({
  homeId: IdSchema,
  idempotencyKey: z.string().min(8).max(100),
  intent: CommandIntentSchema,
});
export const CommandResponseSchema = z.object({
  contractVersion: z.literal(CONTRACT_VERSION),
  command: CommandSchema,
});
export const PortfolioResponseSchema = z.object({
  contractVersion: z.literal(CONTRACT_VERSION),
  sites: z.array(SiteSchema),
  incidents: z.array(IncidentSchema),
  workOrders: z.array(WorkOrderSchema),
});
export const HistoryPointSchema = z.object({
  at: IsoDateTimeSchema,
  value: StateValueSchema,
  quality: StateQualitySchema,
});
export const HistoryResponseSchema = z.object({
  contractVersion: z.literal(CONTRACT_VERSION),
  entityId: IdSchema,
  points: z.array(HistoryPointSchema),
  nextCursor: z.string().optional(),
});
export const VersionedSceneRequestSchema = LightingPatternSchema.omit({
  id: true,
  homeId: true,
  version: true,
}).extend({ expectedVersion: z.number().int().nonnegative() });
export const SceneResponseSchema = z.object({
  contractVersion: z.literal(CONTRACT_VERSION),
  scene: LightingPatternSchema,
});
export const ResidentActivityItemSchema = z.object({
  id: IdSchema,
  action: z.string().min(1),
  subjectType: AuditEventSchema.shape.subjectType,
  subjectId: IdSchema,
  occurredAt: IsoDateTimeSchema,
  outcome: AuditEventSchema.shape.outcome,
  actor: z.enum(['you', 'household']),
});
export const ResidentActivityResponseSchema = z.object({
  contractVersion: z.literal(CONTRACT_VERSION),
  homeId: IdSchema,
  items: z.array(ResidentActivityItemSchema),
});
export const ResidentIncidentAcknowledgementSchema = z.object({
  contractVersion: z.literal(CONTRACT_VERSION),
  incidentId: IdSchema,
  incidentStatus: IncidentStatusSchema,
  acknowledgedByResident: z.literal(true),
  acknowledgedAt: IsoDateTimeSchema,
});
export const TransitionRequestSchema = z.object({
  target: z.string().min(1),
  expectedRevision: z.number().int().nonnegative(),
});
export const SimulatorControlSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('reset') }),
  z.object({ action: z.literal('pause'), paused: z.boolean() }),
  z.object({ action: z.literal('advance'), milliseconds: z.number().int().min(0).max(86400000) }),
  z.object({
    action: z.literal('next_command_outcome'),
    outcome: z.enum(['succeeded', 'partial', 'failed', 'unknown']),
  }),
]);

export const DatasetSchema = z.object({
  contractVersion: z.literal(CONTRACT_VERSION),
  generatedAt: IsoDateTimeSchema,
  seed: z.number().int(),
  companies: z.array(ServiceCompanySchema),
  regions: z.array(ServiceRegionSchema),
  sites: z.array(SiteSchema),
  homes: z.array(HomeSchema),
  floors: z.array(FloorSchema),
  areas: z.array(AreaSchema),
  plans: z.array(PreparedFloorSceneSchema),
  devices: z.array(DeviceSchema),
  entities: z.array(EntitySchema),
  states: z.array(EntityStateSchema),
  users: z.array(UserSchema),
  memberships: z.array(HomeMembershipSchema),
  serviceAssignments: z.array(ServiceAssignmentSchema),
  contracts: z.array(ServiceContractSchema),
  grants: z.array(ServiceAccessGrantSchema),
  scenes: z.array(LightingPatternSchema),
  automations: z.array(AutomationSchema),
  cleaningPatterns: z.array(CleaningPatternSchema),
  cleaningRuns: z.array(CleaningRunSchema),
  detections: z.array(DetectionSchema),
  incidents: z.array(IncidentSchema),
  workOrders: z.array(WorkOrderSchema),
});

export type Dataset = z.infer<typeof DatasetSchema>;
export type HomeSnapshot = z.infer<typeof HomeSnapshotSchema>;
export type HomeChanges = z.infer<typeof HomeChangesSchema>;
export type Command = z.infer<typeof CommandSchema>;
export type EntityState = z.infer<typeof EntityStateSchema>;
export type AuditEvent = z.infer<typeof AuditEventSchema>;

export const WireContractSchemas = {
  dataset: DatasetSchema,
  homeSnapshot: HomeSnapshotSchema,
  homeChanges: HomeChangesSchema,
  command: CommandSchema,
  commandRequest: CommandRequestSchema,
  commandResponse: CommandResponseSchema,
  session: SessionSchema,
  homeList: HomeListResponseSchema,
  catalog: CatalogResponseSchema,
  plan: PlanResponseSchema,
  portfolio: PortfolioResponseSchema,
  history: HistoryResponseSchema,
  scene: SceneResponseSchema,
  automation: AutomationResponseSchema,
  residentActivity: ResidentActivityResponseSchema,
  residentSupport: ResidentSupportResponseSchema,
  residentIncidentAcknowledgement: ResidentIncidentAcknowledgementSchema,
  error: ErrorEnvelopeSchema,
} as const;

export * from './validation';
