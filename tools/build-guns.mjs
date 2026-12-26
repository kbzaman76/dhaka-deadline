/**
 * Raw CC0 Quaternius "Ultimate Gun Pack" FBX -> public/models/guns.glb (meshopt).
 *   node tools/build-guns.mjs "<folder with the FBX files>"
 * Each gun: parts picked and recoloured, extra parts added, metres, grip at the origin, barrel along -Z, face-weighted
 * normals, ray-traced ambient occlusion in COLOR_0, distance to the nearest worn edge in _EDGE, metal/rough/wear/kind in _MAT.
 * Nodes w1..w7 (full) and w1_lod..w7_lod. Anchors are stored as node extras.
 */
import fs from 'node:fs';
import path from 'node:path';
globalThis.self = globalThis; globalThis.window = globalThis;
globalThis.document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {} }) };
const THREE = await import('three');
const { FBXLoader } = await import('three/addons/loaders/FBXLoader.js');
import { bake, writeGlb, V, box, lathe, prism, tf } from './lib-mesh.mjs';

const DIR = process.argv[2];
if (!DIR) throw new Error('usage: node tools/build-guns.mjs <gun pack folder>');
console.warn = () => {};

// name: [hex, metal, rough, wear, kind]   kind 0 metal, 1 wood, 2 polymer / paint, 3 glass
const M = {
  blued: ['#23272e', 0.62, 0.36, 0.85, 0],
  park: ['#34383d', 0.5, 0.5, 0.8, 0],
  steel: ['#4c5157', 0.7, 0.38, 0.6, 0],
  bright: ['#8d9298', 0.8, 0.28, 0.4, 0],
  dark: ['#17191c', 0.4, 0.5, 0.75, 0],
  poly: ['#1f2124', 0.05, 0.62, 0.35, 2],
  polyLt: ['#3a3d41', 0.05, 0.6, 0.35, 2],
  walnut: ['#6e4a2e', 0.0, 0.42, 0.55, 1],
  walnutDk: ['#4d3220', 0.0, 0.45, 0.5, 1],
  laminate: ['#8a5a34', 0.0, 0.38, 0.6, 1],
  laminateDk: ['#6a4126', 0.0, 0.4, 0.55, 1],
  grips: ['#64422a', 0.0, 0.4, 0.6, 1],
  tan: ['#8c7f62', 0.08, 0.55, 0.7, 2],
  tanDk: ['#6e634c', 0.08, 0.58, 0.65, 2],
  olive: ['#525a3c', 0.1, 0.55, 0.8, 2],
  oliveDk: ['#3f4729', 0.1, 0.58, 0.75, 2],
  ochre: ['#a8833a', 0.1, 0.5, 0.7, 2],
  glass: ['#1c3a55', 0.9, 0.08, 0.0, 3],
  brass: ['#c1913f', 0.85, 0.3, 0.4, 0],
  copper: ['#a65c34', 0.8, 0.35, 0.3, 0],
};

const loader = new FBXLoader(), cache = new Map();
/** Triangle soup [{p:[V,V,V], m}] of one FBX, split into connected parts (same order every run). */
function parts(name) {
  if (cache.has(name)) return cache.get(name);
  const b = fs.readFileSync(path.join(DIR, name + '.fbx'));
  const g = loader.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '');
  g.updateMatrixWorld(true);
  const tris = [];
  g.traverse((o) => {
    if (!o.isMesh) return;
    const geo = o.geometry.clone().applyMatrix4(o.matrixWorld), p = geo.attributes.position, mats = [o.material].flat();
    for (const gr of geo.groups.length ? geo.groups : [{ start: 0, count: p.count, materialIndex: 0 }])
      for (let i = gr.start; i < gr.start + gr.count; i += 3) tris.push({ p: [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(p, i + k)), m: mats[gr.materialIndex].name });
  });
  const par = tris.map((_, i) => i), f = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; }, seen = new Map();
  tris.forEach((t, i) => t.p.forEach((v) => { const k = v.toArray().map((x) => x.toFixed(1)).join(); if (seen.has(k)) par[f(i)] = f(seen.get(k)); else seen.set(k, i); }));
  const out = new Map();
  tris.forEach((t, i) => { const r = f(i); if (!out.has(r)) out.set(r, []); out.get(r).push(t); });
  const list = [...out.values()];
  cache.set(name, list);
  return list;
}
/** Pick parts of a model and rename its materials. */
function use(name, map, { only, drop = [], fn } = {}) {
  const out = [];
  parts(name).forEach((c, i) => {
    if (only ? !only.includes(i) : drop.includes(i)) return;
    for (const t of c) {
      const m = (map[i] ?? map[t.m] ?? map['*']);
      if (!m || !M[m]) throw new Error(`${name} part ${i}: no material for ${t.m}`);
      out.push({ p: t.p.map((v) => (fn ? fn(v.clone(), i) : v.clone())), m });
    }
  });
  return out;
}
const move = (x, y, z = 0, sx = 1, sy = sx, sz = sy) => (v) => v.set(v.x * sx + x, v.y * sy + y, v.z * sz + z);
const rail = (x0, x1, y, w, m, step = 9, h = 5) => { const o = []; for (let x = x0; x < x1 - 4; x += step) o.push(...box(x, y, -w, x + 4.6, y + h, w, m, 0.8)); return o; };
const bullet = (x, y, z, r, len) => [...lathe([[0, r], [len * 0.72, r], [len * 0.76, r * 0.72]], [x, y, z], 6, 'brass'), ...lathe([[len * 0.76, r * 0.7], [len * 0.9, r * 0.5], [len, 0.01]], [x, y, z], 6, 'copper')];

