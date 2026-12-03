// build/icon.ico from assets/icon/eduattend/icon.svg (256, 128, 64, 48, 32, 16). Run: node tools/make-ico.mjs
import { Resvg } from '@resvg/resvg-js';
import pngToIco from 'png-to-ico';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const svg = readFileSync('assets/icon/eduattend/icon.svg', 'utf8');
const pngs = [256, 128, 64, 48, 32, 16].map((w) => Buffer.from(new Resvg(svg, { fitTo: { mode: 'width', value: w } }).render().asPng()));
mkdirSync('build', { recursive: true });
writeFileSync('build/icon.ico', await pngToIco(pngs));
console.log('build/icon.ico written');
