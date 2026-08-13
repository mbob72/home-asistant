import { describe, expect, it } from 'vitest';
import { serviceSites, sortSitesByAttention } from './index';

describe('service portfolio fixtures', () => {
  it('contains the canonical eight distinct sites', () => {
    expect(serviceSites).toHaveLength(8);
    expect(new Set(serviceSites.map((site) => site.id)).size).toBe(8);
  });

  it('sorts critical sites before normal sites', () => {
    const sorted = sortSitesByAttention(serviceSites);
    expect(sorted[0]?.id).toBe('site-h04');
    expect(sorted.at(-1)?.id).toBe('site-h08');
  });
});
