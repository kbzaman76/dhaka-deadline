/** Catalogue of every buffer: how to make it, at what rate, how loud it should land. Rendered in a worker, guns first. */
import { eq, loudness, normalize, peak, type Buf } from './dsp';
import { gunAction, gunBody, gunFar, gunTail } from './guns';
import * as F from './foley';
import * as T from './timefx';
import * as B from './beds';
import * as C from './city-bank';
import * as M from './metro-bank';

export interface Recipe { id: string; sr: number; lufs: number; make: (sr: number) => Buf; loop?: boolean; /** 2: make() returns left then right in one buffer */ ch?: 2 }
export interface Rendered { id: string; sr: number; trim: number; data: Buf; ch?: 2 }

const HI = 48000, MD = 32000, LO = 24000, XL = 16000;
export const BODY_N = 4, TAIL_N = 2, FAR_N = 3, STEP_N = 4;
/** Target loudness of each gun held in your own hands: loudest 100 ms, LUFS. */
export const GUN_LUFS = [0, -16.5, -17.5, -12.2, -14, -13.5, -9.5, -13];
/** How far the outdoor echo sits below the shot. The long guns ring the valley. */
const TAIL_DB = [0, 11, 11, 11, 11, 10, 8.5, 11];

const list: Recipe[] = [];
const put = (id: string, sr: number, lufs: number, mk: (sr: number) => Buf, loop?: boolean) => list.push({ id, sr, lufs, make: mk, loop });
const many = (id: string, n: number, sr: number, lufs: number, mk: (v: number, sr: number) => Buf) => { for (let v = 0; v < n; v++) put(id + v, sr, lufs, (s) => mk(v, s)); };

// order of this file = order of rendering
put('click', HI, -28, T.click); put('open', HI, -28, T.open);
const ORDER = [1, 4, 2, 3, 7, 5, 6];
const body = (w: number, v: number) => put(`g${w}b${v}`, HI, GUN_LUFS[w], (s) => gunBody(w, v, s));
for (const w of ORDER) body(w, 0);
for (const w of ORDER) body(w, 1);
many('hit', 2, HI, -21.5, T.hit); put('headshot', HI, -16.5, T.headshot);
for (const w of ORDER) put(`g${w}t0`, MD, GUN_LUFS[w] - TAIL_DB[w], (s) => gunTail(w, 0, s));
for (const s of F.STEP_SURFS) put(`s_${s}0`, MD, -26, (r) => F.step(s, 0, r));
put('dry', HI, -26, F.dry); put('reloadStart', MD, -25, F.reloadStart); put('reloadEnd', HI, -22.5, F.reloadEnd); put('swap', MD, -26, F.swap);
put('g3a', HI, -21.5, (s) => gunAction(3, s)); put('g6a', HI, -21.5, (s) => gunAction(6, s));
// the menu theme
put('m_tick', MD, -30, (s) => B.clockTick(false, s)); put('m_tock', MD, -30, (s) => B.clockTick(true, s));
put('m_dot', MD, -24, (s) => B.dotara(146.83, s, 161)); put('m_dotA', MD, -24, (s) => B.dotara(220, s, 162)); put('m_drone', XL, -30.5, B.drone, true);
put('m_bass', XL, -26, B.bassPulse); put('m_drum', XL, -23, B.drum); put('m_ek', MD, -24, (s) => B.ektara(146.83, s));
for (const w of ORDER) for (let v = 0; v < FAR_N - 1; v++) put(`g${w}f${v}`, LO, GUN_LUFS[w], (s) => gunFar(w, v, s));
many('explosion', 2, MD, -8, (v, s) => F.explosion(v, s, false)); put('explosionFar0', LO, -11, (s) => F.explosion(0, s, true));
put('kill', MD, -17.5, T.kill); put('steal', MD, -16.5, T.steal); many('hurt', 2, MD, -18, F.hurt); put('death', MD, -16.5, T.death);
many('armorHit', 2, HI, -21, F.armorHit); many('whiz', 3, HI, -22, F.whiz); put('lowTime', HI, -23, T.lowTime);
for (const w of ORDER) { body(w, 2); body(w, 3); }
for (let v = 1; v < STEP_N; v++) for (const s of F.STEP_SURFS) put(`s_${s}${v}`, MD, -26, (r) => F.step(s, v, r));
many('land', 2, MD, -22, F.land); many('jump', 2, MD, -30, F.jump); many('splash', 2, MD, -20, F.splash);
put('pickup', MD, -25, F.pickup); put('timePickup', MD, -23, T.timePickup); put('buy', HI, -21.5, T.buy); put('deny', MD, -24, T.deny);
put('heal', MD, -25, T.heal); put('adren', MD, -20, T.adren); put('pulse', MD, -21, T.pulse); put('crate', MD, -21, F.crate); put('spawn', MD, -20, T.spawn);
put('smoke', MD, -21, F.smoke); many('nadeBounce', 2, HI, -22, F.nadeBounce); put('nadeThrow', HI, -24, F.nadeThrow);
put('l_wind', LO, -20, B.windRush, true); put('l_plane', XL, -17, B.plane, true); put('l_amb', XL, -38, B.ambWind, true); put('l_water', LO, -38, B.ambWater, true); put('l_crick', LO, -39.5, B.ambCrickets, true);
put('l_heart', XL, -21, B.heartbeat, true); put('l_rift', LO, -20, B.rift, true);
put('riftStart', LO, -16, T.riftStart); put('airdrop', MD, -20, T.airdrop); many('bird', 3, LO, -42, B.bird);
for (const w of ORDER) { put(`g${w}t1`, MD, GUN_LUFS[w] - TAIL_DB[w], (s) => gunTail(w, 1, s)); put(`g${w}f2`, LO, GUN_LUFS[w], (s) => gunFar(w, 2, s)); }
put('explosionFar1', LO, -11, (s) => F.explosion(1, s, true));

