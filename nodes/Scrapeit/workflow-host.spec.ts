import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { generateZodSchema } from 'n8n-workflow';
import { tsImport } from 'tsx/esm/api';
import { describe, expect, it } from 'vitest';

describe('n8n workflow parameter defaults', () => {
  it.each(['CommonJS', 'ESM'] as const)(
    'validates omitted parameters in the %s build',
    async (build) => {
      let makeSchema = generateZodSchema;
      if (build === 'ESM') {
        // The workflow ESM build contains extensionless relative imports, which tsx resolves.
        const esm = (await tsImport(
          'n8n-workflow/dist/esm/from-ai-parse-utils.js',
          pathToFileURL(resolve('package.json')).href,
        )) as Pick<typeof import('n8n-workflow'), 'generateZodSchema'>;
        makeSchema = esm.generateZodSchema;
      }
      const count = { key: 'count', type: 'number' } as const;
      expect(makeSchema({ ...count, defaultValue: 3 }).parse(undefined)).toBe(3);

      const invalid = makeSchema({ ...count, defaultValue: 'three' });
      expect(invalid.safeParse(undefined).success).toBe(false);
      expect(invalid.parse(4)).toBe(4);
    },
  );
});
