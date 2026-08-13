import {
  CONTRACT_VERSION,
  CommandRequestSchema,
  ResidentServiceRequestInputSchema,
  ServiceAccessGrantRequestSchema,
  SimulatorControlSchema,
  TransitionRequestSchema,
  VersionedAutomationRequestSchema,
  VersionedDeleteRequestSchema,
  VersionedSceneRequestSchema,
} from '@home/contracts';
import { HomeSimulator, SimulatorError } from '@home/simulator';
import Fastify, { type FastifyRequest } from 'fastify';
import { ZodError } from 'zod';

function identity(request: FastifyRequest): string {
  const value = request.headers['x-demo-user-id'];
  if (typeof value !== 'string' || !value) {
    throw new SimulatorError('AUTH_REQUIRED', 'x-demo-user-id header is required', 401);
  }
  return value;
}

function correlationId(request: FastifyRequest): string {
  return `corr-${request.id.replaceAll(/[^a-zA-Z0-9-]/g, '')}`;
}

export function createApi(simulator = new HomeSimulator(undefined, { realtime: true })) {
  const app = Fastify({ logger: false });

  app.setErrorHandler((error, request, reply) => {
    const requestCorrelationId = correlationId(request);
    if (error instanceof SimulatorError) {
      return reply.status(error.statusCode).send({
        contractVersion: CONTRACT_VERSION,
        error: { code: error.code, message: error.message, correlationId: requestCorrelationId },
      });
    }
    if (error instanceof ZodError) {
      return reply.status(422).send({
        contractVersion: CONTRACT_VERSION,
        error: {
          code: 'VALIDATION_FAILED',
          message: 'Request validation failed',
          correlationId: requestCorrelationId,
          fieldErrors: error.flatten().fieldErrors,
        },
      });
    }
    request.log.error({ err: error }, 'request failed');
    return reply.status(500).send({
      contractVersion: CONTRACT_VERSION,
      error: {
        code: 'INTERNAL',
        message: 'Unexpected server error',
        correlationId: requestCorrelationId,
      },
    });
  });

  app.get('/health', async () => ({ status: 'ok', contractVersion: CONTRACT_VERSION }));
  app.get('/v1/session', async (request) => simulator.session(identity(request)));
  app.get('/v1/homes', async (request) => ({
    contractVersion: CONTRACT_VERSION,
    items: simulator.listHomes(identity(request)),
  }));
  app.get('/v1/portfolio', async (request) => simulator.portfolio(identity(request)));
  app.get<{ Params: { homeId: string } }>('/v1/homes/:homeId/catalog', async (request) =>
    simulator.catalog(identity(request), request.params.homeId),
  );
  app.get<{ Params: { homeId: string; floorId: string } }>(
    '/v1/homes/:homeId/plans/:floorId',
    async (request) =>
      simulator.plan(identity(request), request.params.homeId, request.params.floorId),
  );
  app.get<{ Params: { homeId: string } }>('/v1/homes/:homeId/snapshot', async (request, reply) => {
    const result = simulator.snapshot(identity(request), request.params.homeId);
    return reply
      .header('etag', `"revision-${result.revision}"`)
      .header('cache-control', 'private, no-cache')
      .send(result);
  });
  app.get<{ Params: { homeId: string }; Querystring: { since?: string } }>(
    '/v1/homes/:homeId/changes',
    async (request, reply) => {
      const since = Number(request.query.since ?? '0');
      if (!Number.isInteger(since) || since < 0) {
        throw new SimulatorError('VALIDATION_FAILED', 'since must be a non-negative integer', 422);
      }
      const result = simulator.homeChanges(identity(request), request.params.homeId, since);
      return reply.header('x-poll-after-ms', String(result.recommendedPollMs)).send(result);
    },
  );
  app.get<{
    Params: { homeId: string; entityId: string };
    Querystring: { hours?: string };
  }>('/v1/homes/:homeId/history/:entityId', async (request) => {
    const hours = Number(request.query.hours ?? '24');
    if (!Number.isInteger(hours) || hours < 1 || hours > 168) {
      throw new SimulatorError('VALIDATION_FAILED', 'hours must be 1..168', 422);
    }
    return simulator.history(
      identity(request),
      request.params.homeId,
      request.params.entityId,
      hours,
    );
  });
  app.get<{ Params: { homeId: string } }>('/v1/homes/:homeId/activity', async (request) => ({
    contractVersion: CONTRACT_VERSION,
    homeId: request.params.homeId,
    items: simulator.residentActivity(identity(request), request.params.homeId),
  }));
  app.post('/v1/commands', async (request, reply) => {
    const input = CommandRequestSchema.parse(request.body);
    const command = simulator.submitCommand(identity(request), input);
    return reply.status(202).send({ contractVersion: CONTRACT_VERSION, command });
  });
  app.put<{ Params: { homeId: string; sceneId: string } }>(
    '/v1/homes/:homeId/scenes/:sceneId',
    async (request) => ({
      contractVersion: CONTRACT_VERSION,
      scene: simulator.upsertScene(
        identity(request),
        request.params.homeId,
        request.params.sceneId,
        VersionedSceneRequestSchema.parse(request.body),
      ),
    }),
  );
  app.put<{ Params: { homeId: string; automationId: string } }>(
    '/v1/homes/:homeId/automations/:automationId',
    async (request) => ({
      contractVersion: CONTRACT_VERSION,
      automation: simulator.upsertAutomation(
        identity(request),
        request.params.homeId,
        request.params.automationId,
        VersionedAutomationRequestSchema.parse(request.body),
      ),
    }),
  );
  app.delete<{ Params: { homeId: string; automationId: string } }>(
    '/v1/homes/:homeId/automations/:automationId',
    async (request) => ({
      contractVersion: CONTRACT_VERSION,
      deletedId: simulator.deleteAutomation(
        identity(request),
        request.params.homeId,
        request.params.automationId,
        VersionedDeleteRequestSchema.parse(request.body).expectedVersion,
      ),
    }),
  );
  app.get<{ Params: { homeId: string } }>('/v1/homes/:homeId/support', async (request) => ({
    contractVersion: CONTRACT_VERSION,
    ...simulator.residentSupport(identity(request), request.params.homeId),
  }));
  app.post<{ Params: { homeId: string } }>(
    '/v1/homes/:homeId/service-requests',
    async (request) => ({
      contractVersion: CONTRACT_VERSION,
      request: simulator.createServiceRequest(
        identity(request),
        request.params.homeId,
        ResidentServiceRequestInputSchema.parse(request.body),
      ),
    }),
  );
  app.post<{ Params: { homeId: string } }>('/v1/homes/:homeId/service-grants', async (request) => ({
    contractVersion: CONTRACT_VERSION,
    grant: simulator.createServiceGrant(
      identity(request),
      request.params.homeId,
      ServiceAccessGrantRequestSchema.parse(request.body),
    ),
  }));
  app.post<{ Params: { homeId: string; grantId: string } }>(
    '/v1/homes/:homeId/service-grants/:grantId/revoke',
    async (request) => ({
      contractVersion: CONTRACT_VERSION,
      grant: simulator.revokeServiceGrant(
        identity(request),
        request.params.homeId,
        request.params.grantId,
      ),
    }),
  );
  app.post<{ Params: { homeId: string; incidentId: string } }>(
    '/v1/homes/:homeId/incidents/:incidentId/acknowledge',
    async (request) => ({
      contractVersion: CONTRACT_VERSION,
      ...simulator.acknowledgeResidentIncident(
        identity(request),
        request.params.homeId,
        request.params.incidentId,
      ),
    }),
  );
  app.get<{ Querystring: { siteId?: string } }>('/v1/audit', async (request) => {
    if (!request.query.siteId)
      throw new SimulatorError('VALIDATION_FAILED', 'siteId is required', 422);
    return {
      contractVersion: CONTRACT_VERSION,
      items: simulator.audit(identity(request), request.query.siteId),
    };
  });
  app.post<{ Params: { incidentId: string } }>(
    '/v1/incidents/:incidentId/transitions',
    async (request) => {
      const input = TransitionRequestSchema.parse(request.body);
      return {
        contractVersion: CONTRACT_VERSION,
        incident: simulator.transitionIncident(
          identity(request),
          request.params.incidentId,
          input.target,
          input.expectedRevision,
        ),
      };
    },
  );
  app.post<{ Params: { orderId: string } }>(
    '/v1/work-orders/:orderId/transitions',
    async (request) => {
      const input = TransitionRequestSchema.parse(request.body);
      return {
        contractVersion: CONTRACT_VERSION,
        workOrder: simulator.transitionWorkOrder(
          identity(request),
          request.params.orderId,
          input.target,
          input.expectedRevision,
        ),
      };
    },
  );
  app.post('/v1/simulator/control', async (request) => {
    simulator.portfolio(identity(request));
    const input = SimulatorControlSchema.parse(request.body);
    switch (input.action) {
      case 'reset':
        return simulator.reset();
      case 'pause':
        return simulator.pause(input.paused);
      case 'advance':
        return simulator.advance(input.milliseconds);
      case 'next_command_outcome':
        return simulator.setNextCommandOutcome(input.outcome);
    }
  });

  app.addHook('onSend', async (request, reply, payload) => {
    reply.header('x-correlation-id', correlationId(request));
    return payload;
  });

  return app;
}
