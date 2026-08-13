import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { serializeOpenApiDocument } from './openapi-document';

const path = resolve(import.meta.dirname, '../openapi.json');
if ((await readFile(path, 'utf8')) !== serializeOpenApiDocument()) {
  throw new Error('services/api/openapi.json is stale; run npm run api:openapi:generate');
}
