import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { serializeOpenApiDocument } from './openapi-document';

await writeFile(resolve(import.meta.dirname, '../openapi.json'), serializeOpenApiDocument());
