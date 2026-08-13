import {
  AutomationResponseSchema,
  CatalogResponseSchema,
  CommandRequestSchema,
  CommandResponseSchema,
  DeleteResponseSchema,
  ErrorEnvelopeSchema,
  HistoryResponseSchema,
  HomeChangesSchema,
  HomeListResponseSchema,
  HomeSnapshotSchema,
  PlanResponseSchema,
  PortfolioResponseSchema,
  ResidentActivityResponseSchema,
  ResidentIncidentAcknowledgementSchema,
  ResidentServiceRequestInputSchema,
  ResidentServiceRequestResponseSchema,
  ResidentSupportResponseSchema,
  SceneResponseSchema,
  ServiceAccessGrantRequestSchema,
  ServiceAccessGrantResponseSchema,
  SessionSchema,
  VersionedAutomationRequestSchema,
  VersionedDeleteRequestSchema,
  VersionedSceneRequestSchema,
  type Command,
  type HomeChanges,
  type HomeSnapshot,
} from '@home/contracts';
import type { z } from 'zod';

export class ApiClientError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly correlationId?: string,
  ) {
    super(message);
  }
}

export type HomeApiClientOptions = {
  baseUrl: string;
  getIdentity: () => string | undefined | Promise<string | undefined>;
  fetch?: typeof globalThis.fetch;
};

