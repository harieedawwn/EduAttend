// Prints the CHANGELOG.md section of a version (default: package.json version). Used by make-ota.mjs and release.yml.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function section(version, text = readFileSync('CHANGELOG.md', 'utf8')) {
  const lines = text.split('\n');
  const start = lines.findIndex((l) => new RegExp(`^##\\s+\\[?${version.replace(/\./g, '\\.')}\\]?(\\s|$)`).test(l));
  if (start < 0) return '';
  const end = lines.findIndex((l, i) => i > start && /^##\s/.test(l));
  return lines.slice(start + 1, end < 0 ? undefined : end).join('\n').trim();
}
export const bullets = (body) => body.split('\n').map((l) => l.replace(/^\s*[-*]\s+/, '').trim()).filter((l, i) => l && /^\s*[-*]\s/.test(body.split('\n')[i] ?? ''));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const version = process.argv[2] ?? JSON.parse(readFileSync('package.json', 'utf8')).version;
  process.stdout.write(section(version) || `Phiên bản ${version}`);
}
