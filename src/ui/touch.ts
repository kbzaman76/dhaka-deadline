/**
 * On-screen controls, PUBG Mobile arrangement. Every finger is tracked by pointer id.
 * State goes to `touch` (see TouchState): mx/mz stick, sprint, fire, jump are held values; ads and crouch are latched by
 * tapping and may be cleared by the game at any time (touch.ads = false). lookX/lookY add up stage pixels, + right, + down.
 */
import type { Action, HudState, TouchState, UIHandlers } from '../contracts';
import { WEAPONS } from '../../shared/items';
import { clamp } from '../../shared/math';
import { el, Flag, stageRect, svg, tap } from './dom';
import { bind, type Key } from './i18n';
import { glyph } from './icons';
import { toStage, toStageDelta, view } from './viewport';

const R = 50; // stick radius, HUD units
const SPRINT_AT = 1.28, LOCK_AT = 1.75; // in stick radii, pushing up

export class TouchPad {
  readonly e = el('div.pad');
  readonly shopBtn: HTMLElement;
  private stick = el('div.stick'); private knob = el('div.knob'); private lock = el('div.lockb'); private ring: HTMLElement;
  private joyId = -1; private jx = 0; private jy = 0; private locked = false; private wantLock = false;
  private lookId = -1; private lx = 0; private ly = 0;
  private fLock: Flag; private fRun: Flag; private fUse: Flag;
  private fires: HTMLElement[] = []; private fireIds = new Set<number>();
  private ads: Flag; private cro: Flag; private rel: Flag; private relV = -1; private relC: SVGCircleElement;
  private magC: SVGCircleElement; private magV = -1; private active = -1; private leftF: Flag;