const GUNS = {
  // ---------------------------------------------------------------- Doel 9: blued 1911-style, walnut grips
  1: () => ({
    tris: [
      ...use('Pistol_1', { DarkWood: 'grips', DarkMetal: 'park', Black: 'blued', Black2: 'dark', Metal: 'steel', 2: 'bright', 17: 'park', 18: 'steel' }),
      ...lathe([[146, 0.01], [146, 6.4], [153, 6.4], [153, 4.2], [149, 4.2], [149, 0.01]], [0, 58, 0], 12, 'bright'),
      ...box(74, 62, 8, 103, 68, 15.6, 'steel', 1), // ejection port
      ...box(-9.5, 74, -5, -7, 77.4, -2.4, 'bright', 0.3), ...box(-9.5, 74, 2.4, -7, 77.4, 5, 'bright', 0.3),
      ...lathe([[0, 4], [1.6, 4], [1.6, 0.01]], [0, 0, 0], 8, 'steel').map(tf((v) => v.set(4 + v.y, 28 + v.z, 15.6 + v.x))),
      ...lathe([[0, 4], [1.6, 4], [1.6, 0.01]], [0, 0, 0], 8, 'steel').map(tf((v) => v.set(-11 + v.y, -26 + v.z, 15.6 + v.x))),
    ],
    s: 0.00128, zs: 1, o: [-4, 3], muzzle: [153, 58, 0], fore: [14, -12, -9], eject: [88, 66, 14], sight: [-9, 77, 0],
  }),
  // ---------------------------------------------------------------- Bichhu: compact SMG, ochre furniture (scorpion)
  2: () => ({
    tris: [
      ...use('SubmachineGun_3', { DarkMetal: 'park', Metal: 'polyLt', Black: 'dark', Grey: 'dark', 5: 'ochre', 6: 'blued', 7: 'steel', 9: 'park', 10: 'steel', 11: 'dark', 17: 'ochre', 18: 'ochre', 19: 'ochre', 20: 'ochre', 21: 'ochre', 22: 'ochre', 23: 'ochre', 24: 'ochre', 4: 'blued', 8: 'steel' }, { fn: (v, i) => (i === 6 && v.y < 0 ? v.setY(v.y * 1.18) : v) }),
      ...rail(8, 156, 70, 7, 'blued', 10, 4.5),
      ...box(38, 49, 14, 76, 63, 17.2, 'steel', 1.2), // ejection port cover
      ...box(-184, 4, -9, -178, 60, 9, 'poly', 2),
      ...lathe([[212, 5.6], [214, 7.4], [232, 7.4], [234, 5.2], [230, 4], [230, 0.01]], [0, 47.5, 0], 10, 'blued'),
      ...box(84, 58, -24, 93, 65, -14, 'steel', 1.4), // charging handle
    ],
    s: 0.00152, zs: 1.02, o: [0, -9], muzzle: [234, 47.5, 0], fore: [151, 0, 0], eject: [57, 57, 18], sight: [-10, 80, 0],
  }),
  // ---------------------------------------------------------------- Gorjon 12: walnut pump gun with side shells
  3: () => ({
    tris: [
      ...use('Shotgun_3', { Wood: 'walnut', Metal: 'park', DarkWood: 'walnutDk', DarkMetal: 'blued', Black: 'dark', 1: 'blued', 4: 'park', 5: 'walnutDk', 6: 'blued', 7: 'park' }),
      ...[176, 188, 200, 212, 224, 236].flatMap((x) => box(x, -15.4, -12.8, x + 4, 11, 12.8, 'walnut', 1.4)),
      ...box(58, 4, 11.4, 106, 21, 13.4, 'steel', 1), // ejection port
      ...box(34, -2, -15.6, 116, 22, -12, 'dark', 1), // shell carrier
      ...[42, 56, 70, 84, 98].flatMap((x) => [...lathe([[-14, 5.6], [-10, 5.6]], [0, 0, 0], 8, 'brass'), ...lathe([[-10, 5.2], [16, 5.2], [16, 0.01]], [0, 0, 0], 8, 'copper')].map(tf((v) => v.set(x + 5 + v.y, 11 + v.x, -20 + v.z)))),
      ...lathe([[431, 7.6], [431, 5.6], [420, 5.4], [420, 0.01]], [0, 21, 0], 12, 'dark'),
    ],
    s: 0.00172, zs: 1.08, o: [6, 2], muzzle: [431, 21, 0], fore: [210, -2, 0], eject: [82, 13, 15], sight: [20, 38, 0],
  }),
  // ---------------------------------------------------------------- Bagh-47: the AK
  4: () => ({
    tris: [
      ...use('AssaultRifle_2', { Wood: 'laminate', DarkWood: 'laminateDk', Black: 'dark', DarkMetal: 'park', Metal: 'steel', 1: 'park', 2: 'blued', 4: 'blued', 5: 'blued', 8: 'park', 9: 'steel', 10: 'blued', 11: 'blued', 12: 'park', 13: 'blued' }),
      ...box(20, 62, 9, 74, 70, 11.6, 'bright', 1), // bolt carrier in the port
      ...box(58, 63, 10, 66, 69, 22, 'steel', 1.4), // charging handle
      ...box(-6, 46, 7.6, 70, 51, 10, 'steel', 0.8), ...box(-10, 43, 7.6, 2, 54, 10, 'steel', 1), // safety lever
      ...box(134, 80, -5, 156, 88, 5, 'park', 1.4), ...box(140, 87, -4, 146, 92, 4, 'dark', 0.8), // rear sight
      ...lathe([[382, 6], [384, 8.4], [404, 8.4], [408, 6.6], [402, 4.4], [402, 0.01]], [0, 58, 0], 10, 'park'), // brake
      ...lathe([[240, 2.4], [352, 2.4], [354, 3.2], [362, 3.2]], [0, 49.6, 0], 6, 'steel'), ...box(352, 46.6, -2.2, 360, 58, 2.2, 'park', 0.8), // cleaning rod
    ],
    s: 0.00158, zs: 1.22, o: [-3, 6], muzzle: [408, 58, 0], fore: [200, 49, 0], eject: [58, 66, 14], sight: [140, 92, 0],
  }),
  // ---------------------------------------------------------------- Chil DMR: tan semi-auto with scope
  5: () => ({
    tris: [
      ...use('AssaultRifle2_2', { Main: 'tan', MainDark: 'poly', MainLight: 'tanDk', DarkWood: 'poly', Metal: 'park', DarkMetal: 'dark', 0: 'poly', 1: 'blued', 4: 'steel', 34: 'poly', 35: 'blued' }, { drop: [5, 32], fn: (v, i) => (i === 0 && v.y < 10 ? v.set(v.x - (10 - v.y) * 0.06, 10 + (v.y - 10) * 0.8, v.z) : v) }),
      ...box(200, 45, -11, 262, 76, 11, 'tan', 4), ...rail(203, 262, 76, 8, 'dark'), // long handguard
      ...[210, 226, 242].flatMap((x) => box(x, 56, -11.8, x + 11, 64, 11.8, 'dark', 2)),
      ...lathe([[262, 6.6], [330, 6]], [0, 64.5, 0], 10, 'blued'),
      ...lathe([[326, 6], [392, 5.6], [393, 8.6], [401, 8.6], [401, 6.6], [405, 6.6], [405, 8.6], [413, 8.6], [413, 6.6], [417, 6.6], [417, 8.6], [429, 8.6], [431, 7], [428, 4], [428, 0.01]], [0, 64.5, 0], 10, 'blued'),
      ...use('Scope_2', { Black: 'dark', DarkMetal: 'park', Glass: 'glass' }, { fn: move(34, 84.5, 0, 0.92, 1.0, 1.0) }),
      ...box(-124, 78, -8, -58, 88, 8, 'tanDk', 3), // cheek riser
      ...box(48, 58, 10, 96, 69, 13, 'dark', 1.2),
      ...box(-8, 70, -14, 4, 76, 14, 'park', 1.4), // charging handle
    ],
    s: 0.0017, zs: 1.08, o: [-4, 4], muzzle: [431, 64.5, 0], fore: [176, 46, 0], eject: [74, 64, 15], sight: [-60, 104, 0],
  }),
  // ---------------------------------------------------------------- Shokun .50: chassis bolt gun, large scope, folded bipod
  6: () => {
    const leg = (i) => [2, 5].includes(i), fold = 1.22, c = Math.cos(fold), s = Math.sin(fold);
    return {
      tris: [
        ...use('SniperRifle_5', { LightMetal: 'olive', Metal: 'oliveDk', DarkMetal: 'park', Black: 'poly', Grey: 'steel', 2: 'park', 5: 'park', 10: 'park', 11: 'blued', 12: 'bright', 0: 'poly', 15: 'dark' }, {
          drop: [14], fn: (v, i) => {
            if (leg(i) || [3, 4, 6, 7].includes(i)) { const x = v.x - 164, y = v.y - 34; v.x = 164 + x * c - y * s; v.y = 34 + x * s * 0.4 + y * c - 2; v.z *= 0.72; }
            if (i === 11) { v.y = 55.5 + (v.y - 55.5) * 1.35; v.z *= 1.35; }
            return v;
          },
        }),
        ...use('Scope_3', { Black: 'dark', DarkMetal: 'park', Glass: 'glass' }, { fn: move(2, 62, 0, 1.22, 1.12, 1.12) }),
        ...lathe([[0, 6.4], [13, 6.4], [13, 0.01]], [0, 0, 0], 8, 'dark').map(tf((v) => v.set(4 + v.y, 88 + v.x, v.z))), // turrets
        ...lathe([[0, 6.4], [13, 6.4], [13, 0.01]], [0, 0, 0], 8, 'dark').map(tf((v) => v.set(4 + v.y, 82 + v.z, 5 + v.x))),
        ...prism([[-20, 26], [28, 29], [34, -26], [-10, -30]], 7.4, 'poly', 2), ...prism([[-13, -26], [37, -22], [38, -30], [-13, -35]], 9, 'dark', 1.4), // magazine
        ...rail(60, 168, 56, 6, 'dark', 11, 5),
        ...[52, 78, 104, 130].flatMap((x) => box(x, 34, -9.6, x + 15, 42, 9.6, 'dark', 2)),
        // big two-port muzzle brake
        ...box(396, 45, -12, 414, 66, 12, 'park', 3), ...box(412, 49, -8, 422, 62, 8, 'dark', 1), ...box(420, 44, -14, 434, 67, 14, 'park', 3), ...box(432, 49, -8, 440, 62, 8, 'dark', 1), ...box(438, 44, -14, 452, 67, 14, 'park', 3),
        ...lathe([[452, 6], [453, 6], [453, 4], [446, 4], [446, 0.01]], [0, 55.5, 0], 10, 'dark'),
        ...box(-196, 50, -8, -128, 62, 8, 'poly', 3), // cheek rest
        ...lathe([[0, 5], [6, 6.4], [12, 5], [13, 0.01]], [0, 0, 0], 8, 'poly').map(tf((v) => v.set(-56 + v.y, 44 + v.z, 27 + v.x))), // bolt knob
      ],
      s: 0.0019, zs: 1.1, o: [-93, 0], muzzle: [453, 55.5, 0], fore: [92, 27, 0], eject: [-10, 52, 13], sight: [-110, 85, 0],
    };
  },
  // ---------------------------------------------------------------- Toofan LMG: belt-fed, ammo box, shroud, bipod
  7: () => {
    const fold = 1.3, c = Math.cos(fold), s = Math.sin(fold), belt = [];
    const path = [[-14, -20], [-22, 4], [-25, 26], [-23, 46], [-16, 61], [-9, 66]];
    const at = (t) => { const k = t * (path.length - 1), i = Math.min(path.length - 2, Math.floor(k)), f = k - i; return [path[i][0] + (path[i + 1][0] - path[i][0]) * f, path[i][1] + (path[i + 1][1] - path[i][1]) * f]; };
    for (let i = 0; i < 9; i++) { const [z, y] = at(i / 8); belt.push(...bullet(78, y, z * 1, 4.6, 46)); }
    return {
      tris: [
        ...use('AssaultRifle_5', { Black: 'poly', DarkMetal: 'park', Metal: 'steel', 1: 'park', 3: 'poly', 8: 'park', 9: 'steel' }, { drop: [2, 4, 5, 6, 7, 10, 11, 12, 13], fn: (v, i) => (i === 0 ? v.set(v.x * 0.94, v.y - 1, v.z * 1.15) : v) }),
        ...prism([[-20, 60], [-14, 82], [60, 88], [142, 88], [150, 78], [150, 60]], 10.5, 'blued', 3), // feed cover
        ...box(30, 87, -7, 120, 91, 7, 'dark', 1.4), ...rail(34, 118, 90, 6, 'park', 10, 4),
        ...box(134, 38, -10, 186, 84, 10, 'park', 4), // barrel trunnion
        ...lathe([[184, 15], [312, 14], [316, 11], [316, 0.01]], [0, 62, 0], 10, 'park'), // shroud
        ...[196, 218, 240, 262, 284].flatMap((x) => [...box(x, 57, -15.4, x + 13, 67, 15.4, 'dark', 2), ...box(x, 72, -4, x + 13, 77.4, 4, 'dark', 1)]),
        ...lathe([[186, 5.4], [330, 5.4], [330, 0.01]], [0, 41, 0], 8, 'blued'), ...box(318, 36, -6, 336, 72, 6, 'park', 2), // gas tube + block
        ...lathe([[314, 8.4], [420, 7.4], [420, 9.6], [430, 9.6], [452, 12], [452, 9], [440, 6], [440, 0.01]], [0, 62, 0], 10, 'blued'), // heavy barrel, flash hider
        ...prism([[398, 68], [402, 92], [408, 92], [414, 68]], 3, 'park', 1), // front sight
        ...prism([[168, 82], [176, 82], [190, 108], [240, 108], [246, 114], [184, 114]], 3.4, 'park', 1.2), ...lathe([[188, 5.4], [246, 5.4], [247, 0.01]], [0, 112, 0], 8, 'poly'), // carry handle
        // ammo box
        ...box(52, -62, -26, 140, 28, 18, 'olive', 5), ...box(48, 20, -28, 144, 30, 20, 'oliveDk', 2.4), ...box(62, -48, -27.4, 130, 8, 19.4, 'oliveDk', 2), ...box(74, -36, -28.6, 118, -4, 20.6, 'olive', 2),
        ...box(136, -6, -6, 146, 22, 4, 'steel', 1.4), ...box(56, 26, -20, 132, 42, 9, 'park', 2),
        ...belt,
        ...box(66, 60, -24, 134, 68, -9, 'park', 2), // feed tray
        ...box(40, 62, 9, 110, 70, 12.4, 'dark', 1), ...box(96, 62, 11, 104, 69, 25, 'steel', 1.4),
        ...use('Bipod', { DarkMetal: 'park', Black: 'poly' }, { fn: (v, i) => { if (i === 0) return v.set(v.x + 322, v.y + 34, v.z); const y = v.y; v.set(322 + v.x * c - y * s, 32 + v.x * s + y * c, v.z * 0.62); return v; } }),
      ],
      s: 0.00172, zs: 1.1, o: [-4, 8], muzzle: [452, 62, 0], fore: [226, 40, 0], eject: [70, 66, 16], sight: [-4, 94, 0],
    };
  },
};

const nodes = [];
for (const id of Object.keys(GUNS)) {
  const g = GUNS[id](), [ox, oy] = g.o, conv = (v) => V(v.z * g.s * g.zs, (v.y - oy) * g.s, -(v.x - ox) * g.s);
  const tris = g.tris.map((t) => ({ p: t.p.map(conv), m: M[t.m] }));
  const extras = {};
  for (const k of ['muzzle', 'fore', 'eject', 'sight']) extras[k] = conv(V(...g[k])).toArray().map((x) => +x.toFixed(4));
  const full = bake(tris, { ao: 56, aoDist: 0.16, seed: +id }), lod = bake(tris, { ao: 24, aoDist: 0.16, seed: +id, simplify: 260 });
  const zs = tris.flatMap((t) => t.p.map((v) => v.z)), len = Math.max(...zs) - Math.min(...zs);
  console.log(`w${id}: ${full.tris} tris, lod ${lod.tris}, length ${len.toFixed(3)} m`, JSON.stringify(extras));
  nodes.push({ name: 'w' + id, mesh: full, extras }, { name: `w${id}_lod`, mesh: lod });
}
await writeGlb(nodes, 'public/models/guns.glb');
