// One command: npm run icons. Regenerates every icon from assets/icon/eduattend/foreground.svg (single path + radial gradient).
import { Resvg } from '@resvg/resvg-js';
import pngToIco from 'png-to-ico';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const SRC = readFileSync('assets/icon/eduattend/foreground.svg', 'utf8');
const D = SRC.match(/ d="([^"]+)"/)[1];
const G = SRC.match(/<radialGradient[^>]*cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/).slice(1).map(Number);
const STOPS = [...SRC.matchAll(/<stop offset="([\d.]+)" stop-color="(#[0-9A-Fa-f]{6})"/g)].map((m) => [Number(m[1]), m[2]]);
const CREAM = '#FDFBF4';
const pts = [...D.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
const BB = { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
const CX = (BB.x0 + BB.x1) / 2, CY = (BB.y0 + BB.y1) / 2;

const w = (f, data) => { mkdirSync(f.replace(/\/[^/]*$/, ''), { recursive: true }); writeFileSync(f, data); };
const f1 = (n) => (Math.round(n * 100) / 100).toString();
const gradSvg = `<radialGradient id="ink" gradientUnits="userSpaceOnUse" cx="${G[0]}" cy="${G[1]}" r="${G[2]}">${STOPS.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</radialGradient>`;

// mark placed in a 1024 canvas: scale s about bbox centre, then offset (dx,dy); bold = extra stroke in source units
function markSvg({ size, scale = 1, dx = 0, dy = 0, bg = null, bold = 0 }) {
  const t = `translate(${512 + dx} ${512 + dy}) scale(${scale}) translate(${-CX} ${-CY})`;
  const stroke = bold ? ` stroke="url(#ink)" stroke-width="${bold}" stroke-linejoin="round"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024"><defs>${gradSvg}</defs>${bg ? `<rect width="1024" height="1024" fill="${bg}"/>` : ''}<path transform="${t}" fill="url(#ink)"${stroke} d="${D}"/></svg>`;
}
const png = (svg, px) => Buffer.from(new Resvg(svg, { fitTo: { mode: 'width', value: px } }).render().asPng());

// ---- Android vector adaptive icon: viewport 108, mark ≤ 62 wide and inside the 66 dp safe circle
const R = Math.max(...pts.map(([x, y]) => Math.hypot(x - CX, y - CY)));
const S = Math.min(62 / (BB.x1 - BB.x0), 33 / R); // dp per source unit
const NX = -1, NY = 1; // optical nudge: drop side is heavier → left/down
const tx = (x) => f1((x - CX) * S + 54 + NX), ty = (y) => f1((y - CY) * S + 54 + NY);
const pathData = D.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${tx(+x)},${ty(+y)}`).replace(/\s+/g, ' ').replace(/ L/g, 'L').trim();
const res = 'android/app/src/main/res';
const aapt = `        <aapt:attr name="android:fillColor">
            <gradient android:type="radial" android:centerX="${tx(G[0])}" android:centerY="${ty(G[1])}" android:gradientRadius="${f1(G[2] * S)}">
${STOPS.map(([o, c]) => `                <item android:offset="${o}" android:color="${c}" />`).join('\n')}
            </gradient>
        </aapt:attr>`;
const vec = (fill) => `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:aapt="http://schemas.android.com/aapt"
    android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
    <path android:pathData="${pathData}"${fill ? ` android:fillColor="#000000" />` : `>\n${aapt}\n    </path>`}
</vector>
`;
w(`${res}/drawable/ic_launcher_foreground.xml`, vec(false));
w(`${res}/drawable/ic_launcher_monochrome.xml`, vec(true));
w(`${res}/drawable/ic_launcher_background.xml`, `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
    <path android:fillColor="@color/ic_launcher_background" android:pathData="M0,0h108v108h-108z" />
</vector>
`);
w(`${res}/values/ic_launcher_background.xml`, `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">${CREAM}</color>
</resources>
`);
const adaptive = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
    <monochrome android:drawable="@drawable/ic_launcher_monochrome" />
</adaptive-icon>
`;
w(`${res}/mipmap-anydpi-v26/ic_launcher.xml`, adaptive);
w(`${res}/mipmap-anydpi-v26/ic_launcher_round.xml`, adaptive);
// old drawable-v24 foreground (template) would shadow ours on API 24+
rmSync(`${res}/drawable-v24`, { recursive: true, force: true });

// legacy PNG mipmaps (API < 26), rendered at exact sizes; round = circle mask
const legacy = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
const legacySvg = (round) => markSvg({ size: 1024, scale: 0.78, dx: -8, dy: 8, bg: CREAM }).replace(round ? /^(<svg[^>]*>)(.*)(<\/svg>)$/s : /$^/, (m, a, b, c) => `${a}<clipPath id="r"><circle cx="512" cy="512" r="512"/></clipPath><g clip-path="url(#r)">${b}</g>${c}`);
for (const [d, px] of Object.entries(legacy)) {
  w(`${res}/mipmap-${d}/ic_launcher.png`, png(markSvg({ size: 1024, scale: 0.78, dx: -8, dy: 8, bg: CREAM }), px));
  w(`${res}/mipmap-${d}/ic_launcher_round.png`, png(legacySvg(true), px));
}
// PNG layers from the old pipeline are now unused (vector drawables are referenced directly)
for (const d of Object.keys(legacy)) for (const n of ['background', 'foreground', 'monochrome']) rmSync(`${res}/mipmap-${d}/ic_launcher_${n}.png`, { force: true });
rmSync(`${res}/mipmap-ldpi`, { recursive: true, force: true });

// ---- PWA / web
const full = markSvg({ size: 1024, scale: 1, bg: CREAM });
w('public/icons/icon-192.png', png(full, 192));
w('public/icons/icon-512.png', png(full, 512));
w('public/icons/maskable-512.png', png(markSvg({ size: 1024, scale: 0.7 * 1024 / (BB.x1 - BB.x0) * 0.92, bg: CREAM }), 512));
w('public/icons/apple-touch-icon.png', png(full, 180));
const fav = markSvg({ size: 1024 }).replace(/ width="1024" height="1024"/, '');
w('public/favicon.svg', fav);
w('public/favicon.ico', await pngToIco([16, 32, 48].map((s) => png(markSvg({ size: 1024, bold: 14, scale: 1.1 }), s))));

// ---- Windows: each size rendered separately; small ones from a bolder variant
const ICO = [16, 20, 24, 32, 40, 48, 64, 128, 256];
const icoPngs = ICO.map((s) => png(markSvg({ size: 1024, bg: CREAM, scale: 1, bold: s <= 48 ? 0.08 * 150 : 0 }), s));
w('build/icon.ico', await pngToIco(icoPngs));
w('build/icon.png', png(full, 512));

// ---- contact sheet (SVG → PNG): sizes at 1:1 and 4×, then the 108 dp icon under circle / squircle / rounded masks
const b64 = (b) => `data:image/png;base64,${b.toString('base64')}`;
const sizes = [16, 24, 32, 48, 64];
let x = 20, el = '';
for (const s of sizes) { el += `<image x="${x}" y="30" width="${s}" height="${s}" href="${b64(png(markSvg({ size: 1024, bg: CREAM, bold: s <= 48 ? 12 : 0 }), s))}"/><text x="${x}" y="24" font-size="11" font-family="sans-serif">${s}</text>`; x += s + 16; }
x = 20;
for (const s of sizes) { el += `<image x="${x}" y="120" width="${s * 4}" height="${s * 4}" href="${b64(png(markSvg({ size: 1024, bg: CREAM, bold: s <= 48 ? 12 : 0 }), s))}" image-rendering="pixelated"/>`; x += s * 4 + 12; }
const masks = [['circle', 54], ['squircle', 36], ['rounded', 20]];
masks.forEach(([n, r], i) => {
  const ox = 20 + i * 150;
  el += `<g transform="translate(${ox} 440) scale(1.2)"><clipPath id="m${i}"><rect width="108" height="108" rx="${r}"/></clipPath><g clip-path="url(#m${i})"><rect width="108" height="108" fill="${CREAM}"/><path d="${pathData}" fill="url(#ink)" transform=""/></g><circle cx="54" cy="54" r="33" fill="none" stroke="#e33" stroke-width=".5"/></g><text x="${ox}" y="430" font-size="11" font-family="sans-serif">${n}</text>`;
});
const sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="820" height="590" viewBox="0 0 820 590"><defs><radialGradient id="ink" gradientUnits="userSpaceOnUse" cx="${tx(G[0])}" cy="${ty(G[1])}" r="${f1(G[2] * S)}">${STOPS.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</radialGradient></defs><rect width="820" height="590" fill="#EFEAD9"/>${el}</svg>`;
w('docs/preview/icons.png', Buffer.from(new Resvg(sheet, { font: { loadSystemFonts: true } }).render().asPng()));
console.log('icons written; scale', S.toFixed(4), 'dp/unit');
