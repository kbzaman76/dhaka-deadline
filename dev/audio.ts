/** Sound board, plus the measuring functions tools/audio-check.mjs calls. */
import { createAudio } from '../src/audio/audio';
import { Bank, CITY, RECIPES, render, type Rendered } from '../src/audio/bank';
import { Engine } from '../src/audio/engine';
import { Music } from '../src/audio/music';
import { STEP_SURFS } from '../src/audio/foley';
import { eq, loudness } from '../src/audio/dsp';
import { WEAPONS, WEAPON_IDS } from '../shared/items';
import type { LoopName, Sfx } from '../src/contracts';

const auto = new URLSearchParams(location.search).has('check');
const t0 = performance.now();
const audio = auto ? null : createAudio();

// ---------------------------------------------------------------- board
const SFX: Sfx[] = ['dry', 'reloadStart', 'reloadEnd', 'swap', 'pickup', 'timePickup', 'buy', 'deny', 'click', 'open', 'hit', 'headshot', 'armorHit', 'kill', 'steal', 'hurt', 'death', 'land', 'jump', 'splash', 'explosion', 'smoke', 'nadeBounce', 'nadeThrow', 'heal', 'adren', 'pulse', 'crate', 'riftStart', 'airdrop', 'lowTime', 'spawn', 'whiz'];
const LOOPN: LoopName[] = ['ambient', 'wind', 'plane', 'rift', 'heartbeat'];
if (audio) {
  const ui = document.getElementById('ui')!, st = document.getElementById('s')!;
  let dist = 0, ang = 0; const lv: Partial<Record<LoopName, number>> = {};
  const pos = (): [number, number, number] => [Math.sin(ang) * dist, 1.4, -Math.cos(ang) * dist];
  const row = (t: string) => { const h = document.createElement('h2'); h.textContent = t; ui.append(h); const d = document.createElement('div'); ui.append(d); return d; };
  const btn = (d: HTMLElement, t: string, f: () => void) => { const b = document.createElement('button'); b.textContent = t; b.onpointerdown = () => { audio.unlock(); f(); }; d.append(b); return b; };
  const slide = (d: HTMLElement, t: string, a: number, b: number, v: number, f: (v: number) => void) => { const l = document.createElement('label'), i = document.createElement('input'); i.type = 'range'; i.min = `${a}`; i.max = `${b}`; i.step = 'any'; i.value = `${v}`; i.oninput = () => f(+i.value); l.append(t + ' ', i); d.append(l); };
  const p = row('Where (distance 0 = your own)'); slide(p, 'distance 0..300 m', 0, 300, 0, (v) => { dist = v; }); slide(p, 'bearing -180..180', -Math.PI, Math.PI, 0, (v) => { ang = v; });
  slide(p, 'master', 0, 1, 1, (v) => audio.setVolume(v, 0.7));
  const g = row('Guns: tap for one, hold for fire');
  for (const w of WEAPON_IDS) { let h = 0; const b = btn(g, WEAPONS[w].name, () => { const f = () => audio.shot(w, ...pos(), dist < 1); f(); h = window.setInterval(f, 60000 / WEAPONS[w].rpm); }); const up = () => clearInterval(h); b.onpointerup = up; b.onpointerleave = up; }
  btn(g, '25 guns, 6 s', () => { for (let i = 0; i < 25; i++) { const w = WEAPON_IDS[i % 7], a = i * 2.4, d = 8 + i * 9; let n = 0; const h = window.setInterval(() => { audio.shot(w, Math.sin(a) * d, 1, Math.cos(a) * d, i === 0); if (++n * 60 / WEAPONS[w].rpm > 6) clearInterval(h); }, 60000 / WEAPONS[w].rpm); } });
  const f = row('Feet: tap for one, hold to run');
  for (const s of STEP_SURFS) { let h = 0; const b = btn(f, s, () => { const k = () => audio.step(s, ...pos(), 1, dist < 1); k(); h = window.setInterval(k, 330); }); const up = () => clearInterval(h); b.onpointerup = up; b.onpointerleave = up; }
  const e = row('Effects'); for (const n of SFX) btn(e, n, () => { const [x, y, z] = pos(); audio.play(n, dist < 1 ? undefined : { x, y, z }); });
  const l = row('Loops'); for (const n of LOOPN) slide(l, n, 0, 1, 0, (v) => { audio.unlock(); lv[n] = v; });
  const m = row('Music'); for (const k of ['menu', 'game', 'off'] as const) btn(m, k, () => audio.music(k));
  const tick = () => {
    audio.listener(0, 1.6, 0, 0);
    for (const n of LOOPN) if (lv[n] !== undefined) { const [x, y, z] = pos(); if (n === 'plane' || n === 'rift') audio.loop(n, lv[n]!, x, y + (n === 'plane' ? 60 : 0), z); else audio.loop(n, lv[n]!); }
    const b = audio.debug.bank, en = audio.debug.engine;
    st.textContent = `buffers ${b.ready}/${b.total}  ${(b.bytes / 1048576).toFixed(1)} MB  voices ${en?.active ?? 0} (peak ${en?.peakVoices ?? 0})  reduction ${(en?.comp.reduction ?? 0).toFixed(1)} dB`;
    requestAnimationFrame(tick);
  };
  tick();
}

