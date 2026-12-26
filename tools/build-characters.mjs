/**
 * Bakes the 12 fighters of Deadline: Dhaka, their armour, life clock and the shared animation clips into public/models/char.glb.
 *   node tools/build-characters.mjs <assets dir with men/ and women/>
 *
 * Limbs, hands and feet come from the CC0 packs Quaternius "Ultimate Modular Men / Women"; heads, hair and all Bengali clothes are made in tools/char/:
 *   outfits.mjs (who wears what), garments.mjs (clothes), head.mjs (faces, hair, hats), gear.mjs (vests, helmet, clock), kit.mjs (meshes), shade.mjs (paint, file).
 * Everything sits on one clean 32-joint skeleton whose bind pose is a T-pose facing -Z with every joint axis aligned to the world, so a joint's skinning
 * matrix is simply T(position) R(rotation) T(-bind). Cloth below the hips hangs on extra bones that src/render/char/cloth.ts moves. Clips are resampled to
 * 30 Hz model-space rotations on that skeleton.
 *
 * Per outfit: one vertex buffer (32 bytes a vertex) and a set of index groups that the runtime joins as needed:
 *   body drape(on the chest, not under a vest) hair hairU(under a helmet) v1 v2 v3 helm pack clock props   and the same again with an f prefix for the far LOD.
 */
import fs from 'node:fs';
import path from 'node:path';
import { MeshoptEncoder } from 'meshoptimizer';
import { JOINTS, PARENT } from './char/skeleton.mjs';
import { BVH, clamp, creased, fresh, PALETTE, PAT, simplify, sloppy, Soup, sub, TAIL, V, weld } from './char/kit.mjs';
import { bakeClip, CLIPS, FPS, get, restOf, setAssets } from './char/source.mjs';
import { ARM_MAX, Fit, headFit, makeClock, makeHelmet, makeProps, makeVest } from './char/gear.mjs';
import { Glb, paint, textures } from './char/shade.mjs';

const ASSETS = process.argv[2];
if (!ASSETS) { console.error('usage: node tools/build-characters.mjs <assets dir>'); process.exit(1); }
const OUT = path.resolve('public/models'), TEX = path.resolve('public/tex');
fs.mkdirSync(OUT, { recursive: true }); fs.mkdirSync(TEX, { recursive: true });
setAssets(ASSETS);
const { people } = await import('./char/outfits.mjs');
const POS_SCALE = 2.048, only = process.argv[3]?.split(',');

/** Triangles: near and far. */
const LOD = { body: 3050, face: 760, hair: 760, hairU: 420, drape: 420, pack: 460 }, FAR = { body: 760, hair: 130, drape: 70, hairU: 90, v1: 90, v2: 110, v3: 170, helm: 80, pack: 70 };
/** Corners sharper than this stay hard. */
const CREASE = (pat) => (pat === PAT.face || pat === PAT.skin ? 80 : pat === PAT.hair ? 62 : pat === 0 || pat === PAT.leather ? 40 : 55);
const glb = new Glb(), report = [], total = { v: 0, near: 0, far: 0 };