// ---- Dhaka. Loudness here is what a sound may reach at its nearest; src/audio/city.ts and metro.ts turn it down from there
const main = list.splice(0);
const pair = (id: string, sr: number, lufs: number, mk: (sr: number) => Buf) => list.push({ id, sr, lufs, make: mk, loop: true, ch: 2 });
const TN = 12000;
pair('l_chum', TN, -47, C.hum_); pair('l_croad', XL, -46, C.road); put('l_troll', XL, -27, M.roll, true); put('l_twhine', LO, -33, M.whine, true); put('t_warn', XL, -18, (s) => M.trainHorn(1.7, s)); put('t_horn', XL, -24, (s) => M.trainHorn(0.62, s));
C.HORNS.forEach((mk, i) => put('c_horn' + i, LO, -22, mk)); many('c_crow', 4, LO, -28, C.crow); pair('l_cleaf', LO, -47, C.leaves); pair('l_croom', TN, -50, C.indoor); many('c_bell', 3, MD, -26, C.bell); many('c_pass', 2, TN, -24, C.pass);
put('l_ctalk', TN, -38, C.murmur, true); many('c_clink', 3, MD, -34, C.clink); put('l_cbus', TN, -34, C.idle, true); put('l_clake', XL, -42, C.lake, true);
put('t_arrive', LO, -27, M.arrive); put('t_chime', LO, -27, M.chime); put('t_beep', LO, -31, M.beeps); many('c_kite', 1, XL, -30, C.kite); many('c_myna', 2, LO, -31, C.myna); many('c_spar', 2, LO, -33, C.sparrow);
const town = list.splice(0), ISLE = new Set(['l_amb', 'l_water', 'l_crick']);

export { FAN } from './city-bank';
export const RECIPES: readonly Recipe[] = main;
export const CITY: readonly Recipe[] = town;
/** What this map needs, in the order it is needed. Dhaka has no sea and no cricket night; its own sounds come before the last gun variants. */
export function recipes(city: boolean): readonly Recipe[] {
  if (!city) return main;
  const k = main.findIndex((r) => r.id === 'g1t1'); return [...main.slice(0, k), ...town, ...main.slice(k)].filter((r) => !ISLE.has(r.id));
}
export function render(r: Recipe): Rendered {
  const data = r.make(r.sr);
  if (!r.loop) eq(data, r.sr, 'hp', 24, 0.6); // no DC, no wasted headroom
  if (peak(data) > 0.97) normalize(data, 0.97);
  return { id: r.id, sr: r.sr, data, ch: r.ch, trim: Math.pow(10, (r.lufs - loudness(data, r.sr)) / 20) };
}

export interface Sound { buf: AudioBuffer; trim: number; loop: boolean }
export class Bank {
  private map = new Map<string, Sound>();
  bytes = 0; ready = 0; total = main.length;
  onAdd: ((id: string) => void) | null = null;
  get(id: string): Sound | undefined { return this.map.get(id); }
  put(r: Rendered): void {
    const n = r.data.length / (r.ch ?? 1), buf = new AudioBuffer({ length: n, sampleRate: r.sr, numberOfChannels: r.ch ?? 1 });
    for (let c = 0; c < buf.numberOfChannels; c++) buf.copyToChannel(r.data.subarray(c * n, c * n + n), c);
    this.map.set(r.id, { buf, trim: r.trim, loop: r.id.startsWith('l_') || r.id === 'm_drone' });
    this.bytes += r.data.byteLength; this.ready++; this.onAdd?.(r.id);
  }
}

/** Fills the bank from a worker. Without one, renders a single sound per idle slot on this thread. */
export function fill(bank: Bank, city = false): void {
  const list = recipes(city); bank.total = list.length;
  let next = 0, w: Worker | null = null;
  const idle = (globalThis as { requestIdleCallback?: (f: () => void, o?: { timeout: number }) => void }).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 24));
  const local = () => { while (next < list.length && bank.get(list[next].id)) next++; if (next >= list.length) return; bank.put(render(list[next++])); idle(local, { timeout: 200 }); };
  const fallback = () => { w?.terminate(); w = null; idle(local); };
  try {
    w = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: city ? 'kaal-audio-city' : 'kaal-audio' });
    w.onmessage = (e: MessageEvent<Rendered | 'done'>) => { if (e.data === 'done') { w?.terminate(); w = null; } else bank.put(e.data); };
    w.onerror = (e) => { e.preventDefault(); fallback(); };
  } catch { fallback(); }
}