// ---------------------------------------------------------------- measuring
const made = new Map<string, Rendered>(), cost = new Map<string, number>();
const get = (id: string) => { let r = made.get(id); if (!r) { const t = performance.now(); r = render([...RECIPES, ...CITY].find((x) => x.id === id)!); cost.set(id, performance.now() - t); made.set(id, r); } return r; };

function fft(re: Float32Array, im: Float32Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let l = 2; l <= n; l <<= 1) {
    const h = l >> 1, a = -2 * Math.PI / l;
    for (let k = 0; k < h; k++) { const c = Math.cos(a * k), s = Math.sin(a * k); for (let i = k; i < n; i += l) { const j = i + h, xr = re[j] * c - im[j] * s, xi = re[j] * s + im[j] * c; re[j] = re[i] - xr; im[j] = im[i] - xi; re[i] += xr; im[i] += xi; } }
  }
}
export function power(x: Float32Array, at: number, len: number, size: number): Float32Array {
  const re = new Float32Array(size), im = new Float32Array(size);
  for (let i = 0; i < len && i < size; i++) re[i] = (x[at + i] ?? 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / len));
  fft(re, im); const p = new Float32Array(size / 2); for (let i = 0; i < p.length; i++) p[i] = re[i] * re[i] + im[i] * im[i]; return p;
}
function centroid(x: Float32Array, sr: number, a: number, b: number): number {
  const i0 = Math.round(a * sr), len = Math.round((b - a) * sr); if (i0 + len > x.length) return 0;
  const size = Math.max(1024, 1 << Math.ceil(Math.log2(len))), p = power(x, i0, len, size); let n = 0, d = 0;
  for (let i = 1; i < p.length; i++) { const m = Math.sqrt(p[i]); n += m * i * sr / size; d += m; } return d ? n / d : 0;
}
export interface Metric { id: string; ms: number; sec: number; peak: number; lufs: number; trim: number; out: number; phone: number; attack: number; t20: number; t60: number; c: number[]; low: number; mid: number; high: number; dc: number; clip: number }
function measure(id: string): Metric {
  const r = get(id), x = r.data, sr = r.sr; let pk = 0, pi = 0, dc = 0, clip = 0;
  for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]); if (a > pk) { pk = a; pi = i; } dc += x[i]; if (a >= 0.999 || a !== a) clip++; }
  let on = 0; while (on < x.length && Math.abs(x[on]) < pk * 0.01) on++;
  { const k = Math.round(sr / 1000); let s = 0, m = 0; for (let i = 0; i < x.length; i++) { s += x[i] ** 2; if (i >= k) s -= x[i - k] ** 2; if (s > m) m = s; } s = 0; for (let i = 0; i < x.length; i++) { s += x[i] ** 2; if (i >= k) s -= x[i - k] ** 2; if (s >= m * 0.5) { pi = i; break; } } } // when a 1 ms level meter first comes within 3 dB of its maximum
  const w = Math.round(0.005 * sr), env: number[] = []; for (let i = 0; i + w <= x.length; i += w) { let s = 0; for (let k = 0; k < w; k++) s += x[i + k] ** 2; env.push(Math.sqrt(s / w)); }
  const em = Math.max(...env), last = (g: number) => { let k = env.length - 1; while (k > 0 && env[k] < em * g) k--; return (k + 1) * 0.005; };
  const band = (lo: number, hi: number) => { const b = new Float32Array(x); if (lo) { eq(b, sr, 'hp', lo, 0.54); eq(b, sr, 'hp', lo, 1.31); } if (hi) { eq(b, sr, 'lp', hi, 0.54); eq(b, sr, 'lp', hi, 1.31); } let s = 0; for (const v of b) s += v * v; return s; };
  const l = band(0, 250), m = band(250, 2000), h = band(2000, 0), T = l + m + h, L = loudness(x, sr);
  return { id, ms: cost.get(id) ?? 0, sec: x.length / sr, peak: pk, lufs: L, trim: 20 * Math.log10(r.trim), out: L + 20 * Math.log10(r.trim), phone: loudness(x, sr, 0.1, 350) + 20 * Math.log10(r.trim), attack: (pi - on) / sr * 1000, t20: last(0.1), t60: last(0.001),
    c: [centroid(x, sr, 0, 0.01), centroid(x, sr, 0.02, 0.05), centroid(x, sr, 0.1, 0.15), centroid(x, sr, 0.3, 0.4)], low: l / T * 100, mid: m / T * 100, high: h / T * 100, dc: dc / x.length, clip };
}

