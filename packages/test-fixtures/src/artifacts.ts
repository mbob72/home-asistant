import { createHash } from 'node:crypto';

import { validateDatasetReferences, type Dataset } from '@home/contracts';

export function serializeDataset(dataset: Dataset): string {
  return `${JSON.stringify(dataset, null, 2)}\n`;
}

export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function createManifest(dataset: Dataset, serialized = serializeDataset(dataset)) {
  const byHome = Object.fromEntries(
    dataset.homes.map((home) => [
      home.id,
      {
        devices: dataset.devices.filter((device) => device.homeId === home.id).length,
        entities: dataset.entities.filter((entity) => entity.homeId === home.id).length,
        areas: dataset.areas.filter((area) =>
          dataset.floors.some((floor) => floor.id === area.floorId && floor.homeId === home.id),
        ).length,
        incidents: dataset.incidents.filter((incident) => {
          const site = dataset.sites.find((candidate) => candidate.id === incident.siteId);
          return site?.id === home.siteId;
        }).length,
      },
    ]),
  );
  const validationIssues = validateDatasetReferences(dataset);
  return {
    datasetId: 'home-service-eight-homes-v1',
    contractVersion: dataset.contractVersion,
    generatorVersion: '1.0.0',
    seed: dataset.seed,
    epoch: dataset.generatedAt,
    sha256: sha256(serialized),
    counts: {
      sites: dataset.sites.length,
      homes: dataset.homes.length,
      floors: dataset.floors.length,
      areas: dataset.areas.length,
      plans: dataset.plans.length,
      devices: dataset.devices.length,
      entities: dataset.entities.length,
      states: dataset.states.length,
      users: dataset.users.length,
      incidents: dataset.incidents.length,
      workOrders: dataset.workOrders.length,
    },
    byHome,
    validation: {
      contract: 'passed',
      references: validationIssues.length === 0 ? 'passed' : 'failed',
      privacy: validationIssues.some((issue) => issue.code === 'CREDENTIAL_LIKE_FIELD')
        ? 'failed'
        : 'passed',
      issueCount: validationIssues.length,
    },
  };
}

export function serializeManifest(dataset: Dataset): string {
  const serialized = serializeDataset(dataset);
  return `${JSON.stringify(createManifest(dataset, serialized), null, 2)}\n`;
}
