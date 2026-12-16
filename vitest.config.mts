import { createRequire } from 'node:module';

import { defineConfig } from 'vitest/config';

const require = createRequire(import.meta.url);

export default defineConfig({
  resolve: {
    // n8n loads nodes as CommonJS, so tests use the CommonJS build too. Its ESM build is not loadable
    // natively, and transforming it is slow and floods the output with sourcemap warnings.
    alias: { 'n8n-workflow': require.resolve('n8n-workflow') },
  },
  test: {
    server: { deps: { external: [/n8n-workflow/u] } },
  },
});