for (const [ix, o] of people().entries()) {
  if (only && !only.includes(o.id)) continue;
  const { R, b, woman } = o.f, rest = R.rest, lo = (s, t) => (s.n && s.tri.length / 3 > t ? sub(s, simplify(s, t, rest, { flags: ['Prune'] }).idx) : s), groups = {};
  const slim = (s) => s.map((p) => { const x = -p.x; if (x < b.el + 0.012 || x > b.wr) return; const cy = b.armY, cz = b.armZ(x), dy = p.y - cy, dz = p.z - cz, l = Math.hypot(dy, dz), max = ARM_MAX * (1 - (0.16 * (x - b.el)) / (b.wr - b.el)); if (l > max && l < 0.075) { p.y = cy + (dy * max) / l; p.z = cz + (dz * max) / l; } }); // room for the clock
  const clothes = weld(fresh(...o.body)), skin = weld(o.h.mesh), sleeveEnd = b.el + 0.02;
  { const i = clothes.clone().keep((c, k) => clothes.m[k * 4 + 1] === PAT.skin || c.x < -sleeveEnd), j = clothes.clone().keep((c, k) => !(clothes.m[k * 4 + 1] === PAT.skin || c.x < -sleeveEnd)); clothes.p = []; Object.assign(clothes, fresh(slim(i), j)); }
  const fitBody = fresh(clothes, skin), F = new Fit(fitBody, rest), H = headFit(o.h.mesh, rest);
  groups.body = fresh(lo(clothes, LOD.body), lo(skin, LOD.face), ...(o.face ?? []).map((s) => lo(weld(s), 200)));
  const hairs = weld(fresh(...(o.hair ?? []))), hat = weld(fresh(...(o.hat ?? []))), under = weld(fresh(...(o.under ?? o.hair ?? [])));
  groups.hair = fresh(lo(hairs, LOD.hair), lo(hat, 360));
  // hair for wearing under a helmet: everything above the rim is pressed inside the shell
  groups.hairU = lo(under, LOD.hairU); groups.hairU.map((p) => { const az = Math.atan2(p.x - H.c.x, -(p.z - H.c.z)); if (p.y > H.rim(az) - 0.03) { const k = H.e(p) / 1.03; if (k > 1) p.sub(H.c).divideScalar(k).add(H.c); } });
  groups.drape = lo(weld(fresh(...(o.drape ?? []))), LOD.drape); groups.pack = lo(weld(fresh(...(o.pack ?? []))), LOD.pack);
  for (const l of [1, 2, 3]) groups['v' + l] = makeVest(F, l, { g: woman ? 'f' : 'm' });
  groups.helm = makeHelmet(H, o.f.woman ? 0.011 : 0); const clock = makeClock(F); groups.clock = clock; groups.props = makeProps();

  // normals, paint, pack into one vertex buffer
  const all = new Soup(), idx = {}, tris = {}, base = fresh(groups.body, groups.hair), worn = fresh(base, groups.drape, groups.pack), sky = new BVH(base); all.nr = [];
  for (const [name, g0] of Object.entries(groups)) {
    if (!g0.tri.length) continue;
    const g = creased(weld(g0), name === 'helm' ? 52 : /^v\d|clock|props/.test(name) ? 34 : CREASE);
    if (name !== 'props') paint(g, /^v\d|helm/.test(name) ? new BVH(fresh(base, g)) : name === 'drape' || name === 'pack' ? new BVH(worn) : sky, { dust: /body|v\d/.test(name) ? 1 : 0 });
    const at = all.n; all.add(g); idx[name] = g.tri.map((i) => i + at); tris[name] = g.tri.length / 3;
    if (name === 'clock') { idx.fclock = idx.clock; tris.fclock = tris.clock; }
    const target = FAR[name]; if (!target) continue; // props have no far version
    let r = g.tri.length / 3 <= target ? Uint32Array.from(g.tri) : simplify(g, target, rest, { err: 1, colorW: 0.25, uvW: 0.15, normals: g.nr.map((x) => x * 0.4), flags: ['Permissive', 'Prune'] }).idx;
    if (r.length / 3 > target * 1.35) r = sloppy(g, target);
    idx['f' + name] = Array.from(r, (i) => i + at); tris['f' + name] = r.length / 3;
  }
  if (all.n > 65535) throw new Error('too many vertices');
  // triangle order for the graphics card and the codec, vertices in order of first use
  const n = all.n, order = new Int32Array(n).fill(-1); let next = 0;
  for (const k of Object.keys(idx)) if (k !== 'fclock') { const used = [...new Set(idx[k])], small = new Map(used.map((v, i) => [v, i])), t = Uint32Array.from(idx[k], (v) => small.get(v)), [remap] = MeshoptEncoder.reorderMesh(t, true, true), back = []; used.forEach((v, i) => (back[remap[i]] = v)); idx[k] = Array.from(t, (i) => back[i]); for (const i of idx[k]) if (order[i] < 0) order[i] = next++; }
  if (idx.clock) idx.fclock = idx.clock;
  const p = new Int16Array(next * 4), nr = new Int8Array(next * 4), c = new Uint8Array(next * 4), m = new Uint8Array(next * 4), jn = new Uint8Array(next * 4), w = new Uint8Array(next * 4), q4 = (x, s) => Math.round(x / s) * s;
  for (let i = 0; i < n; i++) {
    const q = order[i]; if (q < 0) continue; const pat = all.m[i * 4 + 1], lit = pat === PAT.light || pat === PAT.screen, hand = all.j[i * 4] >= JOINTS.length && all.j[i * 4] < JOINTS.length + 3, fine = lit || hand || pat === PAT.face;
    for (let k = 0; k < 3; k++) { p[q * 4 + k] = clamp(q4((all.p[i * 3 + k] / POS_SCALE) * 32767, fine ? 1 : 4), -32767, 32767); nr[q * 4 + k] = clamp(q4(all.nr[i * 3 + k] * 127, 3), -126, 126); c[q * 4 + k] = lit ? Math.round(clamp(all.c[i * 3 + k]) * 255) : q4(Math.sqrt(clamp(all.c[i * 3 + k])) * 255, 3); }
    p[q * 4 + 3] = clamp(Math.round((all.x[i * 2] / POS_SCALE) * 32767), -32767, 32767); nr[q * 4 + 3] = all.x[i * 2 + 1]; c[q * 4 + 3] = 255;
    m[q * 4] = Math.round(all.m[i * 4] * 255); m[q * 4 + 1] = pat * 10; m[q * 4 + 2] = all.m[i * 4 + 2] * 8; m[q * 4 + 3] = Math.round(all.m[i * 4 + 3] * 255);
    let sum = 0; for (let k = 0; k < 4; k++) { jn[q * 4 + k] = all.j[i * 4 + k]; w[q * 4 + k] = q4(all.w[i * 4 + k] * 255, 5); sum += w[q * 4 + k]; } w[q * 4] += 255 - sum;
    for (let k = 0; k < 4; k++) if (!w[q * 4 + k]) jn[q * 4 + k] = 0;
  }
  const attributes = { _P: glb.attr(p, true), _N: glb.attr(nr, true), _C: glb.attr(c, true), _M: glb.attr(m, true), _J: glb.attr(jn, false), _W: glb.attr(w, true) };
  const prims = Object.entries(idx).filter(([k, v]) => v.length && k !== 'fclock').map(([k, v]) => ({ attributes, indices: glb.index(Uint16Array.from(v, (i) => order[i])), material: glb.mat(k) }));
  const behind = fresh(groups.body, groups.pack, groups.drape), back = [[1.30, 1.44], [1.10, 1.25]].map(([a, e]) => { let z = 0; const v = V(); for (let i = 0; i < behind.n; i++) { behind.at(i, v); if (Math.abs(v.x) < 0.1 && v.y > a && v.y < e) z = Math.max(z, v.z); } return +z.toFixed(4); });
  glb.mesh('s' + ix, prims, { id: o.id, rig: woman ? 1 : 0, clock: clock.anchor.toArray().map((x) => +x.toFixed(4)), back, tail: o.tail ?? null });
  const g = (f, ...l) => l.reduce((a, k) => a + (tris[f + k] ?? 0), 0), near = g('', 'body', 'hair', 'v2', 'pack', 'clock', 'props'), plain = g('', 'body', 'drape', 'hair', 'pack', 'clock', 'props'), far = g('f', 'body', 'hair', 'v2', 'pack', 'clock');
  total.v += next; total.near += near; total.far += far;
  report.push(`${String(ix).padStart(2)} ${o.id.padEnd(10)} verts ${String(next).padStart(5)}  near ${near} with vest 2, ${plain} without  (body ${tris.body} drape ${tris.drape ?? 0} hair ${tris.hair ?? 0} under ${tris.hairU ?? 0} v1 ${tris.v1} v2 ${tris.v2} v3 ${tris.v3} helm ${tris.helm} pack ${tris.pack ?? 0} clock ${tris.clock} props ${tris.props})  far ${far} (body ${tris.fbody})  back ${back}`);
}

