import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vitest/config';

// wrangler bundles *.sql as Text (wrangler.jsonc rules); mirror that for vite.
const sqlAsText = (): Plugin => ({
  name: 'sql-as-text',
  enforce: 'pre',
  load(id) {
    if (id.endsWith('.sql')) return `export default ${JSON.stringify(readFileSync(id, 'utf8'))};`;
  },
});

export default defineConfig({
  plugins: [sqlAsText(), cloudflareTest({ wrangler: { configPath: './wrangler.jsonc' } })],
  test: { include: ['test/**/*.test.ts'] },
});
