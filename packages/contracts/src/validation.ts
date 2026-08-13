import type { Dataset } from './index';

export type DatasetIssue = {
  code: 'DUPLICATE_ID' | 'DANGLING_REFERENCE' | 'CREDENTIAL_LIKE_FIELD';
  path: string;
  message: string;
};

function indexIds<T extends { id: string }>(
  items: readonly T[],
  path: string,
  issues: DatasetIssue[],
) {
  const ids = new Set<string>();
  for (const [index, item] of items.entries()) {
    if (ids.has(item.id)) {
      issues.push({
        code: 'DUPLICATE_ID',
        path: `${path}.${index}.id`,
        message: `Duplicate id ${item.id}`,
      });
    }
    ids.add(item.id);
  }
  return ids;
}

function requireReference(
  value: string | undefined,
  targetIds: ReadonlySet<string>,
  path: string,
  issues: DatasetIssue[],
) {
  if (value && !targetIds.has(value)) {
    issues.push({
      code: 'DANGLING_REFERENCE',
      path,
      message: `Unknown reference ${value}`,
    });
  }
}

export function validateDatasetReferences(dataset: Dataset): DatasetIssue[] {
  const issues: DatasetIssue[] = [];
  const companyIds = indexIds(dataset.companies, 'companies', issues);
  const regionIds = indexIds(dataset.regions, 'regions', issues);
  const siteIds = indexIds(dataset.sites, 'sites', issues);
  const homeIds = indexIds(dataset.homes, 'homes', issues);
  const floorIds = indexIds(dataset.floors, 'floors', issues);
  const areaIds = indexIds(dataset.areas, 'areas', issues);
  const deviceIds = indexIds(dataset.devices, 'devices', issues);
  const entityIds = indexIds(dataset.entities, 'entities', issues);
  const userIds = indexIds(dataset.users, 'users', issues);
  const membershipIds = indexIds(dataset.memberships, 'memberships', issues);
  indexIds(dataset.scenes, 'scenes', issues);
  const cleaningPatternIds = indexIds(dataset.cleaningPatterns, 'cleaningPatterns', issues);
  const detectionIds = indexIds(dataset.detections, 'detections', issues);
  const incidentIds = indexIds(dataset.incidents, 'incidents', issues);
  indexIds(dataset.workOrders, 'workOrders', issues);
  indexIds(dataset.grants, 'grants', issues);
  indexIds(dataset.cleaningRuns, 'cleaningRuns', issues);

  dataset.regions.forEach((item, index) =>
    requireReference(item.companyId, companyIds, `regions.${index}.companyId`, issues),
  );
  dataset.sites.forEach((item, index) => {
    requireReference(item.companyId, companyIds, `sites.${index}.companyId`, issues);
    requireReference(item.regionId, regionIds, `sites.${index}.regionId`, issues);
  });
  dataset.homes.forEach((item, index) =>
    requireReference(item.siteId, siteIds, `homes.${index}.siteId`, issues),
  );
  dataset.floors.forEach((item, index) =>
    requireReference(item.homeId, homeIds, `floors.${index}.homeId`, issues),
  );
  dataset.areas.forEach((item, index) =>
    requireReference(item.floorId, floorIds, `areas.${index}.floorId`, issues),
  );
  dataset.plans.forEach((item, index) => {
    requireReference(item.floorId, floorIds, `plans.${index}.floorId`, issues);
    item.areas.forEach((area, areaIndex) =>
      requireReference(area.areaId, areaIds, `plans.${index}.areas.${areaIndex}.areaId`, issues),
    );
    item.devicePlacements.forEach((placement, placementIndex) => {
      requireReference(
        placement.deviceId,
        deviceIds,
        `plans.${index}.devicePlacements.${placementIndex}.deviceId`,
        issues,
      );
      requireReference(
        placement.floorId,
        floorIds,
        `plans.${index}.devicePlacements.${placementIndex}.floorId`,
        issues,
      );
      requireReference(
        placement.areaId,
        areaIds,
        `plans.${index}.devicePlacements.${placementIndex}.areaId`,
        issues,
      );
    });
  });
  dataset.devices.forEach((item, index) => {
    requireReference(item.homeId, homeIds, `devices.${index}.homeId`, issues);
    requireReference(item.areaId, areaIds, `devices.${index}.areaId`, issues);
  });
  dataset.entities.forEach((item, index) => {
    requireReference(item.deviceId, deviceIds, `entities.${index}.deviceId`, issues);
    requireReference(item.homeId, homeIds, `entities.${index}.homeId`, issues);
    requireReference(item.areaId, areaIds, `entities.${index}.areaId`, issues);
  });
  dataset.states.forEach((item, index) =>
    requireReference(item.entityId, entityIds, `states.${index}.entityId`, issues),
  );
  dataset.memberships.forEach((item, index) => {
    requireReference(item.userId, userIds, `memberships.${index}.userId`, issues);
    requireReference(item.homeId, homeIds, `memberships.${index}.homeId`, issues);
    item.assignedAreaIds.forEach((areaId, areaIndex) =>
      requireReference(
        areaId,
        areaIds,
        `memberships.${index}.assignedAreaIds.${areaIndex}`,
        issues,
      ),
    );
  });
  dataset.serviceAssignments.forEach((item, index) => {
    requireReference(item.userId, userIds, `serviceAssignments.${index}.userId`, issues);
    requireReference(item.companyId, companyIds, `serviceAssignments.${index}.companyId`, issues);
    item.regionIds.forEach((regionId, regionIndex) =>
      requireReference(
        regionId,
        regionIds,
        `serviceAssignments.${index}.regionIds.${regionIndex}`,
        issues,
      ),
    );
    item.siteIds.forEach((siteId, siteIndex) =>
      requireReference(siteId, siteIds, `serviceAssignments.${index}.siteIds.${siteIndex}`, issues),
    );
  });
  dataset.scenes.forEach((item, index) => {
    requireReference(item.homeId, homeIds, `scenes.${index}.homeId`, issues);
    item.steps.forEach((step, stepIndex) =>
      requireReference(
        step.entityId,
        entityIds,
        `scenes.${index}.steps.${stepIndex}.entityId`,
        issues,
      ),
    );
  });
  dataset.automations.forEach((item, index) => {
    requireReference(item.homeId, homeIds, `automations.${index}.homeId`, issues);
    if (item.trigger.kind === 'entity') {
      requireReference(
        item.trigger.entityId,
        entityIds,
        `automations.${index}.trigger.entityId`,
        issues,
      );
    }
    item.conditions.forEach((condition, conditionIndex) =>
      requireReference(
        condition.entityId,
        entityIds,
        `automations.${index}.conditions.${conditionIndex}.entityId`,
        issues,
      ),
    );
    item.actions.forEach((action, actionIndex) => {
      if ('entityId' in action) {
        requireReference(
          action.entityId,
          entityIds,
          `automations.${index}.actions.${actionIndex}.entityId`,
          issues,
        );
      } else {
        requireReference(
          action.cleaningPatternId,
          cleaningPatternIds,
          `automations.${index}.actions.${actionIndex}.cleaningPatternId`,
          issues,
        );
      }
    });
  });
  dataset.cleaningPatterns.forEach((item, index) => {
    requireReference(item.homeId, homeIds, `cleaningPatterns.${index}.homeId`, issues);
    item.areaIds.forEach((areaId, areaIndex) =>
      requireReference(areaId, areaIds, `cleaningPatterns.${index}.areaIds.${areaIndex}`, issues),
    );
    item.noGoAreaIds.forEach((areaId, areaIndex) =>
      requireReference(
        areaId,
        areaIds,
        `cleaningPatterns.${index}.noGoAreaIds.${areaIndex}`,
        issues,
      ),
    );
  });
  dataset.cleaningRuns.forEach((item, index) => {
    requireReference(item.homeId, homeIds, `cleaningRuns.${index}.homeId`, issues);
    requireReference(item.robotDeviceId, deviceIds, `cleaningRuns.${index}.robotDeviceId`, issues);
    requireReference(item.patternId, cleaningPatternIds, `cleaningRuns.${index}.patternId`, issues);
    requireReference(item.currentAreaId, areaIds, `cleaningRuns.${index}.currentAreaId`, issues);
    item.completedAreaIds.forEach((areaId, areaIndex) =>
      requireReference(
        areaId,
        areaIds,
        `cleaningRuns.${index}.completedAreaIds.${areaIndex}`,
        issues,
      ),
    );
    item.skippedAreaIds.forEach((areaId, areaIndex) =>
      requireReference(
        areaId,
        areaIds,
        `cleaningRuns.${index}.skippedAreaIds.${areaIndex}`,
        issues,
      ),
    );
  });
  dataset.contracts.forEach((item, index) => {
    requireReference(item.companyId, companyIds, `contracts.${index}.companyId`, issues);
    requireReference(item.siteId, siteIds, `contracts.${index}.siteId`, issues);
  });
  dataset.detections.forEach((item, index) => {
    requireReference(item.siteId, siteIds, `detections.${index}.siteId`, issues);
    requireReference(item.entityId, entityIds, `detections.${index}.entityId`, issues);
  });
  dataset.incidents.forEach((item, index) => {
    requireReference(item.siteId, siteIds, `incidents.${index}.siteId`, issues);
    item.detectionIds.forEach((detectionId, detectionIndex) =>
      requireReference(
        detectionId,
        detectionIds,
        `incidents.${index}.detectionIds.${detectionIndex}`,
        issues,
      ),
    );
  });
  dataset.workOrders.forEach((item, index) => {
    requireReference(item.siteId, siteIds, `workOrders.${index}.siteId`, issues);
    requireReference(item.incidentId, incidentIds, `workOrders.${index}.incidentId`, issues);
    requireReference(item.assigneeUserId, userIds, `workOrders.${index}.assigneeUserId`, issues);
  });
  dataset.grants.forEach((item, index) => {
    requireReference(item.homeId, homeIds, `grants.${index}.homeId`, issues);
    requireReference(
      item.issuedByMembershipId,
      membershipIds,
      `grants.${index}.issuedByMembershipId`,
      issues,
    );
    requireReference(item.serviceUserId, userIds, `grants.${index}.serviceUserId`, issues);
  });

  const credentialKey = /password|secret|token|credential|privatekey/i;
  const scan = (value: unknown, path: string): void => {
    if (!value || typeof value !== 'object') return;
    for (const [key, child] of Object.entries(value)) {
      const childPath = path ? `${path}.${key}` : key;
      if (credentialKey.test(key)) {
        issues.push({
          code: 'CREDENTIAL_LIKE_FIELD',
          path: childPath,
          message: `Fixture must not contain credential-like field ${key}`,
        });
      }
      scan(child, childPath);
    }
  };
  scan(dataset, 'dataset');
  return issues;
}

const incidentTransitions: Record<string, readonly string[]> = {
  open: ['acknowledged'],
  acknowledged: ['triaged'],
  triaged: ['monitoring'],
  monitoring: ['resolved'],
  resolved: ['closed', 'monitoring'],
  closed: [],
};

export function canTransitionIncident(from: string, to: string): boolean {
  return incidentTransitions[from]?.includes(to) ?? false;
}

const workOrderTransitions: Record<string, readonly string[]> = {
  draft: ['assigned', 'cancelled'],
  assigned: ['en_route', 'in_progress', 'cancelled'],
  en_route: ['in_progress', 'cancelled'],
  in_progress: ['monitoring', 'cancelled'],
  monitoring: ['completed', 'in_progress'],
  completed: [],
  cancelled: [],
};

export function canTransitionWorkOrder(from: string, to: string): boolean {
  return workOrderTransitions[from]?.includes(to) ?? false;
}
