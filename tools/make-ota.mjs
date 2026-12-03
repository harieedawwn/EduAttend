// After `vite build`: dist/ota/bundle-<BUILD>.zip + dist/ota/manifest.json (platforms.md §2).
// BUILD = head commit time in minutes, same formula as vite.config.ts. nativeCode is read from src/platform/native-code.ts.
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { zipSync } from 'fflate';
import { bullets, section } from './changelog.mjs';

const dist = process.argv[2] ?? 'dist';
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const build = Math.floor(Number(execSync('git log -1 --format=%ct').toString().trim()) / 60);
const nativeCode = Number(/NATIVE_CODE\s*=\s*(\d+)/.exec(readFileSync('src/platform/native-code.ts', 'utf8'))?.[1]);
if (!Number.isInteger(nativeCode)) throw new Error('NATIVE_CODE not found in src/platform/native-code.ts');

const files = {};
(function walk(dir) {
  for (const n of readdirSync(dir)) {
    const f = path.join(dir, n);
    if (statSync(f).isDirectory()) { if (path.relative(dist, f) !== 'ota') walk(f); }
    else files[path.relative(dist, f).split(path.sep).join('/')] = readFileSync(f);
  }
})(dist);
if (!files['index.html']) throw new Error(`${dist}/index.html missing: run the build first`);

const zip = Buffer.from(zipSync(files, { level: 9 }));
const name = `bundle-${build}.zip`;
mkdirSync(path.join(dist, 'ota'), { recursive: true });
writeFileSync(path.join(dist, 'ota', name), zip);
const manifest = {
  version: pkg.version, build, url: name, sha256: createHash('sha256').update(zip).digest('hex'), nativeCode,
  notes: bullets(section(pkg.version)).slice(0, 8),
};
writeFileSync(path.join(dist, 'ota', 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`ota: ${name} (${(zip.length / 1024).toFixed(0)} KiB), build ${build}, nativeCode ${nativeCode}`);
