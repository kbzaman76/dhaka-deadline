/** The twelve people of the game, dressed from head to foot. Index = the skin number saved by players; names are in shared/skins.ts. */
import { J } from './skeleton.mjs';
import { brick, clamp, CLOTH, dye, fresh, lathe, lerp, mat, rad, smooth, Soup, steps, TAIL, UV, V } from './kit.mjs';
import { build, get, restOf, skinDye, take } from './source.mjs';
import * as H from './head.mjs';
import * as G from './garments.mjs';

const PI = Math.PI, HAIR = '#15110f', TONE = { dark: '#6a4128', deep: '#7b4d30', brown: '#8d5b3b', tan: '#a06c48', wheat: '#b17d57', fair: '#c08e69' };
const SOLE = mat('#2a2320', 'rubber'), GOLD = mat('#c9992f', 'metal'), STEEL = mat('#aeb4b8', 'metal');

export function people() {
  const Rm = restOf(get('men/Swat')), Rf = restOf(get('women/Soldier'));
  /** Measures and bare parts of one figure. */
  const figure = (woman, tone, shape = {}) => {
    const R = woman ? Rf : Rm, f = woman ? 'women/Casual' : 'men/Casual_2', cloth = dye('#ffffff'), sk = skinDye(tone), pal = skinDye(tone, 1);
    const chest = build(take(R, f, { [woman ? '_Body/White' : '_Body/LightBrown']: cloth, '_Body/Skin': sk }), R, shape), legs = build(take(R, f, { [woman ? '_Legs/Orange' : '_Legs/LightBlue']: cloth }), R, shape), b = G.bodyOf(R, fresh(chest, legs), chest, woman);
    return { b, R, woman, tone, sk, pal, shape, chest, isSkin: (i, s) => s.m[i * 4 + 1] === sk.m[1],
      /** The T-shirt of the source in a new cloth, skin kept. */
      tee(d) { const s = chest.clone(); for (let i = 0; i < s.n; i++) if (s.m[i * 4 + 1] !== sk.m[1]) s.dyeAt(i, d); return s; },
      /** The same, cut for a collar. */
      cutTee(d) { return G.neckhole(this.tee(d)); },
      /** Bare arms from x0 outward. */
      arms(x0) { return chest.clone().keep((c, i) => chest.m[i * 4 + 1] === sk.m[1] && Math.abs(c.x) > x0); },
      part(file, want, plain) { return plain ? take(R, file, want) : build(take(R, file, want), R, shape); },
    };
  };
  const noArms = (f, s, x0) => s.keep((c, i) => s.m[i * 4 + 1] !== f.sk.m[1] || Math.abs(c.x) < x0);
  const feet = {
    sandals: (f, d) => f.part('men/Beach', { '_Feet/Skin': f.sk, '_Feet/Red_Dark': d }),
    trainers: (f, d, sole) => f.part('men/Casual_2', { '_Feet/Red_Dark': d, '_Feet/White': sole }),
    oxford: (f, d) => f.part('men/Suit', { '_Feet/Black': d }),
    flats: (f, d) => f.part('women/Formal', { '_Feet/Skin': f.sk, '_Feet/Red': d }),
  };
  /** Wider or narrower trouser legs. */
  const girth = (f, s, k, y0 = 1.0, y1 = 0.6) => { const x0 = Math.abs(f.R.rest[J.UpperLegL].x), z0 = f.R.rest[J.LowerLegL].z; return s.map((p) => { const t = smooth(y0, y1, p.y) * smooth(0.12, 0.25, p.y), x = Math.sign(p.x) * x0; p.x = x + (p.x - x) * lerp(1, k, t); p.z = z0 + (p.z - z0) * lerp(1, k, t); }); };
  /** Bare legs up to y; under the hem they are drawn thinner, so that cloth never cuts into them. */
  const bareLegs = (f, y, hem, k = 0.8) => girth(f, (f.woman ? f.part('women/Formal', { '_Legs/Skin': f.sk }) : f.part('men/Beach', { '_Legs/Skin': f.sk, '_Legs/Red_Dark': f.sk, '_Legs/White': f.sk })).clip(V(0, -1, 0), -y), k, hem + 0.02, hem + 0.20);
  const legs = (f, d, y = 0.95, file = f.woman ? 'women/Casual' : 'men/Casual_2') => f.part(file, { [f.woman ? '_Legs/Orange' : file.endsWith('Suit') ? '_Legs/Suit' : '_Legs/LightBlue']: d }).clip(V(0, -1, 0), -y).map((p) => { const k = 1 - 0.12 * smooth(0.77, 0.92, p.y); p.x *= k; p.z = f.b.zc + (p.z - f.b.zc) * k; }); // the waist stays well inside the shirt
  const list = [];
  const add = (o) => list.push(o);
  /** Head with hair; returns hulls. */
  const head = (f, shape, look) => { const F = H.face({ woman: f.woman, ...(f.woman ? { tip: 0.80, nose: 0.90, lips: 1.25, chin: 0.7, cheek: 1.1 } : {}), ...shape }), mesh = H.headMesh(F, skinDye(f.tone).c, look), hull = new H.BVH(mesh.clone().keep((c) => Math.abs(c.x) < F.half(c.y) + 0.0005)), whole = new H.BVH(mesh), neck = fresh(mesh.clone().keep((c) => c.y < 1.62), f.chest.clone().keep((c) => Math.abs(c.x) < 0.1)); return { F, mesh, hull, whole, neck }; };
  const hd = (h = HAIR, k = 0.6) => mat(h, 'hair', k), short = (k = 1) => (al, ph, d) => (0.012 + 0.012 * smooth(0.1, 0.9, d.y)) * k;

  const over = (h, thick) => new H.BVH(fresh(h.mesh, H.shell(h.hull, hd(), { thick })));

  // ---------------------------------------------------------------- 0 rickshaw puller
  { const f = figure(false, TONE.dark, { arm: 0.93, leg: 0.88, trunk: 0.94 }), { b } = f, h = head(f, { jaw: 0.94, cheek: 1.4, nose: 1.08 }, { brow: 2, stubble: 2, age: 2, lips: '#5e3128' });
    const vest = dye('#dcd8ca', 'cloth', null, { detail: 0.8 }), lungi = dye('#1f5a78', 'lungi', '#d9c27a'), red = dye('#a4231c', 'gamcha', '#e8d9b8');
    const genji = f.part('men/Beach', { '_Body/Skin': f.sk, '_Body/LightBrown': vest }).clip(V(0, 1, 0), 1.047);
    add({ id: 'rickshaw', f, h, body: [genji, bareLegs(f, 0.50, 0.28, 0.72), feet.sandals(f, mat('#3a2a20', 'leather')), G.wrap(b, lungi, { top: 1.055, hem: 0.345, hx: 0.198, hz: 0.158, pleat: 0.014, rise: 0.05 }), G.waistRoll(b, 1.05, lungi)],
      face: [H.moustache(h.F, hd('#171210'), { w: 0.031, h: 0.010, droop: 0.007 })], hair: [H.shell(h.hull, hd(), { thick: short(0.95) })], hat: [H.headband(over(h, short(0.95)), red, { tail: 0.17 })] }); }

  // ---------------------------------------------------------------- 1 university student
  { const f = figure(false, TONE.tan, { arm: 0.95, leg: 0.96, trunk: 0.96 }), { b } = f, h = head(f, { jaw: 0.95 }, { brow: 2, stubble: 1, age: 0, lips: '#8a4d40' });
    const khadi = dye('#2c4a78', 'khadi', '#8fa8c8'), jeans = dye('#56687c', 'denim'), body = fresh(noArms(f, G.tunic(b, f.cutTee(khadi), khadi, { top: 1.33, hem: 0.70, slit: 0.88, ease: 0.02, flare: 0.026 }), b.sh + 0.1), G.fitSleeves(b, b.sh + 0.085, b.el + 0.008, khadi, { loose: 0.013 }), G.rolled(b, b.el + 0.014, khadi), G.band(b, h.neck, f.cutTee(khadi), khadi)), hh = G.hull(body);
    const bag = G.jhola(b, hh, dye('#d8c8a2', 'loom', '#a5282a'), dye('#a5282a', 'kantha', '#e8d9b8'), { d: 1, bandDye: dye('#a5282a', 'kantha', '#e8d9b8'), fringe: dye('#a5282a') });
    add({ id: 'student', f, h, body: [body, f.arms(b.el - 0.03), G.placket(b, hh, dye('#24406a', 'khadi', '#8fa8c8'), mat('#e2dccb', 'plastic'), { y1: 1.27, n: 3 }), legs(f, jeans), feet.trainers(f, mat('#8a3a2a', 'shoe'), mat('#d6d1c4', 'rubber'))], drape: [bag.strap], pack: [bag.bag],
      face: [H.glasses(h.F, mat('#17191c', 'plastic'))], hair: [H.shell(h.hull, hd(), { thick: (al, ph, d) => 0.016 + 0.024 * smooth(0, 0.85, d.y) + 0.007 * Math.sin(ph * 5 + al * 6) * smooth(-0.2, 0.6, d.y), groove: [13, 0.0045], line: 'man' })] }); }

  // ---------------------------------------------------------------- 2 Boishakhi young man
  { const f = figure(false, TONE.wheat, { arm: 0.98, leg: 0.98, trunk: 0.98 }), { b } = f, h = head(f, { jaw: 1.03, chin: 1.2 }, { brow: 2, stubble: 2, lips: '#8c4f43' });
    const white = dye('#e9e4d6', 'cloth'), trim = dye('#e9e4d6', 'temple', '#b0202a'), koti = dye('#a51c26', 'block', '#e6b64a'), body = fresh(noArms(f, G.tunic(b, f.cutTee(white), white, { top: 1.33, hem: 0.50, slit: 0.84, ease: 0.02, flare: 0.034, bandDye: trim, bw: 0.045 }), b.sh + 0.1), G.fitSleeves(b, b.sh + 0.085, b.el + 0.008, white, { loose: 0.013 }), G.rolled(b, b.el + 0.014, trim), G.band(b, h.neck, f.cutTee(white), white));
    const cut = (s) => s.clip(V(0, 1, 0), 1.0).keep((c) => Math.abs(c.x) < b.sh - 0.004 && !(c.z < b.zc && Math.abs(c.x) < 0.012 + 0.30 * Math.max(0, c.y - 1.30)));
    const shellOf = fresh(f.cutTee(white).clip(V(0, 1, 0), 1.32), G.loft(b, { ys: [1.322, 1.24, 1.16, 1.08, 1.0], seg: 26, dye: koti, r: (th, y) => b.F.r(th, y) + 0.02 * smooth(1.33, 1.17, y), sk: (_t, y) => G.trunk(b, y) }));
    for (const s of [1, -1]) { shellOf.split(V(s, -0.30, 0), 0.012 - 0.39, (c) => c.z < b.zc && c.y > 1.29 && c.x * s > 0); shellOf.split(V(s, 0, 0), 0.012, (c) => c.z < b.zc); shellOf.split(V(s, 0, 0), b.sh - 0.004); }
    const vest = G.over(cut(shellOf), (p) => 0.011 + 0.003 * smooth(1.2, 1.0, p.y), koti);
    add({ id: 'boishakhi', f, h, body: [body, vest, f.arms(b.el - 0.03), G.placket(b, G.hull(body), trim, mat('#c9992f', 'metal'), { y1: 1.2, n: 4 }), girth(f, legs(f, white, 0.95), 0.86, 0.75, 0.5), feet.oxford(f, mat('#6b4022', 'leather'))],
      hair: [H.shell(h.hull, hd(), { line: 'high', thick: (al, ph, d) => 0.011 + 0.026 * smooth(-0.1, 0.9, d.y) * smooth(1.3, -0.3, d.z) + 0.004 * smooth(0, 1, d.x + 0.4), groove: [11, 0.003] })] }); }

  // ---------------------------------------------------------------- 3 cricket fan
  { const f = figure(false, TONE.deep, { arm: 1, leg: 0.97, trunk: 0.98 }), { b } = f, h = head(f, { jaw: 1.0, nose: 1.1, lips: 1.15 }, { brow: 2, stubble: 0, lips: '#74402f' });
    const shirt = dye('#0f6a44', 'jersey', '#c4222b'), pant = dye('#1b3f33', 'stripe2', '#c4222b'), body = fresh(noArms(f, G.shirt(b, f.cutTee(shirt), shirt, { hem: 0.87, ease: 0.015, tail: 0.018, folds: 0.004 }), b.sh + 0.105), G.fitSleeves(b, b.sh + 0.09, b.el - 0.055, shirt, { loose: 0.012, flare: 0.012, n: [0, 0.35, 0.7, 0.85, 1] }));
    add({ id: 'cricket', f, h, body: [body, f.arms(b.sh + 0.1), G.collar(b, h.neck, f.cutTee(shirt), dye('#c4222b'), { open: 16, tall: 0.03 }), legs(f, pant, 0.95, 'men/Suit'), feet.trainers(f, mat('#dcd8ce', 'shoe'), mat('#c4222b', 'rubber'))],
      hair: [H.shell(h.hull, hd(), { thick: short(0.8), groove: [17, 0.0015] })], hat: [H.cap(over(h, short(0.8)), dye('#c4222b', 'cloth'), dye('#0f6a44', 'cloth'), { back: false })] }); }

  // ---------------------------------------------------------------- 4 CNG driver
  { const f = figure(false, TONE.brown, { arm: 1.02, leg: 0.98, trunk: 1.02, belly: 0.03 }), { b } = f, h = head(f, { jaw: 1.08, cheek: 0.9, nose: 1.12, chin: 0.8 }, { brow: 3, stubble: 1, age: 2, lips: '#74402f' });
    const uni = dye('#5d86b4', 'cloth', null, { detail: 0.8 }), dark = dye('#4a719d', 'cloth', null, { detail: 0.8 }), pant = dye('#4c4e52'), gm = dye('#a4231c', 'gamcha', '#e8d9b8'), body = fresh(noArms(f, G.shirt(b, f.cutTee(uni), uni, { hem: 0.885, ease: 0.018, tail: 0.020 }), b.sh + 0.105), G.fitSleeves(b, b.sh + 0.09, b.el - 0.045, (t) => (t > 0.84 ? dark : uni), { loose: 0.012, flare: 0.010, n: [0, 0.3, 0.6, 0.84, 1] }), G.collar(b, h.neck, f.cutTee(uni), uni)), hh = G.hull(body);
    const tab = [-1, 1].map((d) => { const p = V(d * 0.105, 1.6, b.zc + 0.008), q = hh.press(p, V(0, 1, 0), 0.006, 0.2); return brick(q.add(V(0, -0.004, 0)), 0.030, 0.003, 0.016, dark, [[J['Shoulder' + (d < 0 ? 'L' : 'R')], 0.6], [J.Chest, 0.4]], tilt(d)); });
    add({ id: 'cng', f, h, body: [body, ...tab, f.arms(b.sh + 0.1), G.placket(b, hh, uni, mat('#e2dccb', 'plastic'), { y1: 0.92 }), G.pocket(b, hh, -0.074, 1.315, 0.078, 0.086, uni, dark), G.pocket(b, hh, 0.074, 1.315, 0.078, 0.086, uni, dark), legs(f, pant, 0.95, 'men/Suit'), feet.sandals(f, mat('#2f241d', 'leather'))], drape: [G.scarf(b, hh, gm, { w: 0.047, len: 0.36, back: true })],
      face: [H.moustache(h.F, hd('#1a1412'), { w: 0.034, h: 0.0125, droop: 0.010, off: 0.0075 })], hair: [H.shell(h.hull, hd('#1a1512'), { line: 'high', thick: (al, ph, d) => 0.010 + 0.008 * smooth(0.1, 0.9, d.y) + 0.005 * smooth(0.2, -0.8, d.y), groove: [17, 0.0018] })] }); }

  // ---------------------------------------------------------------- 5 big brother of Old Dhaka
  { const f = figure(false, TONE.wheat, { arm: 1.06, leg: 1.0, trunk: 1.05, belly: 0.014 }), { b } = f, h = head(f, { jaw: 1.12, chin: 1.2, nose: 1.05, w: 1.015 }, { brow: 3, stubble: 2, age: 1, lips: '#7d4337' });
    const print = dye('#3a0f24', 'floral', '#e9a53a'), under = dye('#dcd8ca'), body = fresh(noArms(f, G.shirt(b, G.openFront(f.cutTee(print), b, 1.325, 0.004, 0.33), print, { hem: 0.84, ease: 0.024, tail: 0.02 }), b.sh + 0.105), G.ribbon(G.hull(f.chest), b, [1.29, 1.34, 1.39, 1.432].map((y) => ({ p: V(0, y, b.zc - 0.08), n: V(0, 0.05, -1), w: 0.085, off: -0.009 })), under, { across: 6, along: 5, fold: 0 }), G.ribbon(G.hull(f.chest, h.mesh), b, [1.37, 1.41, 1.45, 1.49, 1.535].map((y) => ({ p: V(0, y, b.zc - 0.05), n: V(0, 0.05, -1), w: 0.078, off: -0.004 })), f.sk, { across: 8, along: 8, fold: 0 }), G.fitSleeves(b, b.sh + 0.09, b.el - 0.035, print, { loose: 0.018, flare: 0.016 }), G.collar(b, h.neck, f.cutTee(print), print, { open: 34, spread: 0.5 })), hh = G.hull(body, h.mesh);
    const chain = steps(-1, 1, 22).map((t) => { const a = Math.abs(t), y = 1.375 + 0.115 * a ** 1.8, x = 0.062 * Math.sign(t) * Math.min(1, a * 1.5) ** 0.7, p = hh.press(V(x, y, b.zc - 0.09), V(x * 0.8, 0.1, -0.2).normalize(), 0.004, 0.25); return p; }), links = fresh(...chain.map((p) => lathe([[-0.9, 0.4], [0, 1], [0.9, 0.4]].map(([q, k]) => ({ c: V(p.x, p.y + q * 0.0055, p.z), r: 0.0042 * k })), 4, GOLD, [[J.Chest, 1]])));
    add({ id: 'dhakaiya', f, h, body: [body, f.arms(b.sh + 0.1), links, G.placket(b, G.hull(body), print, mat('#e9dfc4', 'plastic'), { y0: 1.3, y1: 0.89, n: 4 }), legs(f, dye('#1d1c20', 'cloth', null, { detail: 0.7 }), 0.95, 'men/Suit'), feet.oxford(f, mat('#1c1512', 'leather'))],
      face: [H.moustache(h.F, hd('#14100e'), { w: 0.037, h: 0.0125, droop: -0.004, off: 0.0075 }), H.glasses(h.F, mat('#a5802c', 'metal'), mat('#0b0c0e', 'glass'), { w: 0.0315, h: 0.0235, gap: 0.0345, rim: 0.9 })], hair: [H.shell(h.hull, hd('#100d0c', 0.35), { line: 'high', thick: (al, ph, d) => 0.013 + 0.024 * smooth(-0.1, 0.8, d.y) + 0.010 * smooth(0.0, 0.9, d.z), groove: [15, 0.0028] })] }); }

  // ---------------------------------------------------------------- 6 farmer
  { const f = figure(false, TONE.deep, { arm: 1, leg: 0.96, trunk: 0.97 }), { b } = f, h = head(f, { jaw: 0.98, cheek: 1.3, nose: 1.1 }, { brow: 2, stubble: 2, age: 3, lips: '#5e3128' });
    const shirt = dye('#8d9a72', 'khadi', '#c9cfae', { detail: 1 }), lungi = dye('#7a2430', 'lungi', '#d7c48e'), gm = dye('#b8331f', 'gamcha', '#ecdcae'), straw = mat('#c39a52', 'straw'), body = fresh(noArms(f, G.shirt(b, f.cutTee(shirt), shirt, { hem: 0.862, ease: 0.016, tail: 0 }), b.sh + 0.105), G.fitSleeves(b, b.sh + 0.09, b.el - 0.02, shirt, { loose: 0.016, flare: 0.012 }), G.band(b, h.neck, f.cutTee(shirt), shirt, { h: 0.018 })), hh = G.hull(body);
    const lap = G.wrap(b, lungi, { top: 0.93, hem: 0.575, hx: 0.205, hz: 0.165, pleat: 0.018, ys: [0.90, 0.87, 0.79, 0.71, 0.64, 0.575], folds: 0.009 }), tuck = G.loft(b, { ys: [0.955, 0.945, 0.9, 0.84, 0.80], dye: lungi, seg: 26, ru: 0.19, r: (th, y, q) => Math.max(b.F.r(th, y), b.F.r(th, 0.9)) + { 0.955: 0.03, 0.945: 0.045, 0.9: 0.052, 0.84: 0.045, 0.8: 0.026 }[q] + 0.008 * Math.sin(th * 7), sk: (th, y) => G.hang(b, th, y), y: (th, y) => y - 0.05 * Math.cos(th) ** 2 });
    add({ id: 'farmer', f, h, body: [body, G.placket(b, hh, shirt, mat('#e2dccb', 'plastic'), { y1: 1.25, n: 3 }), f.arms(b.sh + 0.1), bareLegs(f, 0.76, 0.575), feet.sandals(f, mat('#4a3423', 'leather')), lap, tuck], pack: [G.bundle(b, hh, gm, { r: 0.108 })],
      face: [H.beard(h.F, hd('#3a3330'), { len: 0.006, off: 0.0045, top: 1.665 }), H.moustache(h.F, hd('#3a3330'), { w: 0.030, h: 0.009, droop: 0.008 })], hair: [H.shell(h.hull, hd('#26201d'), { thick: short(0.8) })], hat: [H.mathal(straw, mat('#8a6a34', 'straw'), { r: 0.225 })] }); }

  // ---------------------------------------------------------------- 7 Baul singer
  { const f = figure(false, TONE.brown, { arm: 0.94, leg: 0.92, trunk: 0.93 }), { b } = f, h = head(f, { jaw: 0.95, cheek: 1.2 }, { brow: 2, age: 2, lips: '#7d4337' });
    const saffron = dye('#d3761c', 'khadi', '#f0b565'), white = dye('#dfd8c4', 'cloth'), body = fresh(noArms(f, G.tunic(b, f.cutTee(saffron), saffron, { top: 1.33, hem: 0.40, slit: 0.7, ease: 0.026, flare: 0.05, folds: 0.009, bandDye: dye('#b0301e', 'kantha', '#f0d9a0'), bw: 0.05 }), b.sh + 0.1), G.fitSleeves(b, b.sh + 0.085, b.el + 0.012, (t) => (t > 0.85 ? dye('#b0301e', 'kantha', '#f0d9a0') : saffron), { loose: 0.02, flare: 0.02, n: [0, 0.3, 0.6, 0.85, 1] }), G.band(b, h.neck, f.cutTee(saffron), saffron, { h: 0.018 })), hh = G.hull(body, h.mesh), hairD = hd('#1a1513'), bodyHull = G.hull(body);
    const beads = fresh(...steps(-1, 1, 30).map((t) => { const a = Math.abs(t), y = 1.25 + 0.245 * a ** 1.7, x = 0.082 * Math.sign(t) * Math.min(1, a * 1.7) ** 0.6; return lathe([[-0.85, 0.5], [0, 1], [0.85, 0.5]].map(([q, k], i) => ({ c: V(0, q * 0.009, 0), r: 0.0095 * k })), 5, mat('#5a2c1a', 'leather'), [[J.Chest, 1]]).map((p) => p.add(hh.press(V(x, y, b.zc - 0.09), V(x * 0.8, 0.12, -0.2).normalize(), 0.008, 0.28))); }));
    const patch = dye('#c9b27c', 'patch', '#a5282a'), bag = G.jhola(b, bodyHull, patch, dye('#b0301e', 'kantha', '#f0d9a0'), { d: -1, w: 0.31, ht: 0.28, fringe: dye('#b0301e') });
    add({ id: 'baul', f, h, body: [body, f.arms(b.el - 0.03), bareLegs(f, 0.37, 0.13, 0.72), G.wrap(b, white, { top: 0.9, hem: 0.20, hx: 0.156, hz: 0.138, ys: [0.64, 0.55, 0.46, 0.37, 0.28, 0.20], pleat: 0.012, tuck: 0.026 }), feet.sandals(f, mat('#4a3423', 'leather'))], drape: [bag.strap, beads], pack: [bag.bag],
      face: [H.beard(h.F, hairD, { len: 0.085, off: 0.011, wave: 0.004 }), H.moustache(h.F, hairD, { w: 0.036, h: 0.012, droop: 0.014, off: 0.009 })], hair: [H.shell(h.hull, hairD, { line: 'woman', thick: (al, ph, d) => 0.018 + 0.012 * smooth(-0.2, 0.7, d.y), groove: [15, 0.003] }), H.longHair(h.hull, G.hull(body, bag.strap), hairD, { len: 0.31, wave: 0.0035 })], hat: [H.headband(new H.BVH(fresh(h.mesh, H.shell(h.hull, hairD, { line: 'woman', thick: () => 0.018 }))), saffron, { y: 1.762, tail: 0.0, h: 0.017, ends: false })] }); }

  // ---------------------------------------------------------------- 8 girl from the campus
  const kameez = (f, h, d, o) => { const { b } = f, up = f.woman ? 1.37 : 1.33; return fresh(noArms(f, G.tunic(b, f.tee(d), d, { top: up, hem: 0.52, slit: 0.90, ease: 0.017, flare: 0.045, ...o }), b.sh + 0.085)); };
  const combed = (h, d, o = {}) => H.shell(h.hull, d, { line: 'woman', thick: (al, ph, q) => 0.011 + 0.013 * smooth(0, 0.8, q.y) - 0.010 * Math.exp(-((q.x / 0.05) ** 2)) * smooth(0.2, 0.7, q.y) * smooth(0.6, -0.2, q.z), groove: [17, 0.0014], ...o });
  { const f = figure(true, TONE.wheat, { arm: 0.96 }), { b } = f, h = head(f, {}, { brow: 1, lash: 3, teep: 1, lips: '#a23a3c' });
    const yellow = dye('#dfa32a', 'block', '#a8232c'), rose = dye('#a81e52', 'jamdani', '#f0c25a'), edge = dye('#f0c25a', 'temple', '#a81e52'), white = dye('#e6e0d0'), body = fresh(kameez(f, h, yellow, { hem: 0.50, bandDye: dye('#a8232c', 'temple', '#f0c25a'), bw: 0.05 }), G.fitSleeves(b, b.sh + 0.072, b.el - 0.03, (t) => (t > 0.86 ? dye('#a8232c', 'temple', '#f0c25a') : yellow), { loose: 0.009, flare: 0.007, n: [0, 0.3, 0.6, 0.86, 1] })), hh = G.hull(body), or = G.ornaTied(b, hh, rose, { edge });
    add({ id: 'campus', f, h, body: [body, f.arms(b.sh + 0.09), or.hip, girth(f, legs(f, white), 1.22), feet.flats(f, mat('#8a2f2a', 'leather')), bangles(f, [dye('#a8232c', 'smooth', null, { rough: 0.4 }), GOLD])], drape: [or.chest],
      hair: [combed(h, hd()), H.braid(hd(), dye('#c4222b'), { len: 0.50, r: 0.026, swing: TAIL }), H.garland(dye('#e8e2d4'), V(0, 1.655, 0.056), 0.03, 11, 0.0095), H.earrings(h.F, GOLD, 3)], tail: [0, 1.55, 0.085] }); }

  // ---------------------------------------------------------------- 9 woman from the office
  { const f = figure(true, TONE.fair, { arm: 0.96 }), { b } = f, h = head(f, { jaw: 1.02 }, { brow: 1, lash: 1, lips: '#a04a48', ears: false });
    const navy = dye('#26325a', 'block', '#d9a9a0'), scarf = dye('#b5667a', 'cloth', null, { detail: 0.6 }), cuffD = dye('#d9a9a0', 'temple', '#26325a'), sleeve = dye('#26325a'), body = fresh(kameez(f, h, navy, { hem: 0.36, slit: 0.62, flare: 0.055, bandDye: cuffD, bw: 0.045 }), G.fitSleeves(b, b.sh + 0.072, b.el + 0.012, navy, { loose: 0.012 }), G.rolled(b, b.el + 0.016, navy, { only: -1 }), G.fitSleeves(b, b.el, b.wr + 0.02, (t) => (t > 0.85 ? cuffD : navy), { loose: 0.011, flare: 0.006, only: 1, n: [0, 0.3, 0.6, 0.85, 1] })), hh = G.hull(body);
    const inner = f.arms(b.el - 0.03); for (let i = 0; i < inner.n; i++) if (inner.p[i * 3] > -b.wr + 0.004 && inner.p[i * 3] < 0) inner.dyeAt(i, sleeve); // the left forearm under the clock stays covered
    const wrapVeil = (tight) => H.veil(h.whole, hh, scarf, { drop: 108, side: 74, loose: tight ? 0.008 : 0.015 });
    add({ id: 'office', f, h, body: [body, inner.keep((c) => c.x < 0 || c.x > b.wr - 0.01), girth(f, legs(f, dye('#3b3f4c')), 1.12), feet.flats(f, mat('#2b2422', 'leather'))], hair: [wrapVeil(false)], under: [wrapVeil(true)], pack: [G.handbag(b, hh, mat('#8a5a34', 'leather'), GOLD)] }); }

  // ---------------------------------------------------------------- 10 teacher in a sari
  { const f = figure(true, TONE.tan, { arm: 1.0, trunk: 1.02 }), { b } = f, h = head(f, { jaw: 1.03, cheek: 0.9 }, { brow: 1, lash: 2, teep: 1, age: 1, lips: '#8f3a38' }), z = b.zc;
    const sari = dye('#e6dcc0', 'jamdani', '#a51c26'), edge = dye('#a51c26', 'temple', '#e9c25a'), red = dye('#a51c26', 'cloth'), blouse = fresh(noArms(f, f.tee(red).clip(V(0, 1, 0), 1.235), b.sh + 0.085), G.fitSleeves(b, b.sh + 0.072, b.el - 0.07, (t) => (t > 0.82 ? edge : red), { loose: 0.006, n: [0, 0.4, 0.82, 1] })), mid = f.chest.clone().keep((c) => c.y < 1.26 && Math.abs(c.x) < b.sh); for (let i = 0; i < mid.n; i++) mid.dyeAt(i, f.sk);
    const skirt = G.wrap(b, (y) => (y < 0.265 ? edge : sari), { top: 1.12, hem: 0.19, hx: 0.198, hz: 0.165, pleat: 0.016, pa: 0.1, pw: 0.42, ys: [1.12, 1.10, 1.01, 0.9, 0.78, 0.65, 0.51, 0.38, 0.265, 0.19], folds: 0.006 }), hh = G.hull(blouse, mid, skirt);
    const T = [[J.Chest, 1]], W = (y) => G.trunk(b, y), up = G.ribbon(hh, b, [kn2(b, 0.155, 1.05, 0.02, 0.07, W(1.05)), kn2(b, 0.105, 1.16, 0.125, 0.115, W(1.16)), kn2(b, 0.0, 1.295, 0.16, 0.125, T), kn2(b, -0.075, 1.425, 0.11, 0.095, T), kn2(b, -0.092, 1.512, 0.0, 0.07, T), kn2(b, -0.085, 1.40, -0.12, 0.088, T), kn2(b, -0.03, 1.26, -0.14, 0.10, W(1.26)), kn2(b, 0.07, 1.15, -0.13, 0.09, W(1.15)), kn2(b, 0.158, 1.07, -0.045, 0.055, W(1.07)), kn2(b, 0.165, 1.055, 0.05, 0.04, W(1.05))], sari, { along: 36, across: 6, fold: 0.007, folds: 2.4, off: 0.018, edge, bw: 0.2 });
    const roll = G.loft(b, { ys: [1.125, 1.115, 1.09, 1.07], dye: sari, seg: 24, ru: 0.19, r: (th, y, q) => b.F.r(th, y) + { 1.125: 0.006, 1.115: 0.022, 1.09: 0.024, 1.07: 0.014 }[q] + 0.003 * Math.sin(th * 8), sk: (_t, y) => W(y) });
    // the end of the sari, tucked at the waist, falls over the right hip
    const th = rad(98), tailE = G.ribbon(hh, b, steps(0, 1, 4).map((t) => { const y = 1.075 - 0.42 * t, a = th + 0.12 * t, r = Math.max(b.F.r(a, y), b.F.r(a, 0.96)) + 0.034 + 0.03 * t; return { p: V(Math.sin(a) * r, y, z - Math.cos(a) * r), n: V(Math.sin(a), 0.05, -Math.cos(a)), w: lerp(0.035, 0.085, smooth(0, 0.5, t)), free: true, fold: 0.005 + 0.008 * t, sk: G.hang(b, a, y) }; }), sari, { along: 10, across: 6, folds: 2.4, edge, bw: 0.2, ends: null });
    const keys = fresh(...[0, 1, 2].map((i) => brick(V(-0.13 - i * 0.012, 1.02 - i * 0.012, z - 0.15 + i * 0.004), 0.004, 0.022, 0.0015, STEEL, W(1.03))));
    add({ id: 'teacher', f, h, body: [blouse, mid, skirt, roll, tailE, keys, f.arms(b.sh + 0.09), bareLegs(f, 0.37, 0.13, 0.72), feet.flats(f, mat('#6b3a22', 'leather')), bangles(f, [GOLD, dye('#a51c26', 'smooth', null, { rough: 0.4 })])], drape: [up],
      face: [H.glasses(h.F, mat('#3a2418', 'plastic'), null, { w: 0.0225, h: 0.0165 })], hair: [combed(h, hd('#1b1512')), H.bun(hd('#1b1512'), { r: 0.047, y: 1.655, z: 0.052 }), H.garland(dye('#ece6d8'), V(0, 1.655, 0.066), 0.048, 16, 0.010), H.earrings(h.F, GOLD, 1, 0.006)] }); }

  // ---------------------------------------------------------------- 11 garment worker
  { const f = figure(true, TONE.deep, { arm: 0.96, trunk: 0.97 }), { b } = f, h = head(f, { cheek: 1.2, nose: 1.08 }, { brow: 1, lash: 1, teep: 3, lips: '#8a3f36', ears: false });
    const aqua = dye('#14787c', 'floral', '#f0b83c'), pink = dye('#c22a63', 'cloth', null, { detail: 0.8 }), edge = dye('#f0b83c', 'temple', '#c22a63'), body = fresh(kameez(f, h, aqua, { hem: 0.55, flare: 0.04, bandDye: dye('#c22a63', 'temple', '#f0b83c'), bw: 0.04 }), G.fitSleeves(b, b.sh + 0.072, b.el - 0.045, (t) => (t > 0.86 ? dye('#c22a63', 'temple', '#f0b83c') : aqua), { loose: 0.010, flare: 0.006, n: [0, 0.3, 0.6, 0.86, 1] })), hh = G.hull(body), hullH = new H.BVH(fresh(h.mesh, combed(h, hd(), { groove: [17, 0] }))), front = combed(h, hd(), { rows: [0, 0.012, 0.05, 0.12, 0.22, 0.32], end: PI });
    const veil = (tight) => H.veil(hullH, hh, pink, { open: [60, 82, 70], drop: 92, side: 72, loose: tight ? 0.004 : 0.013, rim: edge });
    const lany = G.ribbon(G.hull(body, H.veil(hullH, hh, pink, { open: [60, 82, 70], drop: 92, side: 72, rim: edge })), b, [G.kn(b, -0.055, 1.44, 0.1, 0.006), G.kn(b, -0.034, 1.3, 0.16, 0.006), G.kn(b, 0, 1.2, 0.17, 0.006), G.kn(b, 0.034, 1.3, 0.16, 0.006), G.kn(b, 0.055, 1.44, 0.1, 0.006)], dye('#26408c'), { across: 2, along: 14, fold: 0, off: 0.005 }), cp = hh.press(V(0, 1.165, b.zc - 0.12), V(0, 0, -1), 0.012, 0.3), card = fresh(brick(cp, 0.027, 0.038, 0.002, mat('#e8e6dc', 'plastic'), G.trunk(b, 1.17)), brick(cp.clone().add(V(-0.010, 0.006, -0.0022)), 0.0105, 0.014, 0.0008, mat('#6f7f96', 'plastic'), G.trunk(b, 1.17)), brick(cp.clone().add(V(0, 0.029, -0.0022)), 0.024, 0.005, 0.0008, mat('#26408c', 'plastic'), G.trunk(b, 1.17)));
    add({ id: 'garment', f, h, body: [body, f.arms(b.sh + 0.09), girth(f, legs(f, pink), 1.22), feet.flats(f, mat('#3a2a20', 'leather')), bangles(f, [GOLD])], drape: [lany, card], face: [H.noseStud(h.F, GOLD)], hair: [front, veil(false)], under: [front.clone(), veil(true)], pack: [G.tiffin(b, STEEL, mat('#2c2f33', 'metal'), { d: 1 })] }); }
  return list;
}
const tilt = (d) => new H.THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -d * 0.42);
const kn2 = (b, x, y, f, w, sk) => G.kn(b, x, y, f, w, { sk, top: 1.49 });
/** Bangles on the right wrist; the left one carries the clock. */
function bangles(f, dyes) { const { b } = f; return fresh(...dyes.flatMap((d, i) => [0, 1].map((k) => { const x = b.wr - 0.022 - (i * 2 + k) * 0.0085, r = G.armR(b, x) + 0.0045; return lathe([[-0.0028, 1], [0, 1.09], [0.0028, 1]].map(([q, m]) => ({ c: V(x + q, b.armY, b.armZ(x)), r: r * m })), 12, d, [[J.TwistR, 1]], 'x', false); }))); }
void [CLOTH, clamp, Soup, UV];
