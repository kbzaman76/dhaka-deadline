/**
 * The first script of the page, kept small: it shows the menu, sends for everything else and starts the crew. The world (src/main.ts, with
 * three.js and all renderers) follows in a script of its own. Whoever presses PLAY before it is ready sees the loader and then drops in.
 */
import '../which-map';
import { MAP_NAME, getMap } from '../../shared/map';
import { SKINS } from '../../shared/skins';
import type { GameMap, UIApi, UIHandlers } from '../contracts';
import { QUALITY, guessQuality, type Quality, type QualityName } from '../quality';
import { structuresWorker } from '../render/structures-crew';
import { SUN } from '../render/sun';
import { createUI, setSkinNames } from '../ui/ui';
import { initViewport, view } from '../ui/viewport';
import { fetchCity } from './city';
import { CITY, SIZES } from './files';
import { FIRST, countBytes, grab } from './net';
import { startCrew, type Crew } from './start';

export interface Early {
  stage: HTMLElement; canvas: HTMLCanvasElement; ui: UIApi; q: Quality; quality: QualityName;
  /** Workers that prepare the city; null on the island. */
  crew: Crew | null;
  /** A piece of the work is done. */
  step(name: string): void;
  /** The game answers the interface from now on. Settings changed meanwhile are in ui.settings already. */
  answer(h: UIHandlers): void;
  /** The first picture of the world is on the canvas. */
  ready(): void;
}

const mark = (n: string) => { try { performance.mark(n); } catch { /* only for measuring */ } };
const stage = document.getElementById('stage')!, canvas = document.getElementById('gl') as HTMLCanvasElement, cover = document.getElementById('cover');
initViewport(stage);

// ---- the menu. Its map is drawn once the city has arrived; until then there is only the plan behind it
let handlers: UIHandlers | null = null, there: GameMap = { veg: [], parts: [], loot: [], city: { booths: [] } } as unknown as GameMap;
const late: GameMap = { get terrain() { return there.terrain; }, get city() { return there.city; }, get col() { return there.col; }, get parts() { return there.parts; }, get veg() { return there.veg; }, get loot() { return there.loot; } };
const waiting: (() => void)[] = [];
/** What is pressed before the game exists. Going in is done as soon as it can be; clicks and settings need no second hearing. */
const first = (k: keyof UIHandlers, a: unknown[]) => { if (k !== 'play' && k !== 'room') return; waiting.length = 0; waiting.push(() => (handlers![k] as (...q: unknown[]) => void)(...a)); ui.hold(); };
const relay = new Proxy({} as UIHandlers, { get: (_t, k: string) => (...a: unknown[]) => (handlers ? (handlers[k as keyof UIHandlers] as (...q: unknown[]) => void)(...a) : first(k as keyof UIHandlers, a)) });
if (MAP_NAME !== 'city' || !CITY.gz) there = getMap();
const ui = createUI(stage, late, relay);
setSkinNames(SKINS);

// ---- progress: seven tenths are bytes, the rest is work. It only ever grows
const STEPS: Record<string, number> = { code: 2, ground: 2, walls: 5, grids: 1, blocks: 1, light: 1, surface: 1, env: 3, structures: 1, game: 2, shaders: 5 }, all = Object.values(STEPS).reduce((n, v) => n + v, 0);
const total = SIZES.city ? FIRST.reduce((n, f) => n + (SIZES[f] ?? 0), SIZES.city) : 0; let bytes = 0, done = 0, shown = 0; const seen = new Set<string>();
const tell = () => { const b = total ? Math.min(1, bytes / total) : done / all; shown = Math.max(shown, Math.min(0.99, 0.02 + 0.68 * b + 0.29 * (done / all))); ui.loading(shown); };
const step = (n: string) => { mark('dd ' + n); if (seen.has(n) || !(n in STEPS)) return; seen.add(n); done += STEPS[n]; tell(); };
countBytes((n) => { bytes += n; tell(); });
ui.loading(0.02);
cover?.classList.add('menu'); mark('dd-menu');
// opening the graphics card takes a while: as soon as the menu is really on the screen (the splash of index.html was the first paint). three.js gets the same one for the same wishes (src/main.ts)
const open = () => { const d = Math.min(devicePixelRatio || 1, q.maxDpr); canvas.width = Math.floor(view.w * d); canvas.height = Math.floor(view.h * d); canvas.getContext('webgl2', { alpha: true, depth: true, stencil: false, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false }); };
let opened = false; const once = () => { if (!opened) { opened = true; open(); } };
requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(once, 30))); setTimeout(once, 400); // a page in the background gets no frames

// ---- everything else
const asked = new URLSearchParams(location.search).get('q') as QualityName | null, quality = asked || (ui.settings.quality === 'auto' ? guessQuality() : ui.settings.quality), q = QUALITY[quality] ?? QUALITY.mid;
const fail = (e: unknown) => { console.error(e); ui.loading(shown, 'failed'); };
let crew: Crew | null = null;
if (MAP_NAME === 'city') {
  const city = fetchCity((n) => { bytes += n; tell(); }); city.catch(fail);
  crew = startCrew(q, SUN, city, structuresWorker, step);
  void crew.map.then(() => { there = getMap(); ui.mapReady(); });
  for (const n of FIRST) void grab(n, n === FIRST[0]);
}
const early: Early = {
  stage, canvas, ui, q, quality, crew, step,
  answer(h) { handlers = h; },
  ready() {
    ui.loading(1); mark('dd-world'); dispatchEvent(new Event('dd-world'));
    if (cover) { cover.classList.add('gone'); setTimeout(() => cover.remove(), 700); }
    for (const f of waiting.splice(0)) f();
  },
};
import('../main').then((m) => { step('code'); return m.start(early); }).catch(fail);
