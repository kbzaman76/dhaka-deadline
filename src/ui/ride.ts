/**
 * Vehicles in the HUD: "Drive" and "Get in" at the action spot, pedals, horn, door and seats for the right thumb, and the
 * panel with speed, bodywork and seats. The bar is the vehicle's: steel, with a rickshaw on it, never a person's life.
 */
import './ride.css';
import type { Action, HudState, TouchState, UIHandlers } from '../contracts';
import { el, Flag, tap, Txt } from './dom';
import { bind, onLang, t, type Key } from './i18n';
import { glyph } from './icons';
import { toStageDelta } from './viewport';

export class RideHud {
  /** Goes to the top of the list of things in reach. */
  readonly prompt = el('div.vp');
  readonly e = el('div.ride');
  private go: Flag; private canDrive: Flag; private canSit: Flag; private name: Txt; private keyA: Txt; private keyB: Txt;
  private show: Flag; private drv: Flag; private burn: Flag; private wet: Flag; private low: Flag; private lastLow: Flag;
  private kmh: Txt; private pct: Txt; private title: Txt; private fill = el('i'); private hpV = -1; private seats: HTMLElement[] = []; private seatV = ''; private kindV = -1; private rideV = ''; private warn: Txt;
  private held = new Set<() => void>();
  constructor(h: UIHandlers, private touch: TouchState, private root: () => HTMLElement | null) {
    const act = (a: Action) => h.action(a), T = touch;
    // ---- at the action spot
    const n = el('span'), ka = el('kbd', 'F'), kb = el('kbd', 'E'); this.name = new Txt(n); this.keyA = new Txt(ka); this.keyB = new Txt(kb);
    const drive = el('button.vb.vgo', glyph('wheel'), el('div', bind(el('b'), 'v_drive'), n), ka), sit = el('button.vb', glyph('seat'), el('div', bind(el('b'), 'v_ride')), kb);
    tap(drive, () => act('drive')); tap(sit, () => act('getin'));
    this.prompt.append(drive, sit); this.go = new Flag(this.prompt, 'show'); this.canDrive = new Flag(drive, 'show'); this.canSit = new Flag(sit, 'show');
    // ---- the panel
    const k = el('b.vk'), p = el('em'), ti = el('span'); this.kmh = new Txt(k); this.pct = new Txt(p); this.title = new Txt(ti);
    const seatBox = el('div.vs'); for (let i = 0; i < 4; i++) { const s = el('button.vseat', glyph('person'), el('u', String(i + 1))); tap(s, () => act(('seat' + i) as Action)); this.seats.push(s); seatBox.append(s); }
    const w = el('div.vw'); this.warn = new Txt(w);
    const panel = el('div.vpan', w, el('div.vrow', el('div.vsp', k, bind(el('span'), 'v_kmh')), el('div.vm', el('div.vt', glyph('car'), ti, p), el('div.vbar', this.fill)), seatBox));
    // ---- the right thumb: every button also turns the view when the thumb slides on it
    const held = (cls: string, g: string, l: Key, set: (on: boolean) => void) => {
      const e = el('div.tb.' + cls, glyph(g), bind(el('span'), l)); let id = -1, x = 0, y = 0;
      const off = () => { id = -1; e.classList.remove('on'); set(false); }; this.held.add(off);
      e.addEventListener('pointerdown', (ev) => { ev.stopPropagation(); if (id >= 0) return; id = ev.pointerId; try { e.setPointerCapture(id); } catch { /* synthetic */ } x = ev.clientX; y = ev.clientY; e.classList.add('on'); set(true); });
      e.addEventListener('pointermove', (ev) => { if (ev.pointerId !== id) return; const d = toStageDelta(ev.clientX - x, ev.clientY - y); T.lookX += d.x; T.lookY += d.y; x = ev.clientX; y = ev.clientY; });
      const up = (ev: PointerEvent) => { if (ev.pointerId === id) off(); }; e.addEventListener('pointerup', up); e.addEventListener('pointercancel', up);
      return e;
    };
    const once = (a: Action) => (on: boolean) => { if (on) { h.click(); act(a); } };
    const pads = el('div.vpad', held('vgas', 'gas', 'v_gas', (on) => { T.gas = on; }), held('vbrk', 'brake', 'v_brake', (on) => { T.brake = on; }), held('vhorn', 'horn', 'v_horn', (on) => { T.horn = on; }),
      held('vout', 'door', 'v_out', once('getout')), held('vchg', 'seat', 'v_seat', once('seat')));
    const keys = el('div.vkeys', ...([['F', 'v_out'], ['Space', 'v_brake'], ['H', 'v_horn'], ['1-4', 'v_seat']] as [string, Key][]).map(([q, l]) => el('div', el('kbd', q), bind(el('span'), l))));
    this.e.append(panel, pads, keys);
    this.show = new Flag(this.e, 'show'); this.drv = new Flag(this.e, 'drv'); this.burn = new Flag(this.e, 'burn'); this.wet = new Flag(this.e, 'wet'); this.low = new Flag(this.fill, 'low'); this.lastLow = new Flag(this.e, 'hurt');
    onLang(() => { this.kindV = -1; });
  }
  /** Let go of everything: a panel opened, the seat changed, the tab went away. */
  release() { for (const f of this.held) f(); }
  update(s: HudState) {
    const c = s.car, r = s.ride, mode = !r ? '' : r.seat ? 'pass' : 'driver';
    if (mode !== this.rideV) { this.rideV = mode; this.release(); const e = this.root(); if (e) e.dataset.ride = mode; }
    this.go.set(!!c);
    if (c) {
      const other = s.crate !== null || s.near.length > 0;
      this.canDrive.set(c.drive); this.canSit.set(c.sit > 0); this.name.set(t(c.kind ? 'v_ebike' : 'v_cng'));
      this.keyA.set(other ? 'E' : 'F'); this.keyB.set(c.drive ? '' : other ? 'E' : 'F');
    }
    this.show.set(!!r); if (!r) return;
    this.drv.set(!r.seat); this.burn.set(r.burn); this.wet.set(r.wet && !r.burn);
    this.warn.set(r.burn ? t('v_burn') : r.wet ? t('v_wet') : '');
    this.kmh.set(String(r.kmh));
    if (r.kind !== this.kindV) { this.kindV = r.kind; this.title.set(t(r.kind ? 'v_ebike' : 'v_cng')); }
    const q = r.hp > 0 ? Math.max(1, Math.round(r.hp * 100)) : 0; if (q !== this.hpV) { this.hpV = q; this.pct.set(q + '%'); this.fill.style.transform = `scaleX(${q / 100})`; this.low.set(q < 30); this.lastLow.set(q < 30); }
    const v = r.seats.join(''); if (v !== this.seatV) { this.seatV = v; this.seats.forEach((e, i) => { e.className = 'vseat' + (i < r.seats.length ? ' s' + r.seats[i] : ' off'); }); }
  }
}
