import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { generateDataset, serializeDataset, serializeManifest } from '../src/index';

const root = resolve(import.meta.dirname, '../../..');
const outputDirectory = resolve(root, 'data/generated');
const dataset = await generateDataset(root);
await mkdir(outputDirectory, { recursive: true });
await writeFile(resolve(outputDirectory, 'portfolio.dataset.json'), serializeDataset(dataset));
await writeFile(resolve(outputDirectory, 'portfolio.manifest.json'), serializeManifest(dataset));
