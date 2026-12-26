/** Small DOM helpers shared by the UI files. */
import { toStage } from './viewport';

export type Kid = Node | string | null | undefined | false;
/** el('div.cls.two', {title:'x'}, kids...) */
export function el<K extends HTMLElement = HTMLElement>(sel: string, ...kids: Kid[]): K {
  const [tag, ...cls] = sel.split('.');
  const e = document.createElement(tag || 'div') as unknown as K;
  if (cls.length) e.className = cls.join(' ');
  if (tag === 'button') { (e as unknown as HTMLButtonElement).type = 'button'; e.tabIndex = -1; }
  for (const k of kids) if (k) e.append(k);
  return e;
}
export function svg(html: string, cls = ''): SVGSVGElement {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  const s = t.content.firstElementChild as SVGSVGElement;
  if (cls) s.setAttribute('class', cls);
  return s;
}

/** Text node writer that skips equal values. */
export class Txt {
  private v: string | null = null;
  constructor(readonly el: Element) {}
  set(s: string) { if (s !== this.v) { this.v = s; this.el.textContent = s; } }
  reset() { this.v = null; }
}
/** Class toggle that skips equal values. */
export class Flag {
  private v: boolean | null = null;
  constructor(private e: Element, private c: string) {}
  set(b: boolean) { if (b !== this.v) { this.v = b; this.e.classList.toggle(this.c, b); } }
  get on() { return !!this.v; }
}
/** Restart a CSS animation class. */
export function replay(e: HTMLElement, cls: string) {
  e.classList.remove(cls);
  void e.offsetWidth;
  e.classList.add(cls);
}

export const pad2 = (n: number) => (n < 10 ? '0' + n : '' + n);
/** 252 -> "4:12". Rounds up so 0:00 really means dead. */
export function clock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec - 0.001));
  return ((s / 60) | 0) + ':' + pad2(s % 60);
}
/** Colour state of a clock value. */
export const tone = (s: number): 0 | 1 | 2 => (s < 30 ? 2 : s < 60 ? 1 : 0);
export const TONE = ['t-ok', 't-mid', 't-low'];

/** Element rectangle in stage coordinates (the stage may be CSS-rotated). */
export function stageRect(e: Element) {
  const r = e.getBoundingClientRect(), a = toStage(r.left, r.top), b = toStage(r.right, r.bottom);
  const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
  return { x, y, w: Math.abs(a.x - b.x), h: Math.abs(a.y - b.y) };
}

let onTap: () => void = () => {};
export const setTapSound = (fn: () => void) => { onTap = fn; };
/**
 * A tap that works for every finger while others are held down (browser `click` does not), and for the mouse.
 * Fires on release inside the element. `down` fires at once instead.
 */
export function tap(e: HTMLElement, fn: (ev: PointerEvent | MouseEvent) => void, o: { down?: boolean; quiet?: boolean } = {}) {
  let id = -1;
  const run = (ev: PointerEvent | MouseEvent) => {
    if ((e as HTMLButtonElement).disabled) return;
    if (!o.quiet) onTap();
    fn(ev);
  };
  e.addEventListener('pointerdown', (ev) => {
    if (ev.button || id >= 0) return;
    ev.stopPropagation();
    id = ev.pointerId;
    e.classList.add('on');
    try { e.setPointerCapture(id); } catch { /* synthetic event */ }
    if (o.down) run(ev);
  });
  const end = (ev: PointerEvent, ok: boolean) => {
    if (ev.pointerId !== id) return;
    id = -1;
    e.classList.remove('on');
    ev.stopPropagation();
    if (!ok || o.down) return;
    const hit = document.elementFromPoint(ev.clientX, ev.clientY);
    if (hit && (e === hit || e.contains(hit))) run(ev);
  };
  e.addEventListener('pointerup', (ev) => end(ev, true));
  e.addEventListener('pointercancel', (ev) => end(ev, false));
  // keyboard activation and element.click() report detail 0
  e.addEventListener('click', (ev) => { if (ev.detail === 0) run(ev); else e.blur(); });
}
