/** Roadside and open-country places between the named areas: something to walk to, a wall to hide behind, a little loot. */
import type { Terrain } from '../terrain';
import { hut } from './jele';
import { K, bulb, container, gable, pole, prop, sandbags, storey, wire, type Ctx, type Look } from './kit';

const pi = Math.PI;
/** Highest ground under a disc. */
function top(t: Terrain, x: number, z: number, r: number) { let m = t.height(x, z); for (let i = 0; i < 16; i++) for (const q of [0.5, 1]) m = Math.max(m, t.height(x + Math.cos((i * pi) / 8) * r * q, z + Math.sin((i * pi) / 8) * r * q)); return m; }
/** Frame standing on the highest ground of the site, so floors never sink into a slope. */
function site(c: Ctx, x: number, z: number, yaw: number, r: number) { return new K(c, 'wild', x, top(c.terrain, x, z, r) - 0.08, z, yaw); }
/** Frame that follows the ground exactly (loose props). */
function on(k: K, x: number, z: number, rot = 0) { const wx = k.wx(x, z), wz = k.wz(x, z); return new K(k.c, 'wild', wx, k.c.terrain.height(wx, wz), wz, k.rot + rot); }
const put = (k: K, n: string, x: number, z: number, rot = 0, s = 1) => prop(on(k, x, z, rot), n, 0, 0, 0, 0, s);
/** Steps from a floor at y down to the ground, starting at local (x,z) and going toward +Z. */
function steps(k: K, x: number, y: number, z: number, w: number) {
  let top0 = y;
  for (let i = 0; i < 6; i++) { const zc = z + 0.2 + i * 0.4, g = k.c.terrain.height(k.wx(x, zc), k.wz(x, zc)) - k.oy; if (top0 - g < 0.42) break; top0 -= 0.28; k.box(x, g - 0.3, zc, w, top0 - g + 0.3, 0.42, 'concrete'); }
}
const look: Look = { wall: 'brick', trim: 'plasterCream', wood: 'paintGreen', plain: true };

