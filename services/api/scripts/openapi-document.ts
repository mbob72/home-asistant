import { CONTRACT_VERSION } from '@home/contracts';

const operations = {
  '/health': { get: { summary: 'Liveness and contract version' } },
  '/v1/session': {
    get: { summary: 'Current mock identity and scopes', security: [{ demoIdentity: [] }] },
  },
  '/v1/homes': {
    get: { summary: 'Homes available to current identity', security: [{ demoIdentity: [] }] },
  },
  '/v1/portfolio': {
    get: { summary: 'Assigned service portfolio', security: [{ demoIdentity: [] }] },
  },
  '/v1/homes/{homeId}/catalog': {
    get: { summary: 'Stable home catalog', security: [{ demoIdentity: [] }] },
  },
  '/v1/homes/{homeId}/plans/{floorId}': {
    get: { summary: 'Prepared floor scene', security: [{ demoIdentity: [] }] },
  },
  '/v1/homes/{homeId}/snapshot': {
    get: { summary: 'Atomic resident projection', security: [{ demoIdentity: [] }] },
  },
  '/v1/homes/{homeId}/changes': {
    get: { summary: 'Incremental changes after revision', security: [{ demoIdentity: [] }] },
  },
  '/v1/homes/{homeId}/history/{entityId}': {
    get: { summary: 'Deterministic hourly history', security: [{ demoIdentity: [] }] },
  },
  '/v1/homes/{homeId}/activity': {
    get: { summary: 'Privacy-aware resident activity journal', security: [{ demoIdentity: [] }] },
  },
  '/v1/commands': {
    post: { summary: 'Submit idempotent resident command', security: [{ demoIdentity: [] }] },
  },
  '/v1/homes/{homeId}/scenes/{sceneId}': {
    put: { summary: 'Create/update a versioned lighting scene', security: [{ demoIdentity: [] }] },
  },
  '/v1/homes/{homeId}/automations/{automationId}': {
    put: { summary: 'Create/update versioned automation', security: [{ demoIdentity: [] }] },
    delete: { summary: 'Delete versioned automation', security: [{ demoIdentity: [] }] },
  },
  '/v1/homes/{homeId}/support': {
    get: {
      summary: 'Resident service status, grants and requests',
      security: [{ demoIdentity: [] }],
    },
  },
  '/v1/homes/{homeId}/service-requests': {
    post: { summary: 'Create resident service request', security: [{ demoIdentity: [] }] },
  },
  '/v1/homes/{homeId}/service-grants': {
    post: { summary: 'Create temporary service access grant', security: [{ demoIdentity: [] }] },
  },
  '/v1/homes/{homeId}/service-grants/{grantId}/revoke': {
    post: { summary: 'Revoke service access grant', security: [{ demoIdentity: [] }] },
  },
  '/v1/homes/{homeId}/incidents/{incidentId}/acknowledge': {
    post: {
      summary: 'Record resident acknowledgement without resolving incident',
      security: [{ demoIdentity: [] }],
    },
  },
  '/v1/audit': {
    get: { summary: 'Service audit events by assigned site', security: [{ demoIdentity: [] }] },
  },
  '/v1/incidents/{incidentId}/transitions': {
    post: {
      summary: 'Transition incident with optimistic concurrency',
      security: [{ demoIdentity: [] }],
    },
  },
  '/v1/work-orders/{orderId}/transitions': {
    post: {
      summary: 'Transition work order with optimistic concurrency',
      security: [{ demoIdentity: [] }],
    },
  },
  '/v1/simulator/control': {
    post: {
      summary: 'Local demo virtual clock and outcome control',
      security: [{ demoIdentity: [] }],
    },
  },
} as const;

export function createOpenApiDocument() {
  return {
    openapi: '3.1.0',
    info: {
      title: 'Home Service Prototype API',
      version: CONTRACT_VERSION,
      description: 'Authoritative short-polling API over the deterministic eight-home simulator.',
    },
    servers: [{ url: 'http://localhost:4100' }],
    paths: operations,
    components: {
      securitySchemes: {
        demoIdentity: { type: 'apiKey', in: 'header', name: 'x-demo-user-id' },
      },
      schemas: {
        note: {
          description:
            'Canonical schemas are generated in contracts/domain.schema.json from @home/contracts.',
        },
      },
    },
  };
}

export function serializeOpenApiDocument(): string {
  return `${JSON.stringify(createOpenApiDocument(), null, 2)}\n`;
}