  constructor(private t: TouchState, h: UIHandlers, openShop: () => void) {
    const joy = el('div.zone.z-joy'), look = el('div.zone.z-look');
    this.ring = el('div.jr', svg('<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="58" class="o"/><circle cx="60" cy="60" r="50" class="k"/><path d="M60 7l5.500 7h-11zM60 113l5.500-7h-11zM7 60l7-5.500v11zM113 60l-7-5.500v11z"/></svg>'));
    this.lock.append(glyph('run'), el('i'));
    this.stick.append(this.ring, this.lock, this.knob);
    this.fLock = new Flag(this.stick, 'lock'); this.fRun = new Flag(this.stick, 'run'); this.fUse = new Flag(this.stick, 'use');

    joy.addEventListener('pointerdown', (ev) => {
      if (this.joyId >= 0) return;
      this.joyId = ev.pointerId; cap(joy, ev);
      const p = toStage(ev.clientX, ev.clientY), u = view.u, z = stageRect(joy);
      this.locked = false; this.wantLock = false;
      // the stick appears under the thumb, but its ring always stays on the glass
      this.jx = clamp(p.x, z.x + 62 * u, z.x + z.w - 20 * u); this.jy = clamp(p.y, z.y + 40 * u, view.h - 62 * u);
      this.stick.style.left = this.jx + 'px'; this.stick.style.top = this.jy + 'px'; this.stick.style.bottom = 'auto';
      this.fUse.set(true); this.fLock.set(false);
      this.move(p.x, p.y);
    });
    joy.addEventListener('pointermove', (ev) => { if (ev.pointerId === this.joyId) { const p = toStage(ev.clientX, ev.clientY); this.move(p.x, p.y); } });
    const joyEnd = (ev: PointerEvent) => {
      if (ev.pointerId !== this.joyId) return;
      this.joyId = -1;
      this.locked = this.wantLock && ev.type === 'pointerup';
      this.rest();
    };
    joy.addEventListener('pointerup', joyEnd); joy.addEventListener('pointercancel', joyEnd);

    look.addEventListener('pointerdown', (ev) => { if (this.lookId >= 0) return; this.lookId = ev.pointerId; cap(look, ev); this.lx = ev.clientX; this.ly = ev.clientY; });
    look.addEventListener('pointermove', (ev) => { if (ev.pointerId === this.lookId) { this.look(ev.clientX - this.lx, ev.clientY - this.ly); this.lx = ev.clientX; this.ly = ev.clientY; } });
    const lookEnd = (ev: PointerEvent) => { if (ev.pointerId === this.lookId) this.lookId = -1; };
    look.addEventListener('pointerup', lookEnd); look.addEventListener('pointercancel', lookEnd);

    // ---- fire: a dial whose ring is the magazine
    const dial = svg(`<svg viewBox="0 0 100 100" class="dial"><circle cx="50" cy="50" r="45" pathLength="120" class="tk"/><circle cx="50" cy="50" r="45" pathLength="100" class="mg"/></svg>`);
    this.magC = dial.lastElementChild as SVGCircleElement;
    const fire = el('div.tb.fire', dial, glyph('fire')), fireL = el('div.tb.firel', glyph('fire'));
    this.fires.push(fire, fireL);
    const on = (e: HTMLElement) => {
      const pos = new Map<number, [number, number]>();
      e.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); cap(e, ev); pos.set(ev.pointerId, [ev.clientX, ev.clientY]); this.fireIds.add(ev.pointerId); t.fire = true; e.classList.add('on'); });
      e.addEventListener('pointermove', (ev) => { const p = pos.get(ev.pointerId); if (!p) return; this.look(ev.clientX - p[0], ev.clientY - p[1]); p[0] = ev.clientX; p[1] = ev.clientY; });
      const up = (ev: PointerEvent) => { if (!pos.delete(ev.pointerId)) return; this.fireIds.delete(ev.pointerId); if (!this.fireIds.size) t.fire = false; if (!pos.size) e.classList.remove('on'); };
      e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
    };
    on(fire); on(fireL);
    this.leftF = new Flag(fireL, 'show');

    const btn = (cls: string, g: string, label?: Key) => el('div.tb.' + cls, glyph(g), label ? bind(el('span'), label) : null);
    const ads = btn('ads', 'ads'), jump = btn('jump', 'jump'), cro = btn('cro', 'crouch'), rel = btn('rel', 'reload'), swap = btn('swap', 'swap'), shop = btn('shopb', 'shop', 'shop');
    const rs = svg('<svg viewBox="0 0 48 48" class="rg"><circle cx="24" cy="24" r="22.500" pathLength="100"/></svg>');
    this.relC = rs.firstElementChild as SVGCircleElement; rel.append(rs);
    const act = (a: Action) => h.action(a);
    // these keep turning the view when the thumb slides off them, so a tap never costs you your aim
    this.slide(ads, () => { t.ads = !t.ads; if (t.ads) t.sprint = this.locked = false; }, () => {});
    this.slide(jump, () => { t.jump = true; t.crouch = false; }, () => { t.jump = false; });
    this.slide(cro, () => { t.crouch = !t.crouch; }, () => {});
    this.slide(rel, () => act('reload'), () => {});
    this.slide(swap, () => { t.ads = false; act('nextGun'); }, () => {});
    tap(shop, openShop);
    this.shopBtn = shop;
    this.ads = new Flag(ads, 'lit'); this.cro = new Flag(cro, 'lit'); this.rel = new Flag(rel, 'none');
    this.e.append(joy, look, this.stick, fire, fireL, ads, jump, cro, rel, swap, shop);
  }

  private slide(e: HTMLElement, down: () => void, up: () => void) {
    let id = -1, x = 0, y = 0;
    e.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); if (id >= 0) return; id = ev.pointerId; cap(e, ev); x = ev.clientX; y = ev.clientY; e.classList.add('on'); down(); });
    e.addEventListener('pointermove', (ev) => { if (ev.pointerId !== id) return; this.look(ev.clientX - x, ev.clientY - y); x = ev.clientX; y = ev.clientY; });
    const end = (ev: PointerEvent) => { if (ev.pointerId !== id) return; id = -1; e.classList.remove('on'); up(); };
    e.addEventListener('pointerup', end); e.addEventListener('pointercancel', end);
  }
  private look(cx: number, cy: number) { const d = toStageDelta(cx, cy); this.t.lookX += d.x; this.t.lookY += d.y; }

  private move(x: number, y: number) {
    const r = R * view.u, dx = (x - this.jx) / r, dy = (y - this.jy) / r, l = Math.hypot(dx, dy), t = this.t;
    const k = l > 1 ? 1 / l : 1, dead = 0.14;
    const m = l < dead ? 0 : Math.min(1, (l - dead) / (1 - dead)) / (l || 1); // full range outside the dead zone
    t.mx = dx * m; t.mz = -dy * m;
    const up = -dy > 0 && Math.abs(dx) < -dy * 0.75;
    const run = up && l > (t.sprint ? 1.05 : SPRINT_AT) && !t.ads;
    t.sprint = run;
    if (run && t.crouch) t.crouch = false;
    this.wantLock = run && -dy > LOCK_AT;
    this.fRun.set(run); this.fLock.set(this.wantLock);
    // the knob travels to the lock when sprinting, otherwise it stops at the rim
    const lim = run ? Math.min(l, LOCK_AT + 0.12) / l : k;
    this.knob.style.transform = `translate(${(dx * lim * r).toFixed(1)}px,${(dy * lim * r).toFixed(1)}px)`;
  }
  private rest() {
    const t = this.t;
    if (this.locked) { t.mx = 0; t.mz = 1; t.sprint = true; this.fLock.set(true); this.fRun.set(true); this.knob.style.transform = `translate(0,${-(LOCK_AT + 0.12) * R * view.u}px)`; }
    else { t.mx = t.mz = 0; t.sprint = false; this.fLock.set(false); this.fRun.set(false); this.knob.style.transform = ''; }
    this.fUse.set(this.locked);
    if (!this.locked) { const s = this.stick.style; s.left = s.top = s.bottom = ''; }
  }

  /** Drop every held control: death, a panel opening, the tab going away. */
  release(all = true) {
    const t = this.t;
    this.joyId = this.lookId = -1; this.fireIds.clear();
    this.locked = this.wantLock = false;
    t.fire = t.jump = false; t.lookX = t.lookY = 0;
    if (all) { t.ads = t.crouch = false; }
    for (const f of this.fires) f.classList.remove('on');
    this.rest();
  }

  update(s: HudState, left: boolean) {
    const t = this.t;
    this.leftF.set(left);
    if (s.active !== this.active) { this.active = s.active; if (t.ads && !s.ads) t.ads = false; }
    this.ads.set(s.ads || t.ads); this.cro.set(s.crouch || t.crouch);
    const w = s.slots[s.active], mag = w ? WEAPONS[w.w]?.mag ?? 1 : 1, q = w ? Math.round((w.mag / mag) * 100) : 0;
    if (q !== this.magV) { this.magV = q; this.magC.style.strokeDasharray = q + ' 100'; this.magC.classList.toggle('low', q <= 25); }
    this.rel.set(!w || w.reserve <= 0 || w.mag >= mag);
    const r = s.reload >= 0 ? Math.round(s.reload * 100) : 0;
    if (r !== this.relV) { this.relV = r; this.relC.style.strokeDasharray = r + ' 100'; }
  }
}
const cap = (e: HTMLElement, ev: PointerEvent) => { try { e.setPointerCapture(ev.pointerId); } catch { /* synthetic */ } };