const heat = (v: number) => { const s = [[8, 10, 24], [52, 24, 96], [150, 42, 98], [228, 98, 42], [252, 190, 62], [255, 252, 214]], k = Math.max(0, Math.min(0.9999, v)) * 5, i = k | 0, f = k - i; return s[i].map((a, j) => a + (s[i + 1][j] - a) * f); };
/** Waveform over a log-frequency spectrogram (40 Hz to 20 kHz, 80 dB range). */
function draw(g: CanvasRenderingContext2D, X: number, Y: number, W: number, H: number, x: Float32Array, sr: number, label: string, maxSec = 9): void {
  const n = Math.min(x.length, maxSec * sr), wh = 46, sh = H - wh - 16, im = g.createImageData(W, sh), N = 1024; let mx = 1e-9; const cols: Float32Array[] = [];
  const win = Math.min(N, Math.max(256, Math.round(n / W * 2.5) & ~7));
  for (let c = 0; c < W; c++) { const p = power(x, Math.max(0, Math.round(c / W * n) - win / 8), win, N); cols.push(p); for (const v of p) if (v > mx) mx = v; }
  for (let y = 0; y < sh; y++) { const f = 40 * Math.pow(500, 1 - y / sh), b = f / sr * N, i = Math.floor(b), fr = b - i;
    for (let c = 0; c < W; c++) { const p = cols[c], v = i + 1 < p.length ? p[i] * (1 - fr) + p[i + 1] * fr : 0, k = heat(1 + 10 * Math.log10(v / mx + 1e-12) / 80), o = (y * W + c) * 4; im.data[o] = k[0]; im.data[o + 1] = k[1]; im.data[o + 2] = k[2]; im.data[o + 3] = 255; } }
  g.putImageData(im, X, Y + wh + 16);
  g.fillStyle = '#18211f'; g.fillRect(X, Y, W, wh + 16); g.fillStyle = '#7fe0b0';
  for (let c = 0; c < W; c++) { let a = 0, b = 0; for (let i = Math.floor(c / W * n); i < Math.floor((c + 1) / W * n); i++) { if (x[i] < a) a = x[i]; if (x[i] > b) b = x[i]; } g.fillRect(X + c, Y + 16 + wh / 2 - b * wh / 2, 1, Math.max(1, (b - a) * wh / 2)); }
  g.fillStyle = '#fff'; g.font = '12px sans-serif'; g.fillText(`${label}  ${(n / sr).toFixed(2)} s`, X + 4, Y + 12);
  g.fillStyle = 'rgba(255,255,255,.55)'; g.font = '9px sans-serif'; for (const f of [100, 1000, 10000]) { const y = Y + wh + 16 + sh * (1 - Math.log(f / 40) / Math.log(500)); g.fillRect(X, y, 5, 1); g.fillText(f >= 1000 ? f / 1000 + 'k' : `${f}`, X + 7, y + 3); }
}
export function sheet(items: { x: Float32Array; sr: number; label: string }[], cols = 4, W = 330, H = 250, sec?: number): string {
  const cv = document.createElement('canvas'); cv.width = cols * (W + 6); cv.height = Math.ceil(items.length / cols) * (H + 6); const g = cv.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height);
  items.forEach((it, i) => draw(g, (i % cols) * (W + 6), Math.floor(i / cols) * (H + 6), W, H, it.x, it.sr, it.label, sec)); return cv.toDataURL('image/png');
}

