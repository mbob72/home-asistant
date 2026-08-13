import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

import { generateDataset, serializeDataset, serializeManifest } from '../src/index';

const root = resolve(import.meta.dirname, '../../..');
const outputDirectory = resolve(root, 'data/generated');
const dataset = await generateDataset(root);
const expectedDataset = serializeDataset(dataset);
const expectedManifest = serializeManifest(dataset);
const actualDataset = await readFile(resolve(outputDirectory, 'portfolio.dataset.json'), 'utf8');
const actualManifest = await readFile(resolve(outputDirectory, 'portfolio.manifest.json'), 'utf8');

if (actualDataset !== expectedDataset || actualManifest !== expectedManifest) {
  throw new Error('Generated portfolio is stale; run npm run data:generate');
}
