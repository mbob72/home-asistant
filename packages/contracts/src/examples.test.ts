import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { ErrorEnvelopeSchema, HomeSnapshotSchema } from './index';

function fixture(name: string): unknown {
  return JSON.parse(readFileSync(resolve(process.cwd(), 'contracts/examples', name), 'utf8'));
}

describe('published contract examples', () => {
  it('keeps the home snapshot example valid', () => {
    expect(HomeSnapshotSchema.parse(fixture('home-snapshot.json')).revision).toBe(42);
  });

  it('keeps the error example valid', () => {
    expect(ErrorEnvelopeSchema.parse(fixture('forbidden-error.json')).error.code).toBe('FORBIDDEN');
  });

  it('tolerates an unknown forward-compatible response field', () => {
    const value = { ...(fixture('home-snapshot.json') as object), futureHint: 'ignored-by-v1' };
    expect(HomeSnapshotSchema.parse(value).homeId).toBe('home-h01');
  });
});
