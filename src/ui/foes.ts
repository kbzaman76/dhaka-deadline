/** Draws the small marks beside the heads of others: bar, tiny clock, and the name of the one who is aimed at. */
import type { FoeTag } from '../contracts';
import { START_TIME } from '../../shared/constants';
import { clamp } from '../../shared/math';
import { Flag, Txt, clock, el } from './dom';
import { view } from './viewport';

class Mark {
  readonly e: HTMLElement; id = 0; used = false;
  private on: Flag; private low: Flag; private n: Txt; private t: Txt; private fill = el('i.fi'); private ghost = el('i.gh'); private f = -1; private g = -1; private gv = 0; private wait = 0; private last = 0; private sec = -1;
  constructor() {
    const n = el('span'), t = el('b'); this.e = el('div.foe', n, el('div', el('em', this.ghost, this.fill), t));
    this.n = new Txt(n); this.t = new Txt(t); this.on = new Flag(this.e, 'show'); this.low = new Flag(this.e, 'low');
  }
  take(id: number) { this.id = id; this.gv = 0; this.last = -1; }
  set(d: FoeTag, dt: number) {
    const u = view.u, v = clamp(d.sec / START_TIME, 0, 1), s = d.sec < 30 ? Math.floor(d.sec) : Math.ceil(d.sec - 0.001);
    this.e.style.transform = `translate(${(d.x + 5 * u).toFixed(1)}px, ${(d.y - 3 * u).toFixed(1)}px) translateY(-100%)`;
    // what a hit took stays pale for a moment, so that one sees how much it was
    if (this.last < 0) this.gv = v; else if (v < this.last - 0.012) this.wait = 0.35; this.last = v;
    if ((this.wait -= dt) <= 0) this.gv += (v - this.gv) * (1 - Math.exp(-dt * 7)); if (this.gv < v) this.gv = v;
    const f = Math.round(v * 100) / 100, g = Math.round(this.gv * 100) / 100;
    if (f !== this.f) { this.f = f; this.fill.style.transform = `scaleX(${f})`; } if (g !== this.g) { this.g = g; this.ghost.style.transform = `scaleX(${g})`; }
    if (s !== this.sec) { this.sec = s; this.t.set(clock(s)); }
    this.n.set(d.name); this.low.set(d.sec < 30); this.on.set(true);
  }
  hide() { this.on.set(false); this.id = 0; }
}

export class Foes {
  readonly e = el('div.foes'); private readonly m = [new Mark(), new Mark(), new Mark(), new Mark()];
  constructor() { for (const m of this.m) this.e.append(m.e); }
  update(list: readonly FoeTag[], dt: number) {
    for (const m of this.m) m.used = false;
    for (const d of list) { const m = this.m.find((q) => q.id === d.id); if (m) { m.used = true; m.set(d, dt); } }
    for (const m of this.m) if (!m.used && m.id) m.hide();
    for (const d of list) { if (this.m.some((q) => q.id === d.id)) continue; const m = this.m.find((q) => !q.id); if (m) { m.take(d.id); m.used = true; m.set(d, dt); } }
  }
}