// ---- whole-graph tests on an offline context ----
let full: Bank | null = null;
const bank = () => { if (!full) { full = new Bank(); for (const r of RECIPES) full.put(get(r.id)); } return full; };
let seed = 7; const rand = () => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 4294967296; };
type Ev = [t: number, f: (e: Engine) => void];
async function graph(sec: number, evs: Ev[], o: { touch?: boolean; mus?: 'menu' | 'game'; every?: (e: Engine, t: number) => void; switchAt?: [number, 'menu' | 'game' | 'off'] } = {}) {
  const sr = 48000, ctx = new OfflineAudioContext(2, sec * sr, sr), e = new Engine(ctx, bank(), { touch: o.touch, rand }), m = new Music(ctx, e.musicOut, bank());
  e.listener(0, 1.6, 0, 0); if (o.mus) m.set(o.mus); e.setVolume(1, 0.7);
  const at = new Map<number, ((e: Engine) => void)[]>(), q = (t: number) => Math.max(0, Math.round(t * sr / 128)) * 128 / sr, put = (t: number, f: (e: Engine) => void) => { const k = q(t); if (k < sec) (at.get(k) ?? at.set(k, []).get(k)!).push(f); };
  for (const [t, f] of evs) put(t, f);
  if (o.every) for (let t = 0; t < sec; t += 1 / 60) put(t, (en) => o.every!(en, ctx.currentTime));
  if (o.mus) for (let t = 0; t < sec; t += 0.1) put(t, () => m.update()); if (o.switchAt) put(o.switchAt[0], () => m.set(o.switchAt![1]));
  let js = 0; const run = (l: ((e: Engine) => void)[]) => { const a = performance.now(); for (const f of l) f(e); js += performance.now() - a; };
  for (const [t, l] of at) if (t > 0) ctx.suspend(t).then(() => { run(l); ctx.resume(); }); else run(l);
  const a = performance.now(), b = await ctx.startRendering(), ms = performance.now() - a;
  const L = b.getChannelData(0), R = b.getChannelData(1); let pk = 0, clip = 0; for (const c of [L, R]) for (const v of c) { const k = Math.abs(v); if (k > pk) pk = k; if (k >= 0.999) clip++; }
  return { L, R, sr, pk, clip, ms, js, calls: evs.length, e };
}
export const rms = (x: Float32Array, sr: number, a: number, b: number) => { let s = 0; const i0 = Math.round(a * sr), i1 = Math.min(x.length, Math.round(b * sr)); for (let i = i0; i < i1; i++) s += x[i] * x[i]; return 10 * Math.log10(s / (i1 - i0) + 1e-12); };
const battle = (sec: number, n: number): Ev[] => { const ev: Ev[] = []; for (let i = 0; i < n; i++) { const w = WEAPON_IDS[i % 7], a = rand() * 6.28, d = 6 + rand() * 160, x = Math.sin(a) * d, z = Math.cos(a) * d; for (let t = rand() * 0.4; t < sec; t += 60 / WEAPONS[w].rpm) if ((t + i * 0.37) % 1.6 < 1.1) ev.push([t, (e) => e.shot(w, x, 1, z, i === 0)]); } for (let t = 0.5; t < sec; t += 1.7) ev.push([t, (e) => e.play('explosion', { x: 12, y: 0, z: 9 })]); return ev; };

