import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { CONTRACT_VERSION, DatasetSchema, type Dataset, type EntityState } from '@home/contracts';

type CuratedHome = {
  code: string;
  name: string;
  region: string;
  timezone: string;
  latitude: number;
  longitude: number;
  status: Dataset['sites'][number]['status'];
  devices: number;
  entities: number;
  floors: number;
  scenario: string;
};

type CuratedPortfolio = {
  datasetId: string;
  seed: number;
  epoch: string;
  generatorVersion: string;
  homes: CuratedHome[];
};

const deviceKinds: readonly Dataset['devices'][number]['kind'][] = [
  'light',
  'sensor',
  'climate',
  'cover',
  'safety',
  'meter',
  'lock',
  'gateway',
  'valve',
  'cleaning_robot',
  'ev_charger',
  'irrigation',
];

const primaryCapability: Record<
  Dataset['devices'][number]['kind'],
  Dataset['entities'][number]['capability']
> = {
  light: 'switch',
  climate: 'temperature',
  sensor: 'presence',
  cover: 'position',
  lock: 'lock',
  safety: 'alarm',
  meter: 'energy',
  cleaning_robot: 'cleaning',
  gateway: 'connectivity',
  camera_status: 'connectivity',
  valve: 'switch',
  ev_charger: 'power',
  irrigation: 'switch',
};

const secondaryCapabilities: readonly Dataset['entities'][number]['capability'][] = [
  'brightness',
  'color_temperature',
  'humidity',
  'co2',
  'illuminance',
  'contact',
  'leak',
  'smoke',
  'gas',
  'power',
  'battery',
  'connectivity',
];

const synthetic = { dataOrigin: 'synthetic' as const, transformationVersion: 'generator-1.0.0' };

function stateValue(
  capability: Dataset['entities'][number]['capability'],
  index: number,
): EntityState['reported'] {
  if (['switch', 'presence', 'contact', 'leak', 'smoke', 'gas', 'alarm'].includes(capability)) {
    return { kind: 'boolean', value: false };
  }
  if (capability === 'connectivity') {
    return { kind: 'enum', value: 'online', options: ['online', 'degraded', 'offline'] };
  }
  if (capability === 'cleaning') {
    return { kind: 'enum', value: 'docked', options: ['docked', 'cleaning', 'paused', 'blocked'] };
  }
  if (capability === 'lock') {
    return { kind: 'enum', value: 'locked', options: ['locked', 'unlocked', 'jammed'] };
  }
  const unitByCapability: Partial<Record<Dataset['entities'][number]['capability'], string>> = {
    temperature: '°C',
    humidity: '%',
    co2: 'ppm',
    illuminance: 'lx',
    power: 'W',
    energy: 'kWh',
    battery: '%',
    brightness: '%',
    color_temperature: 'K',
    position: '%',
  };
  const valueByCapability: Partial<Record<Dataset['entities'][number]['capability'], number>> = {
    temperature: 21.5 + (index % 8) / 10,
    humidity: 42 + (index % 12),
    co2: 650 + (index % 8) * 30,
    illuminance: 110 + (index % 10) * 20,
    power: 250 + (index % 10) * 40,
    energy: 12 + index / 10,
    battery: 72 + (index % 20),
    brightness: 60,
    color_temperature: 3200,
    position: 0,
  };
  return {
    kind: 'number',
    value: valueByCapability[capability] ?? index,
    unit: unitByCapability[capability],
  };
}

function rectangle(index: number) {
  const column = index % 2;
  const row = Math.floor(index / 2);
  const x = 10 + column * 145;
  const y = 10 + row * 85;
  return {
    polygon: [
      { x, y },
      { x: x + 130, y },
      { x: x + 130, y: y + 70 },
      { x, y: y + 70 },
    ],
    labelPoint: { x: x + 65, y: y + 35 },
  };
}

export async function loadCuratedPortfolio(root = process.cwd()): Promise<CuratedPortfolio> {
  const raw = await readFile(resolve(root, 'data/curated/portfolio.json'), 'utf8');
  return JSON.parse(raw) as CuratedPortfolio;
}

