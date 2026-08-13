import { z } from 'zod';

import { WireContractSchemas } from '../src/index';

export function createSchemaDocument() {
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Home Service Mobile wire contracts',
    version: '1.0.0',
    definitions: Object.fromEntries(
      Object.entries(WireContractSchemas).map(([name, contract]) => [
        name,
        z.toJSONSchema(contract, { target: 'draft-2020-12' }),
      ]),
    ),
  };
}

export function serializeSchemaDocument(): string {
  return `${JSON.stringify(createSchemaDocument(), null, 2)}\n`;
}
