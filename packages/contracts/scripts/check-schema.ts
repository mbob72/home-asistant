import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { serializeSchemaDocument } from './schema-document';

const root = resolve(import.meta.dirname, '../../..');
const path = resolve(root, 'contracts/domain.schema.json');
const actual = await readFile(path, 'utf8');
const expected = serializeSchemaDocument();

if (actual !== expected) {
  throw new Error('contracts/domain.schema.json is stale; run npm run contracts:generate');
}
