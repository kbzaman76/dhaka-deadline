/** Whole Dhaka scenes rendered offline and measured. Open as dev/city-sound.html?check&map=city; dev/play/city-sound.mjs calls it. */
import '../src/which-map';
import { power, rms, sheet } from './audio';
import { Bank, CITY, fill, recipes, render, type Rendered } from '../src/audio/bank';
import { Lay, Town } from '../src/audio/city';
import { eq, loudness } from '../src/audio/dsp';
import { Engine } from '../src/audio/engine';
import { getMap } from '../shared/map';
import { CITY_AREAS } from '../shared/map/dhaka/areas';
import { CAR_HALF, PLAT_Y, RAIL_Y, STATIONS, TRACK, TRAIN_HALF, metroAt, trainsAt, trackU, type TrainPos } from '../shared/map/dhaka/train-path';

const map = getMap(), city = map.city!, SR = 48000;
const made = new Map<string, Rendered>(); let bankAll: Bank | null = null;
const bank = () => { if (!bankAll) { bankAll = new Bank(); for (const r of recipes(true)) { const q = render(r); made.set(r.id, q); bankAll.put(q); } } return bankAll; };
const lay = new Lay(city);
interface Pose { x: number; y: number; z: number; yaw?: number; body?: boolean }
const stand = (x: number, z: number, y = 3): Pose => ({ x, y: city.col.ground(x, z, y) + 1.6, z });
/** Open spot near an area's middle where nobody stands inside a wall. */
function spot(id: string, traffic: number): Pose {
  const a = CITY_AREAS.find((q) => q.id === id)!; let best: Pose = stand(a.x, a.z), bd = 1e9;
  for (let r = 0; r < 60; r += 3) for (let k = 0; k < 12; k++) { const x = a.x + Math.cos(k) * r, z = a.z + Math.sin(k) * r; if (city.col.ground(x, z, 40) > 2 || city.ground.sd(city.ground.water, x, z) < 1) continue; const d = Math.abs(lay.at(lay.traffic, x, z) - traffic) * 60 + r * 0.2; if (d < bd) { bd = d; best = stand(x, z); } }
  return best;
}
function room(): Pose {
  for (const l of city.loot) { let w = 0; for (let i = 0; i < 8; i++) if (city.col.raycast(l.x, l.y + 1.4, l.z, Math.cos(i * 0.785), 0, Math.sin(i * 0.785), 9)) w++; if (w === 8 && city.col.raycast(l.x, l.y + 1.4, l.z, 0, 1, 0, 5) && lay.at(lay.traffic, l.x, l.z) > 0.5) return { x: l.x, y: l.y + 1.5, z: l.z }; }
  throw new Error('no room');
}
/** World time at which a moving train's middle is at s, going dir, at speed. */
function passAt(s: number, dir: 1 | -1): number { const l: TrainPos[] = []; for (let t = 1000; t < 1400; t += 0.1) { const n = trainsAt(t, l); for (let i = 0; i < n; i++) if (l[i].dir === dir && Math.abs(l[i].s - s) < 1 && Math.abs(l[i].v) > 5) return t; } return 1000; }
const onLine = (s: number, u: number, y: number): Pose => { const m = metroAt(s); return { x: m.x - m.tz * u, y, z: m.z + m.tx * u, yaw: Math.atan2(-m.tx, -m.tz) + Math.PI }; };
const S = STATIONS[2].s, stall = () => { const l = lay.stalls; let k = 0, b = -1; for (let i = 0; i < l.length; i += 3) { const v = lay.at(lay.leaf, l[i], l[i + 2]) - lay.at(lay.traffic, l[i], l[i + 2]); if (v > b && l[i + 1] < 3.5) { b = v; k = i; } } return stand(l[k] + 2.5, l[k + 2] + 2.5); };
const lakeside = () => { const l = lay.shore; let k = 0, b = 1e9; for (let i = 0; i < l.length; i += 3) { const d = Math.hypot(l[i] + 260, l[i + 2] + 250); if (d < b) { b = d; k = i; } } return stand(l[k] + 2, l[k + 2] + 1); };
const SCENES: Record<string, { p: () => Pose; t0?: () => number; quiet?: boolean }> = {
  paltan: { p: () => spot('paltan', 1) }, motijheel: { p: () => spot('motijheel', 1) }, shahbagh: { p: () => spot('shahbagh', 1) }, ramna: { p: () => spot('ramna', 0) }, udyan: { p: () => spot('udyan', 0) },
  lake: { p: lakeside }, stall: { p: stall }, room: { p: room },
  below: { p: () => { const m = onLine(840, 4, 0); return { ...stand(m.x, m.z), yaw: m.yaw }; }, t0: () => passAt(840, 1) - 14 },
  side: { p: () => { const m = onLine(840, 45, 0); return { ...stand(m.x, m.z), yaw: m.yaw }; }, t0: () => passAt(840, 1) - 14 },
  platform: { p: () => onLine(S + 5, -5, PLAT_Y + 1.6), t0: () => passAt(S - 60, 1) - 14 },
  track: { p: () => ({ ...onLine(840, -TRACK, RAIL_Y + 1.6), body: true }), t0: () => passAt(840 - TRAIN_HALF, 1) - 14 },
};
let seed = 5; const rand = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 4294967296; };
type Ev = [t: number, f: (e: Engine, p: Pose) => void];
interface Opt { low?: boolean; noTown?: boolean; muteSfx?: boolean; ev?: Ev[]; seed?: number; onlyBeds?: boolean; hz?: number; parts?: boolean }
async function scene(name: string, sec: number, o: Opt = {}) {
  const c = SCENES[name], p = c.p(), t0 = c.t0?.() ?? 500, b = bank(); seed = o.seed ?? 5;
  const ctx = new OfflineAudioContext(2, sec * SR, SR), e = new Engine(ctx, b, { rand, touch: o.low }), w = new Town(ctx, e, b, city, lay, { low: o.low, rand }); e.setVolume(1, 0); if (o.muteSfx) e.sfx.gain.value = 0;
  const parts: Record<string, number> = {}; if (o.parts) for (const [q, k] of [[w, 'feel'], [w, 'beds'], [w, 'chance'], [w.metro, 'tick'], [(w as unknown as { shots: object }).shots, 'update']] as [Record<string, (...a: unknown[]) => unknown>, string][]) { const f = q[k].bind(q); parts[k] = 0; q[k] = (...a) => { const s = performance.now(), v = f(...a); parts[k] += (performance.now() - s) / sec / 20; return v; }; }
  let js = 0, top = 0, ticks = 0; const all: number[] = [];
  const at = new Map<number, (() => void)[]>(), put = (t: number, f: () => void) => { const k = Math.round(t * SR / 128) * 128 / SR; if (k < sec) (at.get(k) ?? at.set(k, []).get(k)!).push(f); };
  const body = c.p().body, fr = () => { e.listener(p.x, p.y, p.z, p.yaw ?? 0); if (o.noTown) return; const a = performance.now(); w.frame(t0 + ctx.currentTime, p.x, p.y, p.z, p.yaw ?? 0, body ? p.x : NaN, p.y - 1.6, p.z, 1); const d = performance.now() - a; js += d; all.push(d); if (d > top) top = d; ticks++; if (o.onlyBeds) (w as unknown as { gap: number }).gap = 1e9; };
  for (let t = 0; t < sec; t += 1 / (o.hz ?? 19.8)) put(t, fr); for (const [t, f] of o.ev ?? []) put(t, () => f(e, p));
  for (const [t, l] of at) if (t > 0) ctx.suspend(t).then(() => { for (const f of l) f(); ctx.resume(); }); else for (const f of l) f();
  const a = performance.now(), r = await ctx.startRendering(), ms = performance.now() - a; all.sort((x, y) => x - y);
  return { L: r.getChannelData(0), R: r.getChannelData(1), parts, ms, js, top, p99: all[Math.floor(all.length * 0.99)] ?? 0, ticks, w, p };
}
/** K-weighted power of both ears together, per hop. */
function momentary(L: Float32Array, R: Float32Array, win = 0.4, hop = 0.1): number[] {
  const k = [L, R].map((c) => { const b = new Float32Array(c); eq(b, SR, 'hs', 1682, 0.71, 4); eq(b, SR, 'hp', 38, 0.5); return b; }), o: number[] = [], n = Math.round(win * SR), h = Math.round(hop * SR);
  for (let i = 0; i + n <= L.length; i += h) { let s = 0; for (const c of k) for (let j = i; j < i + n; j++) s += c[j] * c[j]; o.push(-0.691 + 10 * Math.log10(s / n + 1e-12)); } return o;
}
const pct = (l: number[], q: number) => [...l].sort((a, b) => a - b)[Math.min(l.length - 1, Math.floor(q * l.length))];
const mean = (l: number[]) => 10 * Math.log10(l.reduce((s, v) => s + Math.pow(10, v / 10), 0) / l.length);
const mix = (r: { L: Float32Array; R: Float32Array }) => r.L.map((v, i) => (v + r.R[i]) / 2);
const BANDS = [125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000];
/** dB per third octave of one stretch, both ears added. */
function bands(r: { L: Float32Array; R: Float32Array }, t: number, len: number): number[] {
  const N = 1 << Math.ceil(Math.log2(len * SR)), i0 = Math.max(0, Math.round(t * SR)), a = power(r.L, i0, Math.round(len * SR), N), b = power(r.R, i0, Math.round(len * SR), N), k = 1 / (Math.round(len * SR) * N * 0.375);
  return BANDS.map((f) => { let s = 0; for (let i = Math.ceil(f / 1.122 / SR * N); i <= f * 1.122 / SR * N; i++) s += a[i] + b[i]; return 10 * Math.log10(s * 2 * k + 1e-14); });
}
const names = Object.keys(SCENES);
const api = {
  ids: () => CITY.map((r) => r.id),
  where: () => names.map((n) => { const p = SCENES[n].p(); return `${n}: ${p.x.toFixed(0)}, ${p.y.toFixed(1)}, ${p.z.toFixed(0)}  traffic ${lay.at(lay.traffic, p.x, p.z).toFixed(2)} leaf ${lay.at(lay.leaf, p.x, p.z).toFixed(2)}`; }),
  lists: () => ({ stalls: lay.stalls.length / 3, buses: lay.buses.length / 3, shore: lay.shore.length / 3, layMs: (() => { const a = performance.now(); new Lay(city); return performance.now() - a; })() }),
  async hear(name: string, sec: number, low = false) {
    const r = await scene(name, sec, { low }), m = momentary(r.L, r.R).slice(15), x = mix(r); let pk = 0; for (const c of [r.L, r.R]) for (const v of c) pk = Math.max(pk, Math.abs(v)); const ph = [r.L, r.R].map((c) => { const b = new Float32Array(c); eq(b, SR, 'hp', 350); eq(b, SR, 'hp', 350); return b; });
    return { avg: mean(m), p10: pct(m, 0.1), p50: pct(m, 0.5), p95: pct(m, 0.95), max: Math.max(...m), phone: mean(momentary(ph[0], ph[1]).slice(15)), peak: 20 * Math.log10(pk), voices: r.w.use.peak, thrown: Array.from(r.w.count).join(' '), open: r.w.open, cpuPct: r.ms / sec / 10, png: sheet([{ x, sr: SR, label: `${name}${low ? ' low' : ''} ${sec} s, ${r.w.use.peak} voices` }], 1, 900, 260, sec) };
  },
  /** Level over time, one value a second: does a train grow and pass, is the warning early. */
  async course(name: string, sec: number) { const r = await scene(name, sec), m = momentary(r.L, r.R, 0.4, 0.5); return m.map((v) => Math.round(v)); },
  /** One event over a scene: its own level, the bed under it (ducked as it really is), and how many third octaves of it stand clear. */
  async over(name: string, what: 'step' | 'walk' | 'shot' | 'shot6', dist: number, at = 12) {
    const f = (e: Engine, p: Pose) => { const x = p.x + Math.sin(0.7) * dist, z = p.z - Math.cos(0.7) * dist; if (what === 'step') e.step('concrete', x, p.y - 1.6, z, 1, false); else if (what === 'walk') e.step('concrete', x, p.y - 1.6, z, 0.65, false); else e.shot(what === 'shot' ? 4 : 1, x, p.y, z, false); };
    const ev: Ev[] = what === 'step' || what === 'walk' ? [0, 0.36, 0.72, 1.08].map((d) => [at + d, f] as Ev) : [[at, f]], last = ev[ev.length - 1][0], lag = dist / 343 * (what[1] === 'h' ? 1 : 0), sec = at + 3;
    const bed = await scene(name, sec, { ev, muteSfx: true }), own = await scene(name, sec, { ev, noTown: true });
    const look = (t: number) => { const s = bands(own, t + lag, 0.08), b = bands(bed, t + lag - 0.1, 0.3), d = s.map((v, i) => v - b[i]); return { clear: d.filter((v) => v > 6).length, best: Math.max(...d), mid: d.slice(9, 17).reduce((a, v) => a + v, 0) / 8 }; }, first = look(at), end = look(last);
    const lv = (r: { L: Float32Array; R: Float32Array }, t: number, l: number) => { const a = Math.round(t * SR), n = Math.round(l * SR); return Math.max(...momentary(r.L.slice(a, a + n), r.R.slice(a, a + n), 0.1, 0.02)); };
    return { own: lv(own, last + lag, 0.35), bedBefore: mean(momentary(bed.L, bed.R).slice(Math.max(0, at * 10 - 30), at * 10 - 4)), bedThen: lv(bed, last + lag, 0.12), firstClear: first.clear, firstBest: first.best, firstMid: first.mid, thenClear: end.clear, thenBest: end.best, thenMid: end.mid };
  },
  /** Seams: energy above 3 kHz and the jump between samples in the 6 ms round the joint, against the same all over the loop. */
  seams: () => CITY.filter((r) => r.loop).map((r) => {
    bank(); const q = made.get(r.id)!, n = q.data.length / (q.ch ?? 1), x = q.data.slice(0, n), k = Math.round(0.006 * q.sr), y = new Float32Array(n * 2); y.set(x); y.set(x, n); const h = new Float32Array(y); eq(h, q.sr, 'hp', Math.min(3000, q.sr * 0.3)); eq(h, q.sr, 'hp', Math.min(3000, q.sr * 0.3));
    const e: number[] = []; for (let i = k; i + k < n; i += k) { let s = 0; for (let j = 0; j < k; j++) s += h[n + i + j - k] ** 2; e.push(10 * Math.log10(s / k + 1e-14)); } let s = 0; for (let j = 0; j < k; j++) s += h[n - (k >> 1) + j] ** 2; const seam = 10 * Math.log10(s / k + 1e-14); let d = 0; for (let i = 1; i < n; i++) d = Math.max(d, Math.abs(x[i] - x[i - 1]));
    return { id: r.id, sec: n / q.sr, seam, median: pct(e, 0.5), p99: pct(e, 0.99), step: Math.abs(x[0] - x[n - 1]), maxStep: d };
  }),
  /** Does anything come round? Correlation of the level pattern (12 bands, 10 a second) with itself for every lag from 2.5 s on. */
  async rounds(name: string, sec: number, beds: boolean) {
    const r = await scene(name, sec, { onlyBeds: beds }), x = mix(r), hop = 0.1, F: number[][] = [], N = 4096, fr = Math.floor(sec / hop) - 2;
    for (let i = 20; i < fr; i++) { const p = power(x, Math.round(i * hop * SR), N, N), v: number[] = []; for (let b = 0; b < 12; b++) { const f0 = 90 * Math.pow(1.45, b), f1 = f0 * 1.45; let s = 0; for (let j = Math.ceil(f0 / SR * N); j <= f1 / SR * N; j++) s += p[j]; v.push(10 * Math.log10(s + 1e-14)); } F.push(v); }
    for (let b = 0; b < 12; b++) { const m = F.reduce((s, v) => s + v[b], 0) / F.length, sd = Math.sqrt(F.reduce((s, v) => s + (v[b] - m) ** 2, 0) / F.length) + 1e-6; for (const v of F) v[b] = (v[b] - m) / sd; }
    const c: [number, number][] = []; for (let l = 25; l < F.length * 0.6; l++) { let s = 0; for (let i = 0; i + l < F.length; i++) for (let b = 0; b < 12; b++) s += F[i][b] * F[i + l][b]; c.push([l * hop, s / 12 / (F.length - l)]); }
    // a slow swell gives a broad hill round lag 0; only a narrow peak means something comes round
    const raw = c.map((q) => q[1]); for (let i = 0; i < c.length; i++) { let s = 0, n = 0; for (let j = i - 25; j <= i + 25; j++) if (j >= 0 && j < c.length && Math.abs(j - i) > 6) { s += raw[j]; n++; } c[i][1] = raw[i] - s / n; }
    c.sort((a, b) => b[1] - a[1]); return { top: c.slice(0, 5).map(([l, v]) => [+l.toFixed(1), +v.toFixed(3)]), noise: Math.sqrt(c.reduce((s, q) => s + q[1] ** 2, 0) / c.length) };
  },
  async cost(name: string, sec: number, low = false) { bank(); await scene(name, 5, { low }); const r = await scene(name, sec, { low, hz: 60, parts: true }); return { parts: r.parts, frames: r.ticks, avgMs: r.js / r.ticks, p99: r.p99, worst: r.top, voices: r.w.use.peak }; },
  /** The real worker, from a cold start: what each new sound costs it, and when everything is there with and without the city. */
  async build() {
    const go = (town: boolean) => new Promise<{ all: number; town: number; list: [string, number][] }>((ok) => { const b = new Bank(), t0 = performance.now(), ids = new Set(CITY.map((r) => r.id)); let last = t0, sum = 0; const l: [string, number][] = []; b.onAdd = (id) => { const t = performance.now(); if (ids.has(id)) { sum += t - last; l.push([id, t - last]); } last = t; if (b.ready === b.total) ok({ all: t - t0, town: sum, list: l.sort((x, y) => y[1] - x[1]).slice(0, 8) }); }; fill(b, town); });
    const o = []; for (let i = 0; i < 3; i++) o.push({ isle: Math.round((await go(false)).all), dhaka: await go(true) }); return o.map((q) => ({ isle: q.isle, dhaka: Math.round(q.dhaka.all), newSounds: Math.round(q.dhaka.town), worst: q.dhaka.list.map(([a, v]) => `${a} ${v.toFixed(0)}`).join(', ') }));
  },
  bytes: () => { bank(); let a = 0, c = 0; const ids = new Set(CITY.map((r) => r.id)); for (const [id, q] of made) { a += q.data.byteLength; if (ids.has(id)) c += q.data.byteLength; } return { all: a / 1048576, town: c / 1048576 }; },
  async wav(name: string, sec: number) { const r = await scene(name, sec), b = new Int16Array(r.L.length * 2); for (let i = 0; i < r.L.length; i++) { b[i * 2] = r.L[i] * 32767; b[i * 2 + 1] = r.R[i] * 32767; } let s = ''; const u = new Uint8Array(b.buffer); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); },
  sheet: (ids: string[]) => { bank(); return sheet(ids.map((id) => { const q = made.get(id)!; return { x: q.data.slice(0, q.data.length / (q.ch ?? 1)), sr: q.sr, label: id }; }), 4, 330, 220, 13); },
};
void rms; void loudness; void CAR_HALF; void trackU;
export type Api = typeof api;
(globalThis as unknown as { __city: Api }).__city = api;