const api = {
  ids: [...RECIPES, ...CITY].map((r) => r.id),
  metrics: (ids: string[]) => ids.map(measure),
  sheet: (ids: string[], cols?: number, W?: number, H?: number, sec?: number) => sheet(ids.map((id) => { const r = get(id); return { x: r.data, sr: r.sr, label: id }; }), cols, W, H, sec),
  /** Fundamental of a string sample, in cents from where it should be. */
  pitch: () => ([['m_dot', 146.83], ['m_dotA', 220], ['m_ek', 146.83]] as const).map(([id, f]) => {
    const r = get(id), N = 65536, p = power(r.data, Math.round(0.15 * r.sr), Math.round(1.5 * r.sr), N), b = f * N / r.sr; let k = Math.round(b * 0.94); for (let i = k; i < b * 1.06; i++) if (p[i] > p[k]) k = i;
    const [a, c, d] = [p[k - 1], p[k], p[k + 1]].map(Math.log), x = k + 0.5 * (a - d) / (a - 2 * c + d); return [id, 1200 * Math.log2(x / b)] as const; }),
  /** Are the guns different animals? Nearest other gun against the spread between a gun's own variants, on 20 log bands at 4 moments. */
  distinct() {
    const vec = (id: string) => { const { data: x, sr } = get(id), v: number[] = []; for (const [a, b] of [[0, 0.012], [0.012, 0.04], [0.04, 0.09], [0.09, 0.18]]) { const p = power(x, Math.round(a * sr), Math.round((b - a) * sr), 16384); for (let k = 0; k < 20; k++) { const f0 = 50 * Math.pow(240, k / 20), f1 = 50 * Math.pow(240, (k + 1) / 20); let s = 0; for (let i = Math.floor(f0 / sr * 16384); i <= f1 / sr * 16384; i++) s += p[i]; v.push(Math.max(-70, 10 * Math.log10(s + 1e-12))); } } const m = Math.max(...v); return v.map((q) => Math.max(-60, q - m)); };
    const all = WEAPON_IDS.map((w) => [0, 1, 2, 3].map((k) => vec(`g${w}b${k}`))), D = (a: number[], b: number[]) => Math.sqrt(a.reduce((s, q, i) => s + (q - b[i]) ** 2, 0) / a.length), mean = (a: number[][]) => a[0].map((_, i) => a.reduce((s, q) => s + q[i], 0) / a.length), c = all.map(mean);
    return WEAPON_IDS.map((w, i) => { let near = 0, d = 1e9; c.forEach((q, j) => { const e = D(c[i], q); if (j !== i && e < d) { d = e; near = j; } }); return { gun: WEAPONS[w].name, own: all[i].reduce((s, q) => s + D(q, c[i]), 0) / 4, nearest: WEAPONS[WEAPON_IDS[near]].name, away: d }; });
  },
  zoom: (ids: string[], ms: number) => sheet(ids.map((id) => { const r = get(id); return { x: r.data.slice(0, Math.round(ms * r.sr / 1000)), sr: r.sr, label: id }; }), 3, 440, 260),
  memory: () => bank().bytes / 1048576,
  groups: () => { const o: Record<string, number> = {}; for (const r of RECIPES) { const k = /^g\d/.test(r.id) ? 'gun ' + r.id[2] : /^[sml]_/.test(r.id) ? r.id[0] + '_' : 'fx'; o[k] = (o[k] ?? 0) + get(r.id).data.byteLength / 1048576; } return o; },
  async mix() {
    const r = await graph(8, battle(8, 25)), s = await graph(4, [[0.2, (e) => e.shot(6, 0, 0, 0, true)], [2.2, (e) => { for (const n of SFX) e.play(n); }]]), M = new Float32Array(r.L.length); for (let i = 0; i < M.length; i++) M[i] = (r.L[i] + r.R[i]) / 2;
    return { peak: r.pk, clip: r.clip, avg: rms(M, r.sr, 0.5, 8), voices: r.e.peakVoices, dropped: r.e.dropped, played: r.e.played, everythingPeak: s.pk, everythingClip: s.clip, png: sheet([{ x: M, sr: r.sr, label: '25 guns + explosions, master out' }], 1, 1100, 300) };
  },
  /** One gun or sound through the master, as the player hears it. */
  async heard() {
    const out: Record<string, number[]> = {};
    for (const w of WEAPON_IDS) { const row: number[] = []; for (const d of [0, 15, 60, 150, 300]) { const r = await graph(3, [[0.05, (e) => e.shot(w, 0, 1.6, -d, d === 0)]]); row.push(loudness(r.L, r.sr) + 3); } out[WEAPONS[w].name] = row; }
    return out;
  },
  async rapid() {
    const items = []; const seqs = [2, 4, 7, 1, 5, 3, 6].map((w) => [w, 0] as const).concat([[4, 70], [2, 120]] as never);
    for (const [w, d] of seqs) { const ev: Ev[] = []; for (let t = 0.05, k = 0; t < (w === 6 ? 2.6 : 1.3) && k < 40; t += 60 / WEAPONS[w].rpm, k++) ev.push([t, (e) => e.shot(w, 0, 1.6, -d, d === 0)]); const r = await graph(w === 6 ? 4 : 2.2, ev); items.push({ x: r.L, sr: r.sr, label: `${WEAPONS[w].name} ${d ? d + ' m' : 'own'}, ${r.e.peakVoices} voices` }); }
    return sheet(items, 3, 440, 250);
  },
  async spatial() {
    const out: Record<string, unknown> = {};
    for (const [n, f] of [['rifle 20 m', (e: Engine, x: number, z: number) => e.shot(4, x * 20, 1.6, z * 20, false)], ['step 10 m', (e: Engine, x: number, z: number) => e.step('concrete', x * 10, 0, z * 10, 1, false)]] as const)
      for (const [k, x, z] of [['front', 0, -1], ['back', 0, 1], ['left', -1, 0], ['right', 1, 0], ['front-right', 0.7, -0.7], ['back-right', 0.7, 0.7]] as const) { const r = await graph(1, [[0.01, (e) => f(e, x, z)]]), M = r.L.map((v, i) => v + r.R[i]); let i0 = 0; while (i0 < M.length && Math.abs(M[i0]) < 1e-5) i0++; const a = i0 / r.sr; out[`${n} ${k}`] = { L: +rms(r.L, r.sr, a, a + 0.15).toFixed(1), R: +rms(r.R, r.sr, a, a + 0.15).toFixed(1), centroid: Math.round(centroid(M, r.sr, a, a + 0.06)), arrives: Math.round(a * 1000) }; }
    return out;
  },
  async cpu() {
    const idle = await graph(8, []), idleT = await graph(8, [], { touch: true }), pc = await graph(8, battle(8, 40), { every: (e) => { e.listener(0, 1.6, 0, 0); e.loop('ambient', 1); e.loop('rift', 1, 20, 0, 20); }, mus: 'menu' }), ph = await graph(8, battle(8, 40), { touch: true, every: (e) => { e.listener(0, 1.6, 0, 0); e.loop('ambient', 1); } });
    return { idlePct: idle.ms / 80, idleTouchPct: idleT.ms / 80, desktopPct: pc.ms / 80, phonePct: ph.ms / 80, desktopVoices: pc.e.peakVoices, phoneVoices: ph.e.peakVoices, jsMsPerSec: pc.js / 8 };
  },
  async duck() {
    const r = await graph(7, [[3, (e) => e.play('explosion', { x: 5, y: 0, z: 5, vol: 0.0001 })]], { every: (e) => { e.loop('wind', 0.7); } }); // explosion itself silenced: only its effect on the bed is left
    return { before: rms(r.L, r.sr, 2, 2.9), during: rms(r.L, r.sr, 3.15, 3.5), after: rms(r.L, r.sr, 6, 6.9) };
  },
  async beds() {
    const a = await graph(16, [], { every: (e) => e.loop('ambient', 1) }), m = await graph(40, [], { mus: 'menu' }), g = await graph(40, [], { mus: 'game' }), x = await graph(12, [], { mus: 'menu', switchAt: [6, 'game'] });
    const lv = (r: { L: Float32Array; sr: number }, s: number, e: number) => rms(r.L, r.sr, s, e);
    return { ambient: lv(a, 5, 15), menu: lv(m, 10, 38), menuPeak: m.pk, game: lv(g, 8, 38), png: sheet([{ x: a.L, sr: a.sr, label: 'ambient' }, { x: m.L, sr: m.sr, label: 'menu theme 40 s' }, { x: g.L, sr: g.sr, label: 'game bed 40 s' }, { x: x.L, sr: x.sr, label: 'menu -> game at 6 s' }], 2, 640, 280, 40) };
  },
  /** Real start: time until the first gun, all guns, everything; longest main-thread task meanwhile. */
  async startup() {
    const a = performance.now(); let long = 0, prev = a, run = true; const f = () => { const n = performance.now(); long = Math.max(long, n - prev); prev = n; if (run) ch.port2.postMessage(0); }, ch = new MessageChannel(); ch.port1.onmessage = f; f();
    const c0 = performance.now(), au = createAudio(), create = performance.now() - c0, b = au.debug.bank, marks: Record<string, number> = {};
    await new Promise<void>((ok) => { b.onAdd = (id) => { if (id === 'g1b0') marks.firstGun = performance.now() - a; if (id === 'g6b1') marks.guns = performance.now() - a; if (id === 'm_ek') marks.menu = performance.now() - a; if (b.ready === b.total) ok(); }; }); run = false;
    return { create, ...marks, all: performance.now() - a, longestGap: long };
  },
  cost: () => [...cost].sort((a, b) => b[1] - a[1]).slice(0, 12), total: () => [...cost.values()].reduce((a, b) => a + b, 0),
};
export type Api = typeof api;
(globalThis as unknown as { __audio: Api; __loaded: number }).__audio = api;
(globalThis as unknown as { __loaded: number }).__loaded = performance.now() - t0;