function teaStall(c: Ctx) {
  const k = site(c, 17.6, 52, -1.79, 3.6);
  k.box(0, -1.2, -0.2, 5.6, 1.35, 4.2, 'sandbag', { text: '#plain', tint: 0.8 }); steps(k, 0, 0.15, 1.9, 2.2);
  for (const [x, z, h] of [[-2.4, 1.5, 2.35], [2.4, 1.5, 2.35], [-2.4, -1.9, 2.75], [2.4, -1.9, 2.75]]) k.box(x, 0.15, z, 0.13, h, 0.13, 'bamboo', { text: '#grain' });
  k.box(0, 0.15, -1.95, 4.7, 2.5, 0.12, 'bamboo'); k.at(0, 2.42, -0.15).ramp(0, 0, 0, 5.6, 0.5, 4.6, 'tinRust', { rot: pi, text: '#sheet' });
  prop(k, 'counter', -0.9, 0.15, 0.5, 0, 0.95); prop(k, 'stove', 1.4, 0.15, 0.4); k.prop('pots', -0.9, 1.05, 0.5, 0, 1, { a: [1.2] }); prop(k, 'shelf', -0.9, 0.15, -1.6, 0, 0.9);
  k.deco(0, 2.5, 1.95, 3.4, 0.62, 0.08, 'signage', { text: 'মামার চায়ের দোকান' }); bulb(k, 0, 2.6, -0.4, 0.3, 1.2);
  put(k, 'bench', -1.4, 3.1, 0.05); put(k, 'bench', 1.6, 3.3, -0.1); put(k, 'rickshaw', 4.6, 1.6, 0.5); put(k, 'cart', -4.6, 0.8, 0.3);
  k.loot(0.9, 0.15, -0.9, 1); k.keep(0, 0.6, 5.4);
}
function busStop(c: Ctx) {
  const k = site(c, 58, 23, 2.14, 3);
  k.box(0, -1.2, 0, 6.2, 1.38, 2.8, 'concrete'); steps(k, 0, 0.18, 1.4, 5);
  k.box(0, 0.18, -1.2, 6, 2.5, 0.2, 'plasterBlue'); for (const s of [-1, 1]) k.box(s * 2.9, 0.18, -0.4, 0.2, 2.5, 1.5, 'plasterBlue'); k.box(0, 2.68, 0.1, 6.6, 0.18, 3, 'concrete');
  k.box(0, 0.18, -0.8, 4.8, 0.42, 0.45, 'concrete', { text: '#pavers' }); k.deco(0, 2.86, 1.45, 4.4, 0.72, 0.1, 'signage', { text: 'কালদ্বীপ যাত্রী ছাউনি' });
  k.loot(2.1, 0.18, 0.2, 1); put(k, 'barrel', 4, 0.6); put(k, 'rickshaw', -4.8, 0.6, 1.2); k.keep(0, 0, 4.6);
}
function brokenBus(c: Ctx) {
  const x = -101.6, z = 51.4, k = site(c, x, z, -0.64, 4.2).at(0, 0.1, 0);
  k.prop('bus', 0, 0, 0, 0, 1); const L = 8.6, w = 1.2, f = 0.62;
  k.hide(0, -0.6, 0, 2.3, f + 0.6, L - 0.1, 'metal'); k.hide(w - 0.04, f, 0, 0.12, 0.95, L, 'metal'); k.hide(-w + 0.04, f, -1.05, 0.12, 0.95, L - 2.1, 'metal'); k.hide(w - 0.04, f + 1.7, 0, 0.12, 0.65, L, 'metal'); k.hide(-w + 0.04, f + 1.7, -1.05, 0.12, 0.65, L - 2.1, 'metal'); k.hide(-w + 0.04, f + 2.08, 3.25, 0.12, 0.27, 2.1, 'metal');
  k.hide(0, f, -L / 2 + 0.06, 2.2, 1.1, 0.12, 'metal'); k.hide(0, f, L / 2 - 0.06, 2.2, 1, 0.12, 'metal'); k.hide(0, f + 1.72, L / 2 - 0.06, 2.2, 0.6, 0.12, 'metal'); k.hide(0, f + 1.72, -L / 2 + 0.06, 2.2, 0.6, 0.12, 'metal'); k.hide(0, f + 2.35, 0, 2.44, 0.1, L, 'metal');
  k.at(-w + 0.02, f, 3.25, -pi / 2).door(0, 0, 0, 1.6, 0.12); k.box(-w - 0.22, -1, 3.25, 0.34, 1.32, 1.5, 'concreteDark'); k.box(-w - 0.55, -1, 3.25, 0.34, 1, 1.5, 'concreteDark');
  for (const q of [-2.9, -1.5, -0.1]) prop(k, 'seat', 0.62, f, q, 0, 0.85); prop(k, 'seat', -0.72, f, -2.9, 0, 0.7);
  k.loot(-0.35, f, -0.6, 2); k.loot(-0.2, f, 2.4, 1); put(k, 'tyres', 3, 2.6); put(k, 'tyres', 3.2, -3, 1); put(k, 'crate', -2.8, -2.4, 0.3); k.keep(0, 0, 6);
}
function culvert(c: Ctx) {
  // two brick parapets where a drain passes under the bazar-shipyard road
  const x = 71.4, z = 29.4, yaw = 0.567, k = new K(c, 'wild', x, c.terrain.height(x, z), z, yaw);
  for (const s of [-1, 1]) { const g = k.at(s * 3.5, 0, 0, pi / 2); g.box(0, -2, 0, 6.4, 2.85, 0.42, 'brick'); g.deco(0, 0.85, 0, 6.6, 0.12, 0.56, 'plasterCream'); for (const q of [-1, 1]) { g.box(q * 3.2, -2, 0, 0.6, 3.1, 0.6, 'brick'); g.deco(q * 3.2, 1.1, 0, 0.74, 0.14, 0.74, 'plasterCream'); } }
  k.deco(3.74, 0.18, 0, 0.42, 0.42, 1.2, 'signage', { text: '~১৯৬১', rot: pi / 2, solid: false }); put(k, 'pipes', 6.2, -1.2, 0.2); put(k, 'pipes', -6.4, 1.6, 0.1, 0.9); on(k, 5.2, 2.6).loot(0, 0, 0, 1); k.keep(0, 0, 6.6);
}
function ruins(c: Ctx) {
  // roofless zamindar house: broken colonnade, stair to a surviving terrace, vines
  const k = site(c, 110, -5, 0.35, 8), R: Look = { wall: 'brick', trim: 'plasterCream', wood: 'woodDark', plain: true };
  k.box(0, -1.6, 0, 16.4, 1.95, 11.6, 'brick'); k.deco(0, 0.35, 0, 16.2, 0.03, 11.4, 'concrete', { text: '#pavers' }); steps(k, 0, 0.35, 5.8, 4); steps(k.at(0, 0, 0, pi), 4, 0.35, 5.8, 3); steps(k.at(0, 0, 0, pi / 2), 0, 0.35, 8.2, 3); steps(k.at(0, 0, 0, -pi / 2), 0, 0.35, 8.2, 3);
  const b = k.at(0, 0.35, 0);
  const seg = (x: number, z: number, l: number, h: number, r: number, m: 'brick' | 'plasterCream' = 'brick') => b.box(x, 0, z, l, h, 0.4, m, { rot: r, text: m === 'plasterCream' ? '#worn' : undefined });
  seg(-6.6, -5, 3, 4.2, 0); seg(-3.8, -5, 1.2, 2.6, 0); seg(-0.6, -5, 2.2, 3.4, 0, 'plasterCream'); seg(6.4, -5, 3.2, 3.6, 0); seg(-7.9, -2.4, 4.8, 3.4, pi / 2, 'plasterCream'); seg(-7.9, 3, 2.4, 1.3, pi / 2); seg(7.9, -3, 3.6, 3, pi / 2); seg(7.9, 3.6, 2.6, 1.1, pi / 2);
  seg(-3.2, -2.6, 4.4, 3, pi / 2, 'plasterCream'); seg(3.2, -3.4, 2.8, 2.2, pi / 2); seg(3.2, 0.4, 1.6, 1.0, pi / 2); seg(-5.4, 0.8, 2.4, 1.2, 0);
  for (let i = 0; i < 6; i++) { const x = -6 + i * 2.4, brk = [0, 1, 0, 0, 1, 1][i], h = brk ? [0, 1.5, 0, 0, 2.4, 0.9][i] : 3.8; b.prop('column', x, 0, 4.8, 0, 1, { a: [h, 0.3, brk] }); b.cyl(x, 0, 4.8, 0.34, h, 'concrete', { tint: -1 }); }
  b.box(0, 4.15, 4.8, 3.4, 0.5, 0.7, 'plasterCream', { text: '#worn' });
  // terrace and stair
  b.box(5.7, 2.45, -3.2, 4.1, 0.22, 3.4, 'concreteDark'); b.box(4, 0, -1.8, 0.3, 2.45, 0.3, 'brick'); b.box(7.4, 0, -1.8, 0.3, 2.45, 0.3, 'brick'); b.ramp(5.4, 0, 0.35, 1.4, 2.67, 3.7, 'concrete', { rot: pi, text: '#steps' });
  b.loot(6.4, 2.67, -3.6, 3); b.loot(-5.6, 0, -3.6, 2); b.loot(0.4, 0, -3, 2);
  b.prop('vines', -6.6, 0, -4.8, 0, 1, { a: [2.6, 3.9] }); b.prop('vines', -7.7, 0, -2, pi / 2, 1, { a: [3, 3.2] }); b.prop('vines', 7.7, 0, -3, -pi / 2, 1, { a: [2.4, 2.8] }); b.prop('vines', 0, 0.4, 5.16, 0, 1, { a: [3, 4.2] });
  for (const [x, z, r] of [[1.6, 2.6, 1.5], [-5.6, 3, 1.2], [6.2, 2.6, 1]]) { b.prop('rubble', x, 0, z, x, 1, { a: [r] }); b.hide(x, 0, z, r * 1.1, 0.34, r * 1.1, 'brick'); }
  k.keepRect(0, 0, 17, 12, 1.5);
}
function shrine(c: Ctx) {
  // abandoned outhouse of a farm, burnt out
  const k = site(c, -40, 90, 0.6, 4.6); k.box(0, -1.6, 0, 8, 1.8, 6, 'brick', { text: '#worn' }); steps(k, 0.2, 0.2, 3, 2.4); steps(k.at(0, 0, 0, pi), 0, 0.2, 3, 2.4);
  const seg = (x: number, z: number, l: number, h: number, r: number) => k.box(x, 0.2, z, l, h, 0.32, 'plasterPink', { rot: r, text: '#worn' });
  seg(-2.6, 2.7, 2.4, 2.8, 0); seg(2.7, 2.7, 2, 1.2, 0); seg(-2.6, -2.7, 2.4, 1.6, 0); seg(2.7, -2.7, 2, 3.1, 0); seg(-3.7, 0, 5.1, 2.4, pi / 2); seg(3.7, -1.4, 2.4, 2.8, pi / 2); seg(3.7, 1.7, 1.6, 1.1, pi / 2); k.prop('vines', -3.5, 0.2, 0, pi / 2, 1, { a: [3, 2.4] }); k.prop('rubble', 2.2, 0.2, 0.8, 0, 1, { a: [0.9] });
  prop(k, 'crate', -2.8, 0.2, -1.6, 0.3); k.loot(-1.4, 0.2, 0.2, 2); put(k, 'cinder', 5.6, 1, 0.4); k.keep(0, 0, 6.4);
}
function machan(c: Ctx, x: number, z: number, yaw: number) {
  // farmer's raised lookout over the fields
  const k = site(c, x, z, yaw, 2.4), H = 2.7; for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(sx * 1.25, -1.4, sz * 1.25, 0.16, H + 3.6, 0.16, 'bamboo', { text: '#grain' });
  k.box(0, H - 0.12, 0, 2.9, 0.12, 2.9, 'bamboo'); for (const [a, b, r] of [[0, -1.36, 0], [1.36, 0, pi / 2], [-1.36, 0, pi / 2]]) k.box(a, H, b, 2.7, 0.8, 0.18, 'bamboo', { rot: r }); gable(k, 0, H + 2.15, 0, 2.7, 2.7, 1.1, 'thatch', { over: 0.45, end: 'bamboo' });
  const g = c.terrain.height(k.wx(0, 5.2), k.wz(0, 5.2)) - k.oy, rise = H - Math.min(g, 0), run = rise / Math.tan(0.62); k.ramp(0, H - rise, 1.45 + run / 2, 1.25, rise, run, 'bamboo', { rot: pi, text: '#steps' }); for (const s of [-1, 1]) k.prop('railslope', s * 0.62, H - rise, 1.45 + run, pi, 1, { a: [run, rise], m: 'bamboo' });
  k.loot(0, H, -0.3, 2); put(k, 'sacks', -2.8, 0.4, 0.4); put(k, 'crate', 2.8, -0.6, 0.2); k.keep(0, 0, 3.4); k.keep(0, 4, 2.6);
}
function farm(c: Ctx, x: number, z: number, yaw: number, v: number) {
  // two huts around a beaten yard, straw stack, tubewell
  const a = site(c, x, z, yaw, 4.4); hut(a, { w: 6.2, d: 4.4, wall: (['bamboo', 'tinRust', 'tinBlue', 'bamboo'] as const)[v % 4], roof: v % 2 ? 'tinRust' : 'thatch', bays: ['WD.', '.X.', 'W.', 'X'], ver: true, tier: 2, deep: 1.6 }); steps(a, 0, 0.3, 4.25, 3);
  const b = site(c, a.wx(-7.6, 3.4), a.wz(-7.6, 3.4), yaw + 1.35, 3.4); hut(b, { w: 4.6, d: 3.6, wall: v % 2 ? 'bamboo' : 'tinRust', roof: v % 3 ? 'thatch' : 'tinRust', bays: ['.D', 'W.', '.', '.'], fit: 1, deep: 1.6 }); steps(b, 1.1, 0.3, 2.15, 1.8);
  const h = on(a, 6.6, 1.6); h.prop('hay', 0, 0, 0, 0, 0.8, { a: [1] }); h.cyl(0, 0, 0, 1.15, 1.4, 'thatch', { tint: -1 }); put(a, 'tubewell', 4.2, 5.6, 0.3); put(a, v % 2 ? 'cart' : 'rickshaw', -2.2, 7.4, 1.3); put(a, 'cinder', 1.8, 8.4, 0.2); on(a, 5.4, -3.2, 1.3).prop('laundry', 0, 0, 0, 0, 1, { a: [4.2, v] });
  a.keep(0, 1, 5.4); a.keep(-7.6, 3.4, 4.2); a.keep(0, 6.5, 4.4); h.keep(0, 0, 2.2);
}
function checkpost(c: Ctx) {
  // road block on the radar road
  const k = site(c, -40, -15, 2.25, 3); k.box(0, -1.2, 0, 3.6, 1.38, 3.4, 'concreteDark'); storey(k, 3.4, 3.2, 0.18, 2.5, ['VD', 'V', 'V', 'V'], { ...look, wall: 'plasterGreen' }); k.box(0, 2.68, 0, 4.2, 0.18, 4, 'concrete'); steps(k, 0.85, 0.18, 1.7, 1.6);
  k.deco(-0.85, 2.15, 1.66, 1.5, 0.46, 0.08, 'signage', { text: '!থামুন' }); prop(k, 'desk', -0.85, 0.18, -0.9, pi, 0.8); bulb(k, 0, 2.68, 0, 0.25); k.loot(0.8, 0.18, -0.3, 2);
  const s = on(k, 3.4, 3.2, 0.3); sandbags(s, 0, 0, 3, 0); const q = on(k, -3.6, 2.8, -0.4); sandbags(q, 0, 0, 3, 0); put(k, 'jersey', 0.4, 5.2, 0.2); put(k, 'jersey', 2.6, 10.6, -0.3); put(k, 'drums', -4.4, -0.8, 0.3); k.keep(0, 1, 6);
}
function outpost(c: Ctx, x: number, z: number, yaw: number, crate: number) {
  const k = new K(c, 'wild', x, c.terrain.height(x, z), z, yaw);
  for (const [a, b, r, l] of [[0, 2.6, 0, 3.6], [-2.7, 0.6, pi / 2, 2.8], [2.7, 0.2, pi / 2, 2.8]]) { const s = on(k, a, b, r); s.prop('bags', 0, -0.15, 0, 0, 1, { a: [l, 1.2] }); s.hide(0, -0.6, 0, l, 1.65, 0.62, 'sandbag'); }
  const n = on(k, 0, -0.4); n.prop('camoNet', 0, 0, 0, 0, 1, { a: [5.6, 4.6, 2.7] });
  put(k, 'crate', -1.4, -1.8, 0.2); if (crate) put(k, 'crate', -0.2, -2, 0.05, 0.85); put(k, 'drums', 1.9, -2.2, 0.4); on(k, 0.3, 0.5).loot(0, 0, 0, 2); k.keep(0, 0, 4.6);
}
function pumpHouse(c: Ctx, x: number, z: number, yaw: number) {
  const k = site(c, x, z, yaw, 3.2); k.box(0, -1.4, 0, 5, 1.6, 4.2, 'concreteDark'); storey(k, 4.6, 3.8, 0.2, 2.7, ['VD', '.V', 'w', 'V'], look); k.box(0, 2.9, 0, 5.2, 0.18, 4.4, 'concrete'); steps(k, 1.15, 0.2, 2.1, 1.7);
  prop(k, 'machine', -1.2, 0.2, -0.6, 0.3, 0.9); bulb(k, 0.6, 2.9, 0, 0.3); k.loot(1.2, 0.2, -0.8, 1); k.deco(-1.15, 2.42, 1.95, 1.9, 0.42, 0.08, 'signage', { text: 'সেচ পাম্প' }); put(k, 'pipes', 3.9, 0, 0.1, 0.9); put(k, 'barrel', -3.4, 1.4); k.keep(0, 0, 4.6);
}
function salvage(c: Ctx) {
  // two stranded containers and a wreck on the east bluff
  const k = site(c, 134, 9, 0.8, 3.2), b = on(k, 0, 0); container(b, 0, -0.1, 0, 0, 6, 'paintBlue', true); b.at(0, 0, 0).loot(0, 0.1, -1.2, 2); const e = on(k, 4.6, -3.4, 0.5); e.hide(0, -0.8, 0, 2.4, 0.9, 6, 'metal'); container(e, 0, -0.1, 0, 0, 6, 'metalRust'); put(k, 'wreck', -4.6, 2.4, 0.7); put(k, 'crate', 2.6, 4.2, 0.2); put(k, 'barrel', -2.4, -3.6); k.keep(0, 0, 5); k.keep(4.6, -3.4, 4.2); k.keep(-4.6, 2.4, 3);
}
function ghat(c: Ctx) {
  // stepped landing on the lake road
  const k = site(c, 45, -65, 2.5, 3.4); k.box(0, -1.6, 0, 6.4, 1.75, 4.6, 'concrete', { text: '#pavers' }); steps(k, 0, 0.15, 2.3, 4); for (const s of [-1, 1]) for (const z of [-1.9, 1.9]) k.box(s * 2.8, 0.15, z, 0.28, 2.6, 0.28, 'plasterCream');
  k.box(0, 0.15, -2.1, 5.2, 0.9, 0.3, 'plasterCream', { text: '#worn' }); gable(k, 0, 2.75, 0, 6, 4.2, 1.5, 'tile', { over: 0.5, end: 'plasterCream' }); for (const s of [-1, 1]) k.box(s * 2.55, 0.15, 0, 0.45, 0.45, 2.8, 'concrete'); bulb(k, 0, 2.8, 0, 0.3); k.loot(0, 0.15, -1, 1); put(k, 'crate', 4.2, 0.6, 0.3); k.keep(0, 0, 5);
}
function roadside(c: Ctx) {
  const T = c.terrain, at = (x: number, z: number, r = 0) => new K(c, 'wild', x, T.height(x, z), z, r);
  for (const [x, z, r, t] of [[-55.4, 13.4, 1.9, 'বাজার ১'], [82, 41.4, -1, 'ঘাট ১'], [56.6, -51.6, 0.5, 'বাগান ২'], [-52.6, -44.4, 1.9, 'পাহাড় ২'], [3.2, 66.4, 1.2, 'ভাটা ১'], [-111.6, 63.6, 1.2, 'পাড়া ১'], [70.6, 109, 2.6, 'ভাটা ২']] as const) { const m = at(x, z, r); m.prop('milestone', 0, 0, 0, 0, 1, { t }); m.hide(0, 0, 0, 0.46, 0.85, 0.24, 'concrete'); }
  // utility line following the bazar-station and bazar-bhata roads
  for (const pts of [[[-37, 6.6], [-47.6, 9], [-58.4, 15], [-69, 13.4]], [[4.4, 50], [1.6, 62], [9.4, 76], [11.4, 90]], [[54, 14.8], [66.6, 30], [74, 43], [84, 58.6]]] as [number, number][][]) { let last: [number, number, number] | null = null; pts.forEach(([x, z], i) => { const n = pts[Math.min(i + 1, pts.length - 1)], p = pts[Math.max(i - 1, 0)], r = -Math.atan2(n[1] - p[1], n[0] - p[0]), g = at(x, z, r + pi / 2), h = pole(g, 0, 0, 7.6, i % 2, 0); if (last) wire(c, last, h, 1, 3); last = h; }); }
  // low cover on long bare road stretches
  for (const [x, z, r, n] of [[-66.6, 3.2, 0.3, 'jersey'], [74.6, 47.4, 0.9, 'wreck'], [67, -57, 0.4, 'cart'], [-62.6, -76, 0.7, 'wreck'], [-20.6, 131, 1.7, 'pipes'], [-122.6, 55, 0.2, 'sleepers'], [52.6, 117.6, 1.9, 'truck'], [-14.6, -56.6, 0.9, 'cart'], [-38.6, -84, 0.3, 'crate'], [-10, -132.6, 1.5, 'cart'], [26, -138, 1.6, 'sacks'], [54.4, -122, 1, 'crate']] as const) { const m = at(x, z, r); prop(m, n, 0, 0, 0); m.keep(0, 0, 3); }
}

export function wild(c: Ctx) {
  teaStall(c); busStop(c); brokenBus(c); culvert(c); ruins(c); shrine(c); checkpost(c); salvage(c); ghat(c);
  machan(c, -45, 50, 2.4); machan(c, 80, -30, 0.6); machan(c, -128, -52, 1.2);
  farm(c, 42, 66, 2.6, 0); farm(c, -17, 72, 0.4, 1); farm(c, 74, 132, 2.9, 3); farm(c, -138, 64, 1.9, 1);
  pumpHouse(c, 130, -40, -2.2); pumpHouse(c, -75, 56, -2.4); pumpHouse(c, -30, -135, 0.5);
  outpost(c, -63, -41, 2.6, 1); outpost(c, 52, -104, -0.9, 0); outpost(c, -47, -108, 1.4, 1);
  roadside(c);
}
