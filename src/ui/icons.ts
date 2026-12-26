/** Icons: one flat, angular glyph set drawn for this HUD, plus side-on gun silhouettes. Rendered icons can replace them. */
import { svg } from './dom';

/** 24x24 glyphs. f = filled path, s = stroked path (2 px, square). */
const G: Record<string, { f?: string; s?: string; w?: number }> = {
  kill: { f: 'M12 2 5 5v7l3 3v3h8v-3l3-3V5zM7.5 8.5h3.2v3H8.6zm9 0h-3.2v3h2.1zM12 12.2l1.2 2.3h-2.4zM8 19.5h2V22H8zm3 0h2V22h-2zm3 0h2V22h-2z' },
  install: { s: 'M12 2.500v12M6.800 9.800 12 15l5.200-5.200M3.500 15v6h17v-6', w: 2.4 },
  share: { s: 'M12 15V3M7.800 6.800 12 2.600l4.200 4.200M8 10H5v11.500h14V10h-3', w: 2 },
  plus: { s: 'M4 4h16v16H4zM12 8v8M8 12h8', w: 2 },
  home: { f: 'M12 2.500 22 11l-1.600 1.800L19 11.600V21h-5.500v-6h-3v6H5v-9.400l-1.400 1.200L2 11z' },
  dots: { f: 'M10 3h4v4h-4zM10 10h4v4h-4zM10 17h4v4h-4z' },
  out: { s: 'M10 4H4v16h16v-6M14 3.500h6.500V10M20 4l-9.500 9.500', w: 2.2 },
  person: { f: 'M12 2.5 15.2 5v3.6L12 11 8.8 8.6V5zM5 21v-5.2L8.4 12h7.2l3.4 3.8V21z' },
  users: { f: 'M9 4l2.6 2v3L9 11 6.4 9V6zM3 20v-4.4L6 12.4h6l3 3.2V20zM16.4 5.2l2.1 1.6v2.6l-2.1 1.6-1.5-1.1V6.3zM16.9 20v-5.2l-2-2.4h3l2.6 2.7V20z' },
  hand: { f: 'M9.200 2.200c.8 0 1.400.6 1.400 1.400v6h.6V2.700c0-.8.6-1.400 1.400-1.400S14 1.900 14 2.700v6.900h.6V4c0-.8.6-1.400 1.300-1.400.8 0 1.400.6 1.400 1.400v9.200l1.500-2.300c.5-.8 1.500-1 2.200-.5.6.4.8 1.300.4 2l-3.600 6.800c-1 1.900-2.700 2.900-4.900 2.900h-1.300c-3.300 0-5.500-2.200-5.500-5.500V6.200c0-.8.6-1.400 1.400-1.400.7 0 1.300.6 1.300 1.400v4.600h.6V3.600c0-.8.6-1.400 1.200-1.400z' },
  med: { s: 'M20.300 13.200A8.600 8.600 0 1 1 13 4.700M11.800 8.500v5l3.400 2.100M19 2v7M15.500 5.500h7', w: 2.2 }, // a clock and a plus
  adren: { f: 'M17.6 2.2l4.2 4.2-1.5 1.5-1.2-1.2-1.7 1.7 1.3 1.3-1.4 1.4-1-1L8.700 17.700H6.200l-2.600 2.600-1-1 2.600-2.600v-2.500L12.800 6.700l-1-1 1.400-1.400 1.300 1.300 1.700-1.700-1.200-1.200zM9 13.200l1.700 1.700 1.100-1.100-1.700-1.700zm2.600-2.600 1.700 1.700 1.100-1.100-1.700-1.700z' },
  frag: { f: 'M9.500 3h6l4.500 3.500V12l-1.800 1V7.800L15 5.800V8l2.500 2.800v7L14.300 22H8.700L5.500 17.800v-7L8 8V5.500zM8 11.700v5.400L9.800 19.500h.7V11zm4 -.7v8.500h1.200l1.800-2.400v-5.400l-.7-.7z' },
  smoke: { f: 'M8 9h8v13H8zM9.500 5h5v3h-5zM14.500 5l3.500 1.200V12l-1.300-.5V7.400l-2.200-.8zM8 12.500h8v1.800H8zM4 3.200l2-1.200 2 1.200v2L6 6.400 4 5.200zM2 8.500l1.500-.9 1.500.9V10l-1.500.9L2 10z' },
  reload: { s: 'M19.500 8.500A8.500 8.500 0 1 0 20.500 12', f: 'M21.500 3v7.500H14zM8.800 16V9.500l1-1.800 1 1.800V16zm4 0V9.500l1-1.800 1 1.800V16z', w: 2 },
  crouch: { f: 'M12.500 3.500 15 5.300v2.900L12.500 10 10 8.200V5.300z', s: 'M12 11.500 7.500 14l1.200 4.500M12 11.500l3 2.500h4M8 14.500l6 1.500-1.500 5.500M5 21.500h3.500', w: 2.6 },
  jump: { f: 'M13.500 1.500 16 3.300v2.900L13.500 8 11 6.200V3.300z', s: 'M12.500 9 9.500 14l5 2.500-1.500 5M12.500 9l4 2 2.500-3M12 10 7.500 9 6 12M9.500 14.500 5 18.500', w: 2.6 },
  ads: { s: 'M12 4.500a7.500 7.500 0 1 0 0 15 7.500 7.500 0 1 0 0-15zM12 1v6M12 17v6M1 12h6M17 12h6', f: 'M10.800 10.800h2.400v2.400h-2.400z', w: 2 },
  fire: { f: 'M8.11 4.06L10.79 2.51L12.77 2.23L12.49 4.21L10.94 6.89L6.41 11.42L3.58 8.59zM2.73 9.44L5.56 12.27L4.29 13.54L1.46 10.71zM12.71 8.66L15.39 7.11L17.37 6.83L17.09 8.81L15.54 11.49L11.01 16.02L8.18 13.19zM7.33 14.04L10.16 16.87L8.89 18.14L6.06 15.31zM17.31 13.26L19.99 11.71L21.97 11.43L21.69 13.41L20.14 16.09L15.61 20.62L12.78 17.79zM11.93 18.64L14.76 21.47L13.49 22.74L10.66 19.91z' },
  swap: { f: 'M16 2.500 22 8l-6 5.500V10H4V6h12zM8 10.500V14h12v4H8v3.500L2 16z' },
  shop: { f: 'M5 2h14v3.500h-1.600L13.800 12l3.600 6.500H19V22H5v-3.500h1.600L10.200 12 6.600 5.500H5zm4 3.500 1.500 2.700h3L15 5.500zM12 13.500 8.900 18.500h6.200z' },
  clock: { s: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18zM12 7v5.500l3.800 2.300', w: 2 },
  menu: { f: 'M9.75 4.74L10.00 1.59L14.00 1.59L14.25 4.74L15.55 5.28L17.94 3.22L20.78 6.06L18.72 8.45L19.26 9.75L22.41 10.00L22.41 14.00L19.26 14.25L18.72 15.55L20.78 17.94L17.94 20.78L15.55 18.72L14.25 19.26L14.00 22.41L10.00 22.41L9.75 19.26L8.45 18.72L6.06 20.78L3.22 17.94L5.28 15.55L4.74 14.25L1.59 14.00L1.59 10.00L4.74 9.75L5.28 8.45L3.22 6.06L6.06 3.22L8.45 5.28zM12 8.400a3.600 3.600 0 1 0 0 7.200 3.600 3.600 0 1 0 0-7.200z' },
  close: { s: 'M5 5l14 14M19 5 5 19', w: 2.6 },
  prev: { s: 'M15.500 4 7.500 12l8 8', w: 2.8 },
  next: { s: 'M8.500 4l8 8-8 8', w: 2.8 },
  globe: { s: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18zM3 12h18M12 3c-5 5-5 13 0 18 5-5 5-13 0-18z', w: 1.700 },
  crown: { f: 'M2 6l5 4.500L12 3l5 7.500L22 6l-2 11H4zM4 18.500h16V21H4z' },
  crate: { f: 'M2.500 6 12 2l9.500 4v11.500L12 22l-9.500-4.500zM5 8.600v7.200l5.700 2.700v-7.300zM13.300 11.200v7.300l5.700-2.700V8.600zM12 4.700 7 6.800l5 2.200 5-2.200z' },
  nav: { f: 'M12 2.500 19.500 20.500 12 16.300 4.500 20.500z' }, // the arrow of my own place
  pin: { f: 'M12 1.500 19 6v6.500L12 22.500 5 12.500V6zM12 6 8.800 8v3L12 13l3.200-2V8z' },
  head: { f: 'M12 2.500 5.500 6v7L8 16v3.500h8V16l2.500-3V6zm0 5 2.800 2.800L12 13.100l-2.800-2.800z', s: 'M12 .5v3M1.500 10.300h3M19.500 10.300h3', w: 1.8 },
  shield: { f: 'M12 2l8 3v7.500L12 22l-8-9.500V5zM12 4.900 6.700 6.900v4.800L12 18z' },
  helmet: { f: 'M3 14.500V10l4-5.500h9L21 10v4.500H15l-1.500 2H7.500l-1.500-2zM7.500 17.800h6L12 20.500H9z' },
  vest: { f: 'M6.300 2h3.200v2.700L12 6.700l2.500-2V2h3.200l.8 6 2.300 2.600V21.500H3.200V10.600L5.500 8zM6 11.500v3h5v-3zm7 0v3h5v-3zM6 16v3h5v-3zm7 0v3h5v-3z' },
  vest1: { f: 'M6.300 2h3.200v2.700L12 6.700l2.500-2V2h3.200l.8 6 2.300 2.600V21.500H3.200V10.600L5.500 8zM10.900 11v7.500h2.200V11z' },
  vest2: { f: 'M6.300 2h3.200v2.700L12 6.700l2.500-2V2h3.200l.8 6 2.300 2.600V21.500H3.200V10.600L5.500 8zM8.500 11v7.500h2.200V11zm4.800 0v7.500h2.200V11z' },
  vest3: { f: 'M6.300 2h3.200v2.700L12 6.700l2.500-2V2h3.200l.8 6 2.300 2.600V21.500H3.200V10.600L5.500 8zM6.400 11v7.500h2.200V11zm4.500 0v7.500h2.200V11zm4.500 0v7.500h2.200V11z' },
  ammo: { f: 'M4 10.500 6 4.500l2 6V17H4zm6 0 2-6 2 6V17h-4zm6 0 2-6 2 6V17h-4zM4 18.500h4V21H4zm6 0h4V21h-4zm6 0h4V21h-4z' },
  pulse: { s: 'M4.900 19.100a10 10 0 1 1 14.200 0M8 16a5.600 5.600 0 1 1 8 0', f: 'M10.300 10.300h3.400v3.400h-3.400z', w: 2 },
  run: { f: 'M15 1.500 17.500 3.300v2.900L15 8l-2.500-1.800V3.300z', s: 'M13.500 9l-3.500 5 4.500 2.500-1 5.500M13.500 9l3 3.500h3.500M13 9.500 8.500 9 6.500 12.500M10 14.500 7.500 18.500H3', w: 2.500 },
  lock: { f: 'M6 10V7l3-4.500h6L18 7v3h1.500v11.500h-15V10zm2.500 0h7V7.700L13.700 5h-3.400L8.500 7.700zM11 14v4h2v-4z' },
  boom: { f: 'M12 1l2.300 5.500L20 4l-2 5.700 5 2.300-5 2.300 2 5.700-5.700-2.500L12 23l-2.300-5.500L4 20l2-5.700L1 12l5-2.300L4 4l5.700 2.500z' },
  full: { s: 'M3 8.500V3h5.500M15.500 3H21v5.500M21 15.500V21h-5.500M8.500 21H3v-5.500', w: 2.400 },
  wifi: { s: 'M2.500 9.500a14 14 0 0 1 19 0M6 13.500a9 9 0 0 1 12 0', f: 'M12 15l2.500 2.500L12 20l-2.500-2.500z', w: 2.200 },
  up: { s: 'M4 16l8-8 8 8', w: 3 },
  down: { s: 'M4 6l8 7 8-7M4 12.500l8 7 8-7', w: 2.800 },
  edit: { f: 'M3 17.500 15 5.500l3.500 3.500-12 12H3zM16.200 4.300 18 2.500 21.500 6l-1.800 1.800z' },
  wheel: { s: 'M12 2.500a9.500 9.500 0 1 0 0 19 9.500 9.500 0 0 0 0-19M3 10.500l6 1M21 10.500l-6 1M12 14.500V21', f: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', w: 2.200 },
  seat: { f: 'M5.500 2h5l1.500 10h6l1.500 3v3H8.200zM8 19.500h11V22H8z' },
  gas: { f: 'M8 2h8l1.500 14-1.800 2h-7.400L6.500 16zM9.800 4.800v2h4.400v-2zm-.3 4v2h5v-2zm-.4 4v2h5.800v-2zM4 20h16v2H4z' },
  brake: { f: 'M4 5h16l1 8-1.500 2h-15L3 13zM6.500 7.500v5H9v-5zm4.200 0v5h2.600v-5zm4.300 0v5h2.500v-5zM11 15.500h2V22h-2z' },
  horn: { f: 'M3 9h3.500L14 3.500v17L6.500 15H3z', s: 'M16.800 8.500a5 5 0 0 1 0 7M19 5.500a9.300 9.300 0 0 1 0 13', w: 2 },
  train: { f: 'M7.500 2h9A3.500 3.500 0 0 1 20 5.500v9a3.500 3.500 0 0 1-3 3.460L19.500 22h-2.600l-1.300-2H8.400l-1.300 2H4.500L7 17.960A3.500 3.500 0 0 1 4 14.500v-9A3.500 3.500 0 0 1 7.500 2zM6.500 5.500V11h11V5.500zM8 12.800a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3zm8 0a1.500 1.500 0 1 0 0 3 1.500 1.500 0 0 0 0-3z' },
  car: { f: 'M4.500 4h12l3 6.500 2 1.500v5h-2a2.500 2.500 0 0 1-5 0h-5a2.500 2.500 0 0 1-5 0H2.500V6zM5 6.200V11h5V6.200zm7 0V11h5.200L15 6.200z' },
  blast: { f: 'M12 1l2.300 5.500L20 4l-2 5.700 5 2.300-5 2.300 2 5.700-5.700-2.500L12 23l-2.300-5.500L4 20l2-5.700L1 12l5-2.300L4 4l5.700 2.500z' },
  door: { f: 'M4 2h11v5h-2.500V4.500h-6v15h6V17H15v5H4zM16 7.500l5.500 4.500-5.500 4.500V13.500H9.500v-3H16z' },
};

/** Guns, muzzle to the right, 128x44. */
const GUN: Record<string, string> = {
  w1: 'M38 7h50l4 3v9H37V9zM40 20h50l-2 4H72v6l-3 3H57l-4 9H34l5-17zM60 24l-1 5h8v-5zM66 10v3h12v-3z',
  w2: 'M5 13h23v-2h44l4 2h20v2h12v4H96v2l-20 1h-8l5 19-8 1-6-20H47l-4 13h-7l3-13H28v-5H11v10l-6 2zM33 7h6v3h-6zM89 8h4v4h-4z',
  w3: 'M3 17l23-5h36v-1h58V9h2v5H94v1h18v3H94v3H74v-3H62v2l-9 1-2 5h-9l-2-5h-9L8 30H3zM43 21l1 2h5l1-2z',
  w4: 'M4 14l28-1v-1h30V9h5v2h26v2h17l1-5h3l1 6h11v5H93v2H68l-5 0c0 7 3 12 7 16l-8 5c-6-5-9-12-10-21H45l-3 12h-7l3-12h-4l-10 2-16 6H4z',
  w5: 'M3 14l7-3h16v2h12V9l-1 0V3h9l2 2h13l2-2h7v7h-7l-2-1h-2v3h9l25 1v2h23v-1h10v5h-10v0H93v2H66l-3 0 1 10H54l-2-10h-6l-3 11h-7l2-11h-4l-9 1-12 6H3zM50 9v3h8V9z',
  w6: 'M2 13h22l8-1h7V9h-3V1h11l2 2h13l3-2h10v9H65l-3-1h-2v3h5l20 2 28 .500V12h13v9h-13v-3l-25 .500V20l6 18h-3l-6-18h-3l-6 18h-3l5-18h-6v8H49v-8h-6l-3 11h-7l2-9-10 2-9 9H2zM48 9v3h8V9zM116 14v1h7v-1zm0 4v1h7v-1zM9 18v7h5l6-6z',
  w7: 'M3 13l23-1h7v-2h27l1-5h16v2H64l-1 3h7l3 3h21v2h21v-1h9v5h-9v0h-12l8 18h-3l-8-18-7 18h-3l6-17H72v17H48V22h-4l-3 12h-7l2-12h-3l-9 1-16 5H3z',
};

let provider: ((kind: string, w: number, h: number) => string) | null = null;
const live = new Set<{ e: HTMLElement; kind: string }>();
const cache = new Map<string, string>();

/** Give the HUD rendered icons: fn returns an image URL (or '' to keep the drawn one). Safe to call at any time. */
export function setIconProvider(fn: (kind: string, w: number, h: number) => string) {
  provider = fn;
  cache.clear();
  for (const r of live) if (r.e.isConnected || r.e.parentNode) paint(r.e, r.kind);
}

export const isGun = (k: string) => /^w[1-7]$/.test(k);
export function glyph(name: string, cls = ''): SVGSVGElement {
  const g = G[name] ?? G.clock;
  return svg(`<svg viewBox="0 0 24 24" aria-hidden="true">${g.s ? `<path d="${g.s}" fill="none" stroke="currentColor" stroke-width="${g.w ?? 2}" stroke-linejoin="miter"/>` : ''}${g.f ? `<path d="${g.f}" fill="currentColor" fill-rule="evenodd"/>` : ''}</svg>`, 'g ' + cls);
}
const kindGlyph = (k: string) => (k === 'time' ? 'clock' : k in G ? k : 'crate');

function paint(e: HTMLElement, kind: string) {
  e.replaceChildren();
  if (!kind) return;
  let url = '';
  if (provider && kind !== 'pulse' && kind !== 'time' && kind !== 'car' && kind !== 'blast' && kind !== 'train') {
    const w = isGun(kind) ? 256 : 128, h = isGun(kind) ? 88 : 128, key = kind;
    url = cache.get(key) ?? '';
    if (!url) { try { url = provider(kind, w, h) || ''; } catch { url = ''; } if (url) cache.set(key, url); }
  }
  if (url) {
    const i = new Image();
    i.src = url; i.alt = ''; i.draggable = false;
    e.append(i);
  } else if (isGun(kind)) e.append(svg(`<svg viewBox="0 0 128 44" aria-hidden="true"><path d="${GUN[kind]}" fill="currentColor" fill-rule="evenodd"/></svg>`));
  else e.append(glyph(kindGlyph(kind)));
}
/** An item picture. Call set() to change it; nothing happens when the kind is the same. */
export class Icon {
  readonly e: HTMLElement;
  private k: string | null = null;
  private rec: { e: HTMLElement; kind: string };
  constructor(kind = '', cls = '') {
    this.e = document.createElement('i');
    this.e.className = 'ic ' + cls;
    this.rec = { e: this.e, kind };
    live.add(this.rec);
    this.set(kind);
  }
  set(kind: string) {
    if (kind === this.k) return;
    this.k = kind; this.rec.kind = kind;
    this.e.classList.toggle('gun', isGun(kind));
    paint(this.e, kind);
  }
}
export const GLYPHS = Object.keys(G);
/** The same glyph as a canvas path (24x24 box). */
export const glyphPath = (name: string) => new Path2D((G[name].f ?? '') + (G[name].s ?? ''));
