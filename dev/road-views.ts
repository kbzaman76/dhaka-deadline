/** Camera URLs that stand on a street and look along it: npx tsx dev/road-views.ts name:x,z[:height[:flip]] ... */
import { getPlan } from '../shared/map/dhaka/plan';
const roads = getPlan().roads.filter((r) => r.c <= 3);
console.log(process.argv.slice(2).map((a) => {
  const [n, p, h = '1.7', flip] = a.split(':'), [x, z] = p.split(',').map(Number); let b = { d: 1e9, x: 0, z: 0, dx: 1, dz: 0 };
  for (const r of roads) for (let i = 0; i < r.p.length - 1; i++) { const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], l = Math.hypot(bx - ax, bz - az); if (l < 6) continue; const u = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / (l * l))), px = ax + (bx - ax) * u, pz = az + (bz - az) * u, d = Math.hypot(px - x, pz - z); if (d < b.d) b = { d, x: px, z: pz, dx: (bx - ax) / l, dz: (bz - az) / l }; }
  const s = flip ? -1 : 1, y = 1.2 + +h; return `${n}=/dev/city.html?q=high&fov=62&cam=${b.x.toFixed(1)},${y},${b.z.toFixed(1)}&at=${(b.x + b.dx * 30 * s).toFixed(1)},${(y + (+h > 6 ? -3 : 2.2)).toFixed(1)},${(b.z + b.dz * 30 * s).toFixed(1)}`;
}).join('\n'));