// clips
{
  const src = get('men/Swat'), clips = CLIPS.map((n) => bakeClip(src, n)), data = [], meta = [];
  const NJ = JOINTS.length, step = (x) => Math.round((clamp(x, -1, 1) * 32767) / 4) * 4;
  for (const c of clips) {
    meta.push({ name: c.name, dur: +c.dur.toFixed(4), n: c.frames.length, loop: c.loop, at: data.length / 4 });
    for (let j = 0; j < NJ; j++) { let prev = null; for (const f of c.frames) { const q = f.rot[j]; if (prev && prev.dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w); prev = q; data.push(...q.toArray().map(step)); } }
    for (const g of [(f) => f.hip, (f) => f.ank[0], (f) => f.ank[1]]) for (const f of c.frames) data.push(...g(f).toArray().map((x) => Math.round(clamp(x / POS_SCALE, -1, 1) * 32767)), 0);
  }
  glb.mesh('anim', [{ attributes: { _Q: glb.attr(Int16Array.from(data), true) }, material: glb.mat('anim') }], { fps: FPS, clips: meta, joints: JOINTS, parent: PARENT, rest: [restOf(get('men/Swat')), restOf(get('women/Soldier'))].map((r) => r.rest.flatMap((v) => v.toArray().map((x) => +x.toFixed(4)))), scale: POS_SCALE, palette: PALETTE.map((c) => c.map((x) => +x.toFixed(4))) });
}
await textures(TEX);
const size = glb.save(path.join(OUT, 'char.glb')); void TAIL;
console.log(report.join('\n')); console.log(`vertices ${total.v}, near triangles ${total.near}, far ${total.far}, second colours ${PALETTE.length - 1}`); console.log('char.glb', size, 'bytes; textures', ['char-detail.webp', 'char-digits.webp'].map((f) => fs.statSync(path.join(TEX, f)).size + ' bytes').join(', '));
