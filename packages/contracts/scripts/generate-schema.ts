import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { serializeSchemaDocument } from './schema-document';

const root = resolve(import.meta.dirname, '../../..');
const outputDirectory = resolve(root, 'contracts');
await mkdir(outputDirectory, { recursive: true });

await writeFile(resolve(outputDirectory, 'domain.schema.json'), serializeSchemaDocument());
