// tsc compiles only .ts; n8n reads the node icon and codex file next to the compiled node.
import { cpSync } from 'node:fs';

for (const file of ['nodes/Scrapeit/scrapeit.svg', 'nodes/Scrapeit/Scrapeit.node.json']) {
  cpSync(file, `dist/${file}`);
}