function normalizedBaseUrl(value: string) {
  const trimmed = value.trim().replace(/\/+$/, '');
  if (!/^https?:\/\//.test(trimmed))
    throw new Error('API base URL must start with http:// or https://');
  return trimmed;
}

export function createHomeApiClient(options: HomeApiClientOptions) {
  const baseUrl = normalizedBaseUrl(options.baseUrl);
  const fetchImpl = options.fetch ?? globalThis.fetch;

  async function request<T>(
    path: string,
    schema: z.ZodType<T>,
    init: RequestInit & { signal?: AbortSignal } = {},
  ): Promise<T> {
    const identity = await options.getIdentity();
    const headers = new Headers(init.headers);
    headers.set('accept', 'application/json');
    if (init.body) headers.set('content-type', 'application/json');
    if (identity) headers.set('x-demo-user-id', identity);
    const response = await fetchImpl(`${baseUrl}${path}`, { ...init, headers });
    let json: unknown;
    try {
      json = await response.json();
    } catch {
      throw new ApiClientError(
        response.status,
        'INVALID_RESPONSE',
        'Server returned non-JSON response',
      );
    }
    if (!response.ok) {
      const envelope = ErrorEnvelopeSchema.safeParse(json);
      if (envelope.success) {
        throw new ApiClientError(
          response.status,
          envelope.data.error.code,
          envelope.data.error.message,
          envelope.data.error.correlationId,
        );
      }
      throw new ApiClientError(
        response.status,
        'INVALID_ERROR',
        'Server returned an invalid error envelope',
      );
    }
    const parsed = schema.safeParse(json);
    if (!parsed.success) {
      throw new ApiClientError(
        response.status,
        'CONTRACT_MISMATCH',
        `Response does not match contract: ${parsed.error.issues[0]?.path.join('.') ?? 'root'}`,
      );
    }
    return parsed.data;
  }

  return {
    baseUrl,
    session: (signal?: AbortSignal) => request('/v1/session', SessionSchema, { signal }),
    homes: (signal?: AbortSignal) => request('/v1/homes', HomeListResponseSchema, { signal }),
    portfolio: (signal?: AbortSignal) =>
      request('/v1/portfolio', PortfolioResponseSchema, { signal }),
    catalog: (homeId: string, signal?: AbortSignal) =>
      request(`/v1/homes/${encodeURIComponent(homeId)}/catalog`, CatalogResponseSchema, { signal }),
    plan: (homeId: string, floorId: string, signal?: AbortSignal) =>
      request(
        `/v1/homes/${encodeURIComponent(homeId)}/plans/${encodeURIComponent(floorId)}`,
        PlanResponseSchema,
        { signal },
      ),
    snapshot: (homeId: string, signal?: AbortSignal) =>
      request(`/v1/homes/${encodeURIComponent(homeId)}/snapshot`, HomeSnapshotSchema, { signal }),
    changes: (homeId: string, since: number, signal?: AbortSignal) =>
      request(
        `/v1/homes/${encodeURIComponent(homeId)}/changes?since=${encodeURIComponent(String(since))}`,
        HomeChangesSchema,
        { signal },
      ),
    history: (homeId: string, entityId: string, hours = 24, signal?: AbortSignal) =>
      request(
        `/v1/homes/${encodeURIComponent(homeId)}/history/${encodeURIComponent(entityId)}?hours=${hours}`,
        HistoryResponseSchema,
        { signal },
      ),
    activity: (homeId: string, signal?: AbortSignal) =>
      request(`/v1/homes/${encodeURIComponent(homeId)}/activity`, ResidentActivityResponseSchema, {
        signal,
      }),
    upsertScene: (
      homeId: string,
      sceneId: string,
      input: z.input<typeof VersionedSceneRequestSchema>,
      signal?: AbortSignal,
    ) =>
      request(
        `/v1/homes/${encodeURIComponent(homeId)}/scenes/${encodeURIComponent(sceneId)}`,
        SceneResponseSchema,
        {
          method: 'PUT',
          body: JSON.stringify(VersionedSceneRequestSchema.parse(input)),
          signal,
        },
      ),
    upsertAutomation: (
      homeId: string,
      automationId: string,
      input: z.input<typeof VersionedAutomationRequestSchema>,
      signal?: AbortSignal,
    ) =>
      request(
        `/v1/homes/${encodeURIComponent(homeId)}/automations/${encodeURIComponent(automationId)}`,
        AutomationResponseSchema,
        {
          method: 'PUT',
          body: JSON.stringify(VersionedAutomationRequestSchema.parse(input)),
          signal,
        },
      ),
    deleteAutomation: (
      homeId: string,
      automationId: string,
      expectedVersion: number,
      signal?: AbortSignal,
    ) =>
      request(
        `/v1/homes/${encodeURIComponent(homeId)}/automations/${encodeURIComponent(automationId)}`,
        DeleteResponseSchema,
        {
          method: 'DELETE',
          body: JSON.stringify(VersionedDeleteRequestSchema.parse({ expectedVersion })),
          signal,
        },
      ),
    support: (homeId: string, signal?: AbortSignal) =>
      request(`/v1/homes/${encodeURIComponent(homeId)}/support`, ResidentSupportResponseSchema, {
        signal,
      }),
    createServiceRequest: (
      homeId: string,
      input: z.input<typeof ResidentServiceRequestInputSchema>,
      signal?: AbortSignal,
    ) =>
      request(
        `/v1/homes/${encodeURIComponent(homeId)}/service-requests`,
        ResidentServiceRequestResponseSchema,
        {
          method: 'POST',
          body: JSON.stringify(ResidentServiceRequestInputSchema.parse(input)),
          signal,
        },
      ),
    createServiceGrant: (
      homeId: string,
      input: z.input<typeof ServiceAccessGrantRequestSchema>,
      signal?: AbortSignal,
    ) =>
      request(
        `/v1/homes/${encodeURIComponent(homeId)}/service-grants`,
        ServiceAccessGrantResponseSchema,
        {
          method: 'POST',
          body: JSON.stringify(ServiceAccessGrantRequestSchema.parse(input)),
          signal,
        },
      ),
    revokeServiceGrant: (homeId: string, grantId: string, signal?: AbortSignal) =>
      request(
        `/v1/homes/${encodeURIComponent(homeId)}/service-grants/${encodeURIComponent(grantId)}/revoke`,
        ServiceAccessGrantResponseSchema,
        { method: 'POST', signal },
      ),
    acknowledgeIncident: (homeId: string, incidentId: string, signal?: AbortSignal) =>
      request(
        `/v1/homes/${encodeURIComponent(homeId)}/incidents/${encodeURIComponent(incidentId)}/acknowledge`,
        ResidentIncidentAcknowledgementSchema,
        { method: 'POST', signal },
      ),
    command: (input: z.input<typeof CommandRequestSchema>, signal?: AbortSignal) => {
      const body = CommandRequestSchema.parse(input);
      return request('/v1/commands', CommandResponseSchema, {
        method: 'POST',
        body: JSON.stringify(body),
        signal,
      });
    },
  };
}

export type HomeApiClient = ReturnType<typeof createHomeApiClient>;

const terminalCommands = new Set<Command['status']>([
  'succeeded',
  'partial',
  'failed',
  'cancelled',
]);

export function mergeHomeChanges(snapshot: HomeSnapshot, changes: HomeChanges): HomeSnapshot {
  if (
    snapshot.homeId !== changes.homeId ||
    snapshot.revision !== changes.fromRevision ||
    changes.toRevision < changes.fromRevision
  ) {
    throw new ApiClientError(
      409,
      'REVISION_GAP',
      'Incremental changes do not continue current snapshot',
    );
  }
  const next: HomeSnapshot = {
    ...snapshot,
    overlays: [...snapshot.overlays],
    states: [...snapshot.states],
    activeCommands: [...snapshot.activeCommands],
    cleaningRuns: [...snapshot.cleaningRuns],
    incidents: [...snapshot.incidents],
  };
  for (const change of changes.changes) {
    switch (change.resource) {
      case 'home_mode':
        next.mode = change.value;
        break;
      case 'home_overlays':
        next.overlays = change.value;
        break;
      case 'entity_state': {
        const index = next.states.findIndex((state) => state.entityId === change.value.entityId);
        if (index >= 0) next.states[index] = change.value;
        else next.states.push(change.value);
        break;
      }
      case 'command': {
        const index = next.activeCommands.findIndex((command) => command.id === change.value.id);
        if (terminalCommands.has(change.value.status)) {
          if (index >= 0) next.activeCommands.splice(index, 1);
        } else if (index >= 0) next.activeCommands[index] = change.value;
        else next.activeCommands.push(change.value);
        break;
      }
      case 'cleaning_run': {
        const index = next.cleaningRuns.findIndex((run) => run.id === change.value.id);
        if (index >= 0) next.cleaningRuns[index] = change.value;
        else next.cleaningRuns.push(change.value);
        break;
      }
      case 'incident': {
        const index = next.incidents.findIndex((incident) => incident.id === change.value.id);
        const { serviceSummary: _serviceOnly, ...residentIncident } = change.value;
        if (index >= 0) next.incidents[index] = residentIncident;
        else next.incidents.push(residentIncident);
        break;
      }
    }
  }
  next.revision = changes.toRevision;
  next.generatedAt = changes.generatedAt;
  next.recommendedPollMs = changes.recommendedPollMs;
  return HomeSnapshotSchema.parse(next);
}
