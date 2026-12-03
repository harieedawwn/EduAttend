// E2E: three browser contexts against a local Worker (wrangler dev, local D1) and the web build pointed at it.
// Uses the system Chrome (CHROME_PATH) — never downloads a browser. Port 5173 is on the Worker's CORS list.
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 120_000,
  workers: 1,
  reporter: [['dot']],
  use: { baseURL: 'http://localhost:5173', trace: 'off', launchOptions: { executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome', args: ['--no-sandbox'] } },
  webServer: [
    { command: 'rm -rf ../.e2e/state && npx wrangler dev --local --port 8787 --persist-to ../.e2e/state', cwd: 'worker', url: 'http://localhost:8787/api/health', timeout: 90_000, reuseExistingServer: false },
    {
      command: 'npx vite build --outDir .e2e/dist --emptyOutDir && npx vite preview --outDir .e2e/dist --port 5173 --strictPort',
      url: 'http://localhost:5173', timeout: 120_000, reuseExistingServer: false,
      env: { VITE_API_BASE: 'http://localhost:8787' },
    },
  ],
});
