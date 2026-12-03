/// <reference types="vitest/config" />
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';

const pkg = JSON.parse(readFileSync('./package.json', 'utf8')) as { version: string };
// BUILD = head commit time in minutes (platforms.md §2); falls back to now outside git
let build = Math.floor(Date.now() / 60000);
try { build = Math.floor(Number(execSync('git log -1 --format=%ct').toString().trim()) / 60); } catch { /* no git */ }

export default defineConfig({
  base: './',
  plugins: [react(), tailwind()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version), __BUILD__: JSON.stringify(build) },
  test: { include: ['src/**/*.test.{ts,tsx}'], environment: 'jsdom', globals: true, setupFiles: ['src/test/setup.ts'], css: false },
});