export async function generateDataset(root = process.cwd()): Promise<Dataset> {
  const curated = await loadCuratedPortfolio(root);
  const companies: Dataset['companies'] = [{ id: 'company-demo', name: 'Home Care Demo' }];
  const regions: Dataset['regions'] = [];
  const sites: Dataset['sites'] = [];
  const homes: Dataset['homes'] = [];
  const floors: Dataset['floors'] = [];
  const areas: Dataset['areas'] = [];
  const plans: Dataset['plans'] = [];
  const devices: Dataset['devices'] = [];
  const entities: Dataset['entities'] = [];
  const states: Dataset['states'] = [];
  const users: Dataset['users'] = [];
  const memberships: Dataset['memberships'] = [];
  const serviceAssignments: Dataset['serviceAssignments'] = [];
  const contracts: Dataset['contracts'] = [];
  const grants: Dataset['grants'] = [];
  const scenes: Dataset['scenes'] = [];
  const automations: Dataset['automations'] = [];
  const cleaningPatterns: Dataset['cleaningPatterns'] = [];
  const cleaningRuns: Dataset['cleaningRuns'] = [];
  const detections: Dataset['detections'] = [];
  const incidents: Dataset['incidents'] = [];
  const workOrders: Dataset['workOrders'] = [];

  users.push(
    {
      id: 'user-service-dispatcher',
      displayName: 'Demo Dispatcher',
      kind: 'service',
      synthetic: true,
    },
    { id: 'user-service-engineer', displayName: 'Demo Engineer', kind: 'service', synthetic: true },
    {
      id: 'user-service-field',
      displayName: 'Demo Field Technician',
      kind: 'service',
      synthetic: true,
    },
  );

  for (const [homeIndex, item] of curated.homes.entries()) {
    const siteId = `site-${item.code}`;
    const homeId = `home-${item.code}`;
    const regionId = `region-${item.code}`;
    regions.push({
      id: regionId,
      companyId: 'company-demo',
      name: item.region,
      timezone: item.timezone,
    });
    sites.push({
      id: siteId,
      companyId: 'company-demo',
      regionId,
      name: item.name,
      timezone: item.timezone,
      location: {
        latitude: item.latitude,
        longitude: item.longitude,
        precision: 'approximate',
      },
      status: item.status,
      provenance: synthetic,
    });
    homes.push({
      id: homeId,
      siteId,
      name: item.name,
      primaryMode: item.code === 'h03' ? 'vacation' : 'home',
      overlays:
        item.code === 'h01'
          ? ['guest']
          : item.code === 'h04'
            ? ['emergency']
            : item.code === 'h06'
              ? ['cleaning']
              : item.code === 'h08'
                ? ['service']
                : [],
      catalogVersion: 1,
      planVersion: 1,
      provenance: item.code === 'h01' ? { ...synthetic, dataOrigin: 'curated' } : synthetic,
    });
    contracts.push({
      id: `contract-${item.code}`,
      companyId: 'company-demo',
      siteId,
      active: true,
      slaMinutes: { critical: 15, major: 60 },
    });

    const homeAreaIds: string[] = [];
    for (let level = 1; level <= item.floors; level += 1) {
      const floorId = `floor-${item.code}-${level}`;
      floors.push({
        id: floorId,
        homeId,
        level,
        name: `${level} этаж`,
        provenance: item.code === 'h01' ? { ...synthetic, dataOrigin: 'curated' } : synthetic,
      });
      const areaNames =
        item.code === 'h01'
          ? level === 1
            ? ['Гостиная', 'Кухня', 'Кабинет', 'Гараж']
            : ['Спальня', 'Детская А', 'Детская Б', 'Ванная']
          : [`Гостиная ${level}`, `Спальня ${level}`, `Санузел ${level}`, `Техзона ${level}`];
      const planAreas: Dataset['plans'][number]['areas'] = [];
      for (const [areaIndex, name] of areaNames.entries()) {
        const slug = `${level}-${areaIndex + 1}`;
        const areaId = `area-${item.code}-${slug}`;
        homeAreaIds.push(areaId);
        areas.push({
          id: areaId,
          floorId,
          name,
          kind: name.includes('Тех') || name === 'Гараж' ? 'service' : 'room',
          private: name.includes('Спальня') || name.includes('Детская'),
          provenance: item.code === 'h01' ? { ...synthetic, dataOrigin: 'curated' } : synthetic,
        });
        planAreas.push({ areaId, ...rectangle(areaIndex) });
      }
      plans.push({
        floorId,
        version: 1,
        width: 300,
        height: 360,
        areas: planAreas,
        devicePlacements: [],
        provenance: item.code === 'h01' ? { ...synthetic, dataOrigin: 'curated' } : synthetic,
      });
    }

    const homeDevices: Dataset['devices'] = [];
    const homeEntities: Dataset['entities'] = [];
    for (let deviceIndex = 0; deviceIndex < item.devices; deviceIndex += 1) {
      const generatedKind = deviceKinds[(deviceIndex + homeIndex) % deviceKinds.length];
      const kind =
        item.code === 'h01'
          ? deviceIndex < 2
            ? 'cleaning_robot'
            : generatedKind === 'cleaning_robot'
              ? 'light'
              : generatedKind
          : generatedKind;
      const capability = primaryCapability[kind];
      const id = `device-${item.code}-${String(deviceIndex + 1).padStart(3, '0')}`;
      const areaId =
        item.code === 'h01' && deviceIndex === 2
          ? homeAreaIds[0]
          : homeAreaIds[deviceIndex % homeAreaIds.length];
      const device: Dataset['devices'][number] = {
        id,
        homeId,
        areaId,
        name: `${kind.replaceAll('_', ' ')} ${deviceIndex + 1}`,
        kind,
        model: `SIM-${kind.toUpperCase()}-1`,
        capabilities: [capability],
        provenance: synthetic,
      };
      homeDevices.push(device);
      homeEntities.push({
        id: `entity-${item.code}-${String(deviceIndex + 1).padStart(3, '0')}-1`,
        deviceId: id,
        homeId,
        areaId,
        name: `${device.name} · ${capability}`,
        capability,
        writable: [
          'switch',
          'brightness',
          'color_temperature',
          'position',
          'temperature',
          'lock',
          'cleaning',
        ].includes(capability),
        binding: {
          adapter: 'simulator',
          channel: `sim-${item.code}-${String(deviceIndex + 1).padStart(3, '0')}-1`,
          provenance: synthetic,
        },
      });
    }
    let extraIndex = 0;
    while (homeEntities.length < item.entities) {
      const deviceIndex = extraIndex % homeDevices.length;
      const device = homeDevices[deviceIndex];
      const capability = secondaryCapabilities[extraIndex % secondaryCapabilities.length];
      if (!device.capabilities.includes(capability)) device.capabilities.push(capability);
      const sequence = Math.floor(extraIndex / homeDevices.length) + 2;
      homeEntities.push({
        id: `entity-${item.code}-${String(deviceIndex + 1).padStart(3, '0')}-${sequence}`,
        deviceId: device.id,
        homeId,
        areaId: device.areaId,
        name: `${device.name} · ${capability}`,
        capability,
        writable: ['brightness', 'color_temperature', 'position'].includes(capability),
        binding: {
          adapter: 'simulator',
          channel: `sim-${item.code}-${String(deviceIndex + 1).padStart(3, '0')}-${sequence}`,
          provenance: synthetic,
        },
      });
      extraIndex += 1;
    }
    devices.push(...homeDevices);
    entities.push(...homeEntities);
    homeEntities.forEach((entity, entityIndex) => {
      const offline = item.code === 'h03' && entity.capability === 'connectivity';
      states.push({
        entityId: entity.id,
        reported: offline
          ? { kind: 'enum', value: 'degraded', options: ['online', 'degraded', 'offline'] }
          : stateValue(entity.capability, entityIndex),
        quality: offline ? 'stale' : 'good',
        observedAt: curated.epoch,
        revision: 1,
      });
    });

    const firstAreaId = homeAreaIds[0];
    const firstLight =
      homeEntities.find(
        (entity) => entity.capability === 'switch' && entity.areaId === firstAreaId,
      ) ??
      homeEntities.find((entity) => entity.capability === 'switch') ??
      homeEntities[0];
    scenes.push({
      id: `scene-${item.code}-evening`,
      homeId,
      name: item.code === 'h01' ? 'Кино' : 'Основной свет',
      version: 1,
      steps: [{ entityId: firstLight.id, target: { kind: 'boolean', value: true } }],
      publishedForRoles: ['child', 'guest', 'adult', 'supervisor'],
      kind: 'lighting',
      previewSeconds: 15,
    });
    automations.push({
      id: `automation-${item.code}-night`,
      homeId,
      name: 'Ночной маршрут',
      version: 1,
      enabled: true,
      trigger: { kind: 'mode', mode: 'night' },
      conditions: [],
      actions: [{ entityId: firstLight.id, target: { kind: 'boolean', value: true } }],
      priority: 50,
      summary: 'В режиме Ночь включает слабый маршрутный свет.',
    });
    if (item.code === 'h01') {
      automations.push({
        id: 'automation-h01-clean-after-away',
        homeId,
        name: 'Уборка после ухода',
        version: 1,
        enabled: true,
        trigger: { kind: 'mode', mode: 'away' },
        conditions: [],
        actions: [{ cleaningPatternId: 'cleaning-pattern-h01-quick' }],
        priority: 60,
        summary: 'После перехода в режим «Ушли» запускает тихую pet-safe уборку гостиной.',
      });
      automations.push({
        id: 'automation-h01-clean-schedule',
        homeId,
        name: 'Уборка по расписанию',
        version: 1,
        enabled: true,
        trigger: { kind: 'schedule', cron: '0 11 * * 1,3,5' },
        conditions: [],
        actions: [{ cleaningPatternId: 'cleaning-pattern-h01-floor-one' }],
        priority: 40,
        summary: 'По понедельникам, средам и пятницам в 11:00 запускает первый этаж.',
      });
    }
    cleaningPatterns.push({
      id: `cleaning-pattern-${item.code}-quick`,
      homeId,
      name: 'Быстрая уборка',
      version: 1,
      areaIds: [firstAreaId],
      mode: 'vacuum',
      quiet: true,
      petSafe: true,
      noGoAreaIds: [],
      publishedForRoles: ['child', 'adult', 'supervisor'],
    });
    if (item.code === 'h01') {
      cleaningPatterns.push(
        {
          id: 'cleaning-pattern-h01-kitchen',
          homeId,
          name: 'Только кухня',
          version: 1,
          areaIds: [homeAreaIds[1]],
          mode: 'vacuum_and_wet',
          quiet: false,
          petSafe: true,
          noGoAreaIds: [],
          publishedForRoles: ['child', 'adult', 'supervisor'],
        },
        {
          id: 'cleaning-pattern-h01-floor-one',
          homeId,
          name: 'Весь первый этаж',
          version: 1,
          areaIds: homeAreaIds.slice(0, 4),
          mode: 'vacuum',
          quiet: false,
          petSafe: true,
          noGoAreaIds: [homeAreaIds[3]],
          publishedForRoles: ['adult', 'supervisor'],
        },
        {
          id: 'cleaning-pattern-h01-quiet-children',
          homeId,
          name: 'Тихая детская',
          version: 1,
          areaIds: homeAreaIds.slice(5, 7),
          mode: 'vacuum',
          quiet: true,
          petSafe: true,
          noGoAreaIds: [],
          publishedForRoles: ['adult', 'supervisor'],
        },
      );
    }

    if (item.code === 'h01' || item.code === 'h06') {
      const robot =
        homeDevices.find((device) => device.kind === 'cleaning_robot') ?? homeDevices[0];
      cleaningRuns.push({
        id: `cleaning-run-${item.code}-initial`,
        homeId,
        robotDeviceId: robot.id,
        patternId: `cleaning-pattern-${item.code}-quick`,
        status: item.code === 'h06' ? 'blocked' : 'completed',
        currentAreaId: item.code === 'h06' ? firstAreaId : undefined,
        completedAreaIds: item.code === 'h01' ? [firstAreaId] : [],
        skippedAreaIds: [],
        blockedReason: item.code === 'h06' ? 'maintenance' : undefined,
        revision: 1,
      });
    }

    const roleUsers = ['child', 'guest', 'adult', 'supervisor'] as const;
    for (const role of roleUsers) {
      const userId = `user-${item.code}-${role}`;
      users.push({
        id: userId,
        displayName: `${item.name} ${role}`,
        kind: 'resident',
        synthetic: true,
      });
      const scopedAreas = role === 'child' || role === 'guest' ? [homeAreaIds[0]] : undefined;
      memberships.push({
        id: `membership-${item.code}-${role}`,
        userId,
        homeId,
        role,
        scope: {
          homeId,
          areaIds: scopedAreas,
          validUntil: role === 'guest' ? '2026-08-20T12:00:00.000+00:00' : undefined,
        },
        assignedAreaIds: scopedAreas ?? [],
        active: true,
      });
    }

    if (item.status !== 'normal') {
      const detectionId = `detection-${item.code}-initial`;
      const incidentId = `incident-${item.code}-initial`;
      const severity =
        item.status === 'critical' ? 'critical' : item.status === 'warning' ? 'warning' : 'major';
      detections.push({
        id: detectionId,
        siteId,
        entityId: homeEntities[0].id,
        kind: item.code === 'h03' || item.code === 'h07' ? 'connectivity' : 'device_fault',
        severity,
        summary: item.scenario,
        detectedAt: curated.epoch,
      });
      incidents.push({
        id: incidentId,
        siteId,
        detectionIds: [detectionId],
        severity,
        status: 'open',
        title: item.scenario.replaceAll('_', ' '),
        residentSummary: `Сценарий дома: ${item.scenario.replaceAll('_', ' ')}`,
        serviceSummary: `Synthetic initial incident ${item.code}: ${item.scenario}`,
        revision: 1,
        openedAt: curated.epoch,
      });
      if (['h02', 'h04', 'h07'].includes(item.code)) {
        workOrders.push({
          id: `work-order-${item.code}-initial`,
          siteId,
          incidentId,
          assigneeUserId: 'user-service-field',
          status: 'assigned',
          title: `Диагностика ${item.name}`,
          checklist: [
            { id: `check-${item.code}-telemetry`, title: 'Проверить телеметрию', completed: false },
            { id: `check-${item.code}-resident`, title: 'Согласовать доступ', completed: false },
          ],
          revision: 1,
        });
      }
    }
    if (item.code === 'h08') {
      workOrders.push({
        id: 'work-order-h08-maintenance',
        siteId,
        assigneeUserId: 'user-service-field',
        status: 'assigned',
        title: 'Плановая замена фильтра',
        checklist: [{ id: 'check-h08-filter', title: 'Заменить фильтр', completed: false }],
        revision: 1,
      });
    }

    plans
      .filter((plan) => plan.floorId.startsWith(`floor-${item.code}-`))
      .forEach((plan) => {
        const floorDeviceIds = homeDevices
          .filter((device) => {
            const area = areas.find((candidate) => candidate.id === device.areaId);
            return area?.floorId === plan.floorId;
          })
          .slice(0, 40);
        plan.devicePlacements = floorDeviceIds.map((device, placementIndex) => ({
          deviceId: device.id,
          floorId: plan.floorId,
          areaId: device.areaId,
          point: {
            x: 35 + (placementIndex % 8) * 30,
            y: 35 + (Math.floor(placementIndex / 8) % 8) * 30,
          },
        }));
      });
  }

  serviceAssignments.push(
    {
      id: 'assignment-dispatcher-all',
      userId: 'user-service-dispatcher',
      companyId: 'company-demo',
      role: 'dispatcher',
      regionIds: regions.map((region) => region.id),
      siteIds: sites.map((site) => site.id),
      active: true,
    },
    {
      id: 'assignment-engineer-all',
      userId: 'user-service-engineer',
      companyId: 'company-demo',
      role: 'engineer',
      regionIds: regions.map((region) => region.id),
      siteIds: sites.map((site) => site.id),
      active: true,
    },
    {
      id: 'assignment-field-all',
      userId: 'user-service-field',
      companyId: 'company-demo',
      role: 'field_technician',
      regionIds: regions.map((region) => region.id),
      siteIds: sites.map((site) => site.id),
      active: true,
    },
  );
  memberships.push({
    id: 'membership-h03-secondary-supervisor',
    userId: 'user-h01-supervisor',
    homeId: 'home-h03',
    role: 'supervisor',
    scope: { homeId: 'home-h03' },
    assignedAreaIds: [],
    active: true,
  });
  memberships.push({
    id: 'membership-h06-secondary-supervisor',
    userId: 'user-h01-supervisor',
    homeId: 'home-h06',
    role: 'supervisor',
    scope: { homeId: 'home-h06' },
    assignedAreaIds: [],
    active: true,
  });
  grants.push({
    id: 'grant-h01-diagnostics',
    homeId: 'home-h01',
    issuedByMembershipId: 'membership-h01-supervisor',
    serviceUserId: 'user-service-engineer',
    purpose: 'Проверка фильтра вентиляции',
    permissions: ['telemetry.read', 'diagnostics.run'],
    validFrom: '2026-08-13T11:00:00.000+00:00',
    validUntil: '2026-08-14T11:00:00.000+00:00',
  });

  return DatasetSchema.parse({
    contractVersion: CONTRACT_VERSION,
    generatedAt: curated.epoch,
    seed: curated.seed,
    companies,
    regions,
    sites,
    homes,
    floors,
    areas,
    plans,
    devices,
    entities,
    states,
    users,
    memberships,
    serviceAssignments,
    contracts,
    grants,
    scenes,
    automations,
    cleaningPatterns,
    cleaningRuns,
    detections,
    incidents,
    workOrders,
  });
}
