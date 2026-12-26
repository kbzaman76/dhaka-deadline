// App icons: a life clock whose minute hand is a bullet. Run: node tools/build-icons.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
const P = (r, a) => [256 + r * Math.sin(a), 256 - r * Math.cos(a)].map((v) => v.toFixed(2)).join(' ');
const TAU = Math.PI * 2;
/** s: size of the mark, round: rounded tile (false for maskable and apple, which are cropped by the system) */
function svg(s, round) {
  const R = 168, gone = TAU * 0.17; // the slice of time already spent
  let ticks = '';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU, big = i % 3 === 0;
    ticks += `<path d="M${P(big ? 108 : 118, a)}L${P(134, a)}" stroke="${a < gone && i ? '#2a3b34' : '#dfeee6'}" stroke-width="${big ? 15 : 8}"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <radialGradient id="b" cx="50%" cy="42%" r="75%"><stop offset="0" stop-color="#1c2b27"/><stop offset="1" stop-color="#0a0f0e"/></radialGradient>
    <linearGradient id="m" x1="0" x2="1"><stop offset="0" stop-color="#8d5a22"/><stop offset=".35" stop-color="#ffd48a"/><stop offset=".6" stop-color="#d99a45"/><stop offset="1" stop-color="#7a4a1a"/></linearGradient>
    <linearGradient id="t" x1="0" x2="1"><stop offset="0" stop-color="#9c4a2a"/><stop offset=".35" stop-color="#ffb48a"/><stop offset="1" stop-color="#803a20"/></linearGradient>
    <filter id="g" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="13"/></filter>
  </defs>
  <rect width="512" height="512" rx="${round ? 112 : 0}" fill="url(#b)"/>
  <g transform="translate(256 256) scale(${s}) translate(-256 -256)" fill="none" stroke-linecap="butt">
    <circle cx="256" cy="256" r="${R}" stroke="#22332d" stroke-width="42"/>
    <path d="M${P(R, gone)}A${R} ${R} 0 1 1 ${P(R, 0)}" stroke="#39ff88" stroke-width="44" filter="url(#g)" opacity=".55"/>
    <path d="M${P(R, gone)}A${R} ${R} 0 1 1 ${P(R, 0)}" stroke="#39ff88" stroke-width="42"/>
    ${ticks}
    <path d="M256 256L${P(84, TAU * 0.69)}" stroke="#dfeee6" stroke-width="26" stroke-linecap="round"/>
    <g transform="rotate(${0.17 * 360} 256 256)">
      <path d="M232 268V166H280V268Z" fill="url(#m)"/><path d="M228 268H284V282H228Z" fill="#a66d2c"/>
      <path d="M232 166C232 118 246 86 256 74C266 86 280 118 280 166Z" fill="url(#t)"/><path d="M232 160H280V170H232Z" fill="#5e3a17"/>
    </g>
    <circle cx="256" cy="256" r="20" fill="#0a0f0e" stroke="#dfeee6" stroke-width="10"/>
  </g></svg>`;
}
mkdirSync('public/icons', { recursive: true });
const out = (s, r, n, px) => sharp(Buffer.from(svg(s, r)), { density: 144 }).resize(px, px).png({ compressionLevel: 9, palette: true, quality: 92 }).toFile(`public/icons/${n}`);
await Promise.all([out(1.08, true, 'icon-192.png', 192), out(1.08, true, 'icon-512.png', 512), out(0.86, false, 'maskable-512.png', 512), out(1, false, 'apple-touch-icon.png', 180)]);
writeFileSync('public/manifest.webmanifest', JSON.stringify({
  name: 'Dhaka Deadline', short_name: 'Dhaka Deadline', description: 'A 3D battle in the streets of Dhaka where time is life. Kill to take theirs.', start_url: '/?app', scope: '/', id: '/',
  display: 'fullscreen', display_override: ['fullscreen', 'standalone'], orientation: 'landscape', background_color: '#0a0f0e', theme_color: '#0a0f0e', categories: ['games'],
  icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
}, null, 1));
