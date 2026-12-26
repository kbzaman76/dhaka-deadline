/**
 * Starts the crew that prepares the city while the page shows its menu: one worker for the ground and the closed buildings, one for the open
 * buildings, which then stays, and an artist for everything with pictures and letters. Results land in box.ts. What a worker cannot do lands
 * nowhere, and the page does it itself.
 */
import { MAP_NAME, setCity } from '../../shared/map';
import { CityGround, type GroundFields } from '../../shared/map/dhaka/ground';
import { CityFile, decodeCity } from '../../shared/map/snapshot';
import type { PropGeo } from '../../shared/map/structures/mesh';
import type { Quality } from '../quality';
import type { GunShape } from '../render/icon-paint';
import type { Base } from '../render/structures-data';
import { joinBase } from '../render/structures-join';
import type { Answer as BuildAnswer, Ask as BuildAsk } from '../render/structures-worker';
import type { Ask as ArtAsk } from './artist';
import { expect, put } from './box';
import { letters } from './letters';
import type { Answer, Ask } from './worker';

/** Pictures the artist cuts up. The page itself never needs them unless that fails. */
export const CUT = ['tex/struct-col.webp', 'tex/struct-msk.webp', 'tex/struct-light.webp', ...['up', 'gnd', 'mat'].flatMap((n) => [`tex/city-${n}.webp`, `tex/city-${n}-m.webp`]), 'tex/env-clouds.webp', 'tex/city-wear.webp'];
const gate = <T,>() => { let open!: (v: T) => void; const p = new Promise<T>((r) => { open = r; }); return { p, open }; };

export interface Crew {
  /** The map can be asked for: getMap() answers at once. */
  map: Promise<void>;
  /** The grids of the ground are in the box. */
  ground: Promise<void>;
  /** The closed buildings are in the box. */
  blocks: Promise<void>;
  /** The clouds and the wear of the ground, all the surroundings need, are in the box. false: not cut by the crew. */
  clouds: Promise<boolean>;
  /** The texture arrays are in the box. false: pictures have to be cut here. */
  sheets: Promise<boolean>;
  /** The open buildings and their light are in the box, or will have to be made here. */
  walls: Promise<void>;
  /** The models of props have arrived. */
  props(glb: Map<string, PropGeo>): void;
  /** The guns have arrived. */
  guns(g: GunShape[]): void;
}
export function startCrew(q: Quality, sun: { x: number; y: number; z: number }, city: Promise<Uint8Array<ArrayBuffer> | null>, wallWorker: () => Worker, step: (name: string) => void): Crew {
  const map = gate<void>(), ground = gate<void>(), blocks = gate<void>(), sheets = gate<boolean>(), walls = gate<void>(), glbs = gate<Map<string, PropGeo>>(), base = gate<Base | null>(), light = gate<void>(), clouds = gate<boolean>();

  // ---- the artist
  const late = new Map([['signs', gate<unknown>()], ['town signs', gate<unknown>()], ['icons', gate<unknown>()]]); for (const [k, g] of late) expect(k, g.p);
  const want = new Set(['surface', 'sheet mat', 'sheet up', 'sheet gnd', 'tex/env-clouds.webp', 'tex/city-wear.webp', ...(q.name === 'high' ? ['relief'] : [])]); let art: Worker | null = null, left = 3; // signs, town signs, icons
  const draw = (m: ArtAsk) => art?.postMessage(m), blind = () => { art?.terminate(); art = null; sheets.open(false); clouds.open(false); for (const g of late.values()) g.open(null); };
  try {
    art = new Worker(new URL('./artist.ts', import.meta.url), { type: 'module', name: MAP_NAME });
    art.onerror = (e) => { console.warn('artist:', e.message); blind(); };
    art.onmessage = (e: MessageEvent<Answer>) => {
      const { k, v } = e.data, g = late.get(k); step(k);
      if (g) g.open(v); else if (v !== null) put(k, v); else sheets.open(false);
      if (g) { if (!--left) { art?.terminate(); art = null; } } else { want.delete(k); if (v === null && k.startsWith('tex/')) clouds.open(false); if (!want.has('tex/env-clouds.webp') && !want.has('tex/city-wear.webp')) clouds.open(true); if (!want.size) sheets.open(true); }
    };
    draw({ t: 'go', q: q.name, origin: location.origin, letters: letters() });
  } catch (e) { console.warn('artist:', e); blind(); }

  // ---- ground and buildings
  void city.then((bytes) => {
    let a: Worker | null = null; const file = bytes && new CityFile(bytes);
    const done = () => { a?.terminate(); a = null; if (file) setCity(decodeCity(file)); map.open(); ground.open(); blocks.open(); };
    try {
      a = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: MAP_NAME });
      a.onmessage = (e: MessageEvent<Answer>) => {
        const { k, v } = e.data; step(k);
        if (k === 'ground') { if (file) setCity(decodeCity(file, CityGround.of(v as GroundFields))); map.open(); return; }
        put(k, v); if (k === 'grids') ground.open(); if (k === 'blocks') { blocks.open(); a?.terminate(); }
      };
      a.onerror = (e) => { console.warn('prep worker:', e.message); done(); };
      a.postMessage({ t: 'go', bytes, sun, q: q.name } satisfies Ask);
    } catch (e) { console.warn('prep worker:', e); done(); }
    try {
      const w = wallWorker(), help = wallWorker(), half = gate<Base>(), rest = gate<Base>(), fail = (e: ErrorEvent) => { console.warn('structures worker:', e.message); w.terminate(); help.terminate(); base.open(null); light.open(); };
      for (const [k, g] of [[w, half], [help, rest]] as const) { k.onerror = fail; k.onmessage = (e: MessageEvent<BuildAnswer>) => { const m = e.data; if (m.t === 'base') g.open(m.base); else if (m.t === 'baked') { if (m.light) put('light', m.light); step('light'); light.open(); } }; }
      const tell = (k: Worker, m: BuildAsk) => k.postMessage(m); tell(w, { t: 'city', bytes, sun: [sun.x, sun.y, sun.z], light: location.origin + '/tex/struct-light.webp' }); tell(help, { t: 'help', bytes });
      void rest.p.then(() => help.terminate());
      void Promise.all([half.p, rest.p]).then(([a, b]) => base.open(joinBase(a, b)));
      void glbs.p.then(async (glb) => {
        const c = { shadows: q.shadows, high: q.name === 'high' }; tell(help, { t: 'glb', glb, base: c }); tell(w, { t: 'glb', glb, base: c }); const b = await base.p; step('walls');
        if (b) { put('structures', { base: b, w, city: bytes, glb }); draw({ t: 'signs', signs: b.defs }); await light.p; } else blind();
        walls.open();
      });
    } catch (e) { console.warn('structures worker:', e); blind(); walls.open(); }
  }, () => {}); // a failed download is reported by whoever asked for it
  return { map: map.p, ground: ground.p, blocks: blocks.p, clouds: clouds.p, sheets: sheets.p, walls: walls.p, props: glbs.open, guns: (guns) => draw({ t: 'icons', guns }) };
}
