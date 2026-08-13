import { describe, expect, it } from 'vitest';

import { validateDatasetReferences } from '@home/contracts';

import { generateDataset, serializeDataset } from './index';

describe('canonical eight-home dataset', () => {
  it('matches the declared portfolio counts', async () => {
    const dataset = await generateDataset();
    expect(dataset.homes).toHaveLength(8);
    expect(dataset.sites).toHaveLength(8);
    expect(dataset.devices).toHaveLength(644);
    expect(dataset.entities).toHaveLength(1420);
    expect(dataset.states).toHaveLength(1420);
  });

  it('has no duplicate, dangling or privacy issues', async () => {
    expect(validateDatasetReferences(await generateDataset())).toEqual([]);
  });

  it('is byte-for-byte deterministic for the same seed', async () => {
    expect(serializeDataset(await generateDataset())).toBe(
      serializeDataset(await generateDataset()),
    );
  });

  it('contains the mandatory initial scenarios H01-H08', async () => {
    const dataset = await generateDataset();
    const statuses = Object.fromEntries(dataset.sites.map((site) => [site.id, site.status]));
    expect(statuses).toEqual({
      'site-h01': 'warning',
      'site-h02': 'major',
      'site-h03': 'offline',
      'site-h04': 'critical',
      'site-h05': 'warning',
      'site-h06': 'warning',
      'site-h07': 'major',
      'site-h08': 'normal',
    });
    expect(dataset.cleaningRuns.find((run) => run.homeId === 'home-h06')?.status).toBe('blocked');
    expect(dataset.workOrders.some((order) => order.id === 'work-order-h08-maintenance')).toBe(
      true,
    );
  });

  it('places plan geometry and markers inside scene bounds', async () => {
    const dataset = await generateDataset();
    for (const plan of dataset.plans) {
      for (const area of plan.areas) {
        for (const point of [...area.polygon, area.labelPoint]) {
          expect(point.x).toBeGreaterThanOrEqual(0);
          expect(point.y).toBeGreaterThanOrEqual(0);
          expect(point.x).toBeLessThanOrEqual(plan.width);
          expect(point.y).toBeLessThanOrEqual(plan.height);
        }
      }
      for (const placement of plan.devicePlacements) {
        expect(placement.point.x).toBeGreaterThanOrEqual(0);
        expect(placement.point.y).toBeGreaterThanOrEqual(0);
        expect(placement.point.x).toBeLessThanOrEqual(plan.width);
        expect(placement.point.y).toBeLessThanOrEqual(plan.height);
      }
    }
  });
});
