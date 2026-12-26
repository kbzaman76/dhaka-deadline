/** What stands on the road around a spot, in road coordinates: DEADLINE_MAP=city npx tsx dev/street-look.ts x,z [x,z ...] */
import { getCity } from '../shared/map/dhaka/city';
import { Lanes } from '../shared/map/dhaka/street-lanes';
const C = getCity(), L = new Lanes(C.plan, C.ground, () => true), o = { x: 0, z: 0, dx: 0, dz: 1 };
for (const a of process.argv.slice(2).filter((v) => v.includes(","))) {
  const [x, z] = a.split(',').map(Number); let b = L.lines[0], bs = 0, bd = 1e9; for (const l of L.lines) for (let s = 0; s <= l.len; s += 0.5) { L.at(l, s, o); const d = Math.hypot(o.x - x, o.z - z); if (d < bd) { bd = d; b = l; bs = s; } }
  L.at(b, bs, o); console.log(`--- ${a}: class ${b.c} width ${b.w} ${b.one ? 'one way' : 'two ways'} s ${bs.toFixed(1)} of ${b.len.toFixed(1)} ends ${b.za.toFixed(1)} ${b.zb.toFixed(1)}`);
  const seen = new Set<string>(); for (const c of C.col.list) { const ex = c.x - o.x, ez = c.z - o.z; if (Math.hypot(ex, ez) > 13 || c.y + c.hy < 1.5 || c.y - c.hy > 2.9) continue; const u = ex * o.dz - ez * o.dx, s = ex * o.dx + ez * o.dz; if (Math.abs(u) > b.w / 2 + 2) continue; const k = u.toFixed(1) + s.toFixed(1); if (seen.has(k)) continue; seen.add(k); console.log(`  s ${s.toFixed(1)} u ${u.toFixed(1)} half ${c.hx.toFixed(2)} x ${c.hz.toFixed(2)} high ${(c.hy * 2).toFixed(1)} turned ${(((c.rot - Math.atan2(o.dx, o.dz)) * 180) / Math.PI).toFixed(0)}`); }
}
if (process.env.ROWS) for (const a of process.argv.slice(2).filter((v) => v.includes(","))) { // which places across the road a disc of 3 m may take
  const [x, z] = a.split(',').map(Number); let b = L.lines[0], bs = 0, bd = 1e9; for (const l of L.lines) for (let s = 0; s <= l.len; s += 0.5) { L.at(l, s, o); const d = Math.hypot(o.x - x, o.z - z); if (d < bd) { bd = d; b = l; bs = s; } }
  console.log('--- ' + a); for (let s = bs - 6; s < bs + 6; s += 0.5) { L.at(b, s, o); let t = ''; for (let u = -b.w / 2 + 1.5; u <= b.w / 2 - 1.49; u += 0.1) { const q = { x: o.x + o.dz * u, z: o.z - o.dx * u }; t += C.col.resolve(q, 1.2, 1.7, 1.5, 0.2) ? '#' : '.'; } console.log(s.toFixed(1).padStart(6), t); }
}
if (process.argv[2] === 'cams') { // cameras at eye height along streets near the landing places
  const { CITY_AREAS } = await import('../shared/map/dhaka/areas'); const want = process.argv.slice(3);
  for (const A of CITY_AREAS) { if (want.length && !want.includes(A.id)) continue; const best = new Map<number, [number, string]>(); for (const l of L.lines) for (const back of [false, true]) { if (l.one && back) { /* against the traffic: faces of the vehicles */ } if (l.len < 34) continue; for (let s = 6; s < l.len - 28; s += 5) { const a = L.at(l, back ? l.len - s : s, { x: 0, z: 0, dx: 0, dz: 1 }), b = L.at(l, back ? l.len - s - 24 : s + 24, { x: 0, z: 0, dx: 0, dz: 1 }), d = Math.hypot(a.x - A.x, a.z - A.z), k = Math.min(l.c, 2) * 2 + (back ? 1 : 0), e = best.get(k); if (!e || d < e[0]) best.set(k, [d, `${A.id}${l.c}${back ? 'b' : 'a'}=/dev/city.html?q=mid&fov=62&cam=${a.x.toFixed(1)},2.9,${a.z.toFixed(1)}&at=${b.x.toFixed(1)},2.9,${b.z.toFixed(1)}`]); } } for (const [, v] of best) console.log(v[1]); }
}
if (process.env.ALL) { // every solid within 5 m, low ones too, mine and other people's
  const { OWN } = await import('../shared/map/dhaka/street'); const own = new Set(C.parts.slice(OWN.from, OWN.to).map((p) => p.x.toFixed(3) + p.z.toFixed(3)));
  for (const a of process.argv.slice(2).filter((v) => v.includes(','))) {
    const [x, z] = a.split(',').map(Number); let b = L.lines[0], bs = 0, bd = 1e9; for (const l of L.lines) for (let s = 0; s < l.len; s += 0.5) { L.at(l, s, o); const d = Math.hypot(o.x - x, o.z - z); if (d < bd) { bd = d; b = l; bs = s; } } L.at(b, bs, o); console.log('--- all at ' + a);
    for (const c of C.col.list) { const ex = c.x - o.x, ez = c.z - o.z; if (Math.hypot(ex, ez) > 3.5 + Math.hypot(c.hx, c.hz) || c.y + c.hy < 1.35 || c.y - c.hy > 2.9) continue; console.log(own.has(c.x.toFixed(3) + c.z.toFixed(3)) ? 'mine ' : 'other', c.t, 's', (ex * o.dx + ez * o.dz).toFixed(2), 'u', (ex * o.dz - ez * o.dx).toFixed(2), 'half', c.hx.toFixed(2), c.hz.toFixed(2), 'top', (c.y + c.hy - 1.2).toFixed(2)); }
  }
}
