/// <reference types="vitest/config" />
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const pkg = JSON.parse(readFileSync('./package.json', 'utf8')) as { version: string };
// BUILD = head commit time in minutes (platforms.md §2); falls back to now outside git
let build = Math.floor(Date.now() / 60000);
try { build = Math.floor(Number(execSync('git log -1 --format=%ct').toString().trim()) / 60); } catch { /* no git */ }

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwind(),
    // Web/PWA only: native and Electron never call registerSW (src/platform/updater/web.ts is not used there).
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        name: 'EduAttend', short_name: 'EduAttend', lang: 'vi', start_url: './', scope: './', display: 'standalone',
        description: 'Điểm danh nhanh cho lớp học, dùng được khi không có mạng',
        theme_color: '#FDFBF4', background_color: '#FDFBF4', // cream = icon tile (tokens --bg is #F3F7F4 on screen)
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,mp3,ogg,webm,m4a,wav,wasm}'],
        globIgnores: ['ota/**'],
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/\/ota\//],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  define: { __APP_VERSION__: JSON.stringify(pkg.version), __BUILD__: JSON.stringify(build) },
  test: { include: ['src/**/*.test.{ts,tsx}'], environment: 'jsdom', globals: true, setupFiles: ['src/test/setup.ts'], css: false },
});
