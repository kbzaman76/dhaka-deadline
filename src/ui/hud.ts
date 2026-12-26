/** Everything you read while fighting. Built once, then only changed values touch the DOM. */
import type { Action, GameMap, HudState, TouchState, UIHandlers } from '../contracts';
import { ADREN_TIME, PULSE_TIME, VEST_ARMOR, WEAPONS } from '../../shared/items';
import { HEADSHOT_BONUS, SPAWN_PROTECT, START_TIME } from '../../shared/constants';
import type { KillWith } from '../../shared/protocol';
import { placeAt } from '../../shared/map';
import { angDelta, clamp } from '../../shared/math';
import { FEW } from '../../shared/room';
import { Foes } from './foes';
import { RideHud } from './ride';
import { clock, el, Flag, replay, svg, tap, tone, TONE, Txt, type Kid } from './dom';
import { bind, has, isBn, onLang, t, type Key } from './i18n';
import { glyph, Icon } from './icons';
import { MARK, Mini } from './mapview';
import { view } from './viewport';

export const itemName = (kind: string) => (has('i_' + kind) ? t(('i_' + kind) as Key) : kind);
const DEG = 180 / Math.PI;
const CMP_PX = 2.1; // HUD units per degree on the compass
type Notice = { key: string; title: string; sub: string; icon: string; cls: string; hold: number };

/** Fixed-width digits so the clock never jitters. */
class Digits {
  readonly e = el('div.dg');
  private c: HTMLElement[] = [];
  private v: string[] = [];
  constructor(private tenths: boolean) {
    for (let i = 0; i < 7; i++) { const s = el(i === 3 ? 'i.col' : i === 6 ? 'i.ten' : 'i', i === 3 ? ':' : ''); this.c.push(s); this.v.push(i === 3 ? ':' : ''); this.e.append(s); if (i !== 3) s.style.display = 'none'; }
  }
  private put(i: number, s: string) { if (this.v[i] !== s) { this.v[i] = s; this.c[i].textContent = s; this.c[i].style.display = s ? '' : 'none'; } }
  private last = -1;
  set(sec: number) {
    const fine = this.tenths && sec < 30;
    const q = Math.max(0, fine ? Math.floor(sec * 10) : Math.ceil(sec - 0.001) * 10);
    if (q === this.last) return;
    this.last = q;
    const s = (q / 10) | 0, m = (s / 60) | 0, r = s % 60;
    this.put(0, m > 99 ? D[(m / 100) | 0] : ''); this.put(1, m > 9 ? D[((m / 10) | 0) % 10] : ''); this.put(2, D[m % 10]);
    this.put(4, D[(r / 10) | 0]); this.put(5, D[r % 10]);
    this.put(6, fine ? T[q % 10] : '');
  }
}
const D = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'], T = D.map((d) => '.' + d);

class SlotV {
  readonly e: HTMLElement;
  private icon = new Icon();
  private mag: Txt; private res: Txt; private nm: Txt;
  private act: Flag; private none: Flag; private low: Flag;
  private w = -1; private m = -1; private r = -1;
  constructor(i: number, key: string, act: (a: Action) => void) {
    const mag = el('b'), res = el('span'), nm = el('em');
    this.mag = new Txt(mag); this.res = new Txt(res); this.nm = new Txt(nm);
    this.e = el('button.slot.s' + i, this.icon.e, nm, el('div.am', mag, res), el('kbd', key));
    this.act = new Flag(this.e, 'act'); this.none = new Flag(this.e, 'none'); this.low = new Flag(this.e, 'low');
    tap(this.e, () => act(('slot' + i) as Action), { down: true });
  }
  lang() { this.w = -1; }
  set(s: { w: number; mag: number; reserve: number } | null, active: boolean) {
    this.act.set(active);
    const w = s ? s.w : 0;
    if (w !== this.w) { this.w = w; this.none.set(!w); this.icon.set(w ? 'w' + w : ''); this.nm.set(w ? itemName('w' + w) : t('empty')); }
    const m = s ? s.mag : -1, r = s ? s.reserve : -1;
    if (m !== this.m) { this.m = m; this.mag.set(m < 0 ? '' : '' + m); this.low.set(!!s && m <= Math.max(1, WEAPONS[s.w] ? WEAPONS[s.w].mag * 0.25 : 1)); }
    if (r !== this.r) { this.r = r; this.res.set(r < 0 ? '' : '' + r); }
  }
}

/** Quick-use button with a count (medkit, adrenaline, grenades). */
class Quick {
  readonly e: HTMLElement;
  private n: Txt; private c = -1; private none: Flag; private fill = el('i'); private p = -1;
  constructor(g: string, key: string, a: Action, act: (a: Action) => void) {
    const n = el('b');
    this.n = new Txt(n);
    this.e = el('button.q.q-' + a, this.fill, glyph(g), n, el('kbd', key));
    this.none = new Flag(this.e, 'none');
    tap(this.e, () => act(a), { down: true });
  }
  set(c: number, prog = -1) {
    if (c !== this.c) { if (c > this.c && this.c >= 0) replay(this.e, 'got'); this.c = c; this.n.set('' + c); this.none.set(c <= 0); }
    const p = prog < 0 ? 0 : Math.round(prog * 100);
    if (p !== this.p) { this.p = p; this.fill.style.transform = `scaleY(${p / 100})`; }
  }
}

class Chip {
  readonly e: HTMLElement; private v: Txt; private bar: HTMLElement; private on: Flag; private q = -1; private n = -1;
  constructor(g: string, key: Key, private max: number, cls: string) {
    const v = el('b'); this.bar = el('i');
    this.v = new Txt(v);
    this.e = el('div.chip.' + cls, glyph(g), bind(el('span'), key), v, this.bar);
    this.on = new Flag(this.e, 'show');
  }
  set(left: number) {
    this.on.set(left > 0);
    if (left <= 0) return;
    const n = Math.ceil(left); if (n !== this.n) { this.n = n; this.v.set('' + n); }
    const q = Math.round(clamp(left / this.max, 0, 1) * 50); if (q !== this.q) { this.q = q; this.bar.style.transform = `scaleX(${q / 50})`; }
  }
}

export class Hud {
  readonly e = el('div.hud');
  /** Full-screen layers that belong below the touch buttons. */
  readonly under = el('div.under');
  private topE = el('div.top');
  readonly mini: Mini;
  menuBtn: HTMLElement; mapBtn: HTMLElement; leadEl: HTMLElement;
  // clock
  private dg = new Digits(true);
  private clk: HTMLElement; private life: HTMLElement[] = []; private lifeE: HTMLElement; private ghost: HTMLElement[] = []; private lifeQ = -1; private ghostV = 0; private ghostQ = -1; private ghostHold = 0; private toneV = -1; private lowF: Flag; private critF: Flag;
  private drainE: HTMLElement; private drainT: Txt; private drainF: Flag; private drnF: Flag; private rifF: Flag; private drainV = 0;
  private riftF: Flag; private pops: HTMLElement[] = []; private popI = 0;
  /** What the big clock stands at; it runs up and down to the true time. */
  get shown() { return this.disp; }
  private disp = -1; private prev = -1; private hold = 0; private stoleAgo = 9;
  // wings
  private kN: Txt; private aN: Txt; private kE: HTMLElement; private kV = -1; private aV = -1;
  // compass
  private cmp = el('div.cmp'); private strip = el<HTMLCanvasElement>('canvas'); private brg: Txt; private cx = 1e9; private bv = -1;
  private cm: { e: HTMLElement; d: Txt; on: Flag; far: Flag; x: number; dv: number }[] = [];
  private place: HTMLElement; private placeT: Txt; private placeId = '';
  // minimap block
  private riftE: HTMLElement; private riftL: Txt; private riftT: Txt; private riftV = -1; private riftOn: Flag; private riftA: Flag;
  private rows: { e: HTMLElement; n: Txt; t: Txt; r: Txt; self: Flag; on: Flag; v: number; rk: number; tn: number }[] = [];
  // aim
  private xh = el('div.xh', el('i'), el('i'), el('i'), el('i'), el('u')); private gap = -1; private xhF: Flag; private xhRed: Flag; private xhAds: Flag; private xhC: Flag; private xhB: Flag;
  private hm = el('div.hm', el('i'), el('i'), el('i'), el('i'));
  private ring: HTMLElement; private ringC: SVGCircleElement; private ringT: Txt; private ringOn: Flag; private ringQ = -1; private ringHeal: Flag;
  private wayD = el('b'); private wayE = el('div.way', el('i.wl', '‹'), el('div', glyph('med')), el('span', bind(el('em'), 'bName'), this.wayD), el('i.wr', '›')); private wayT = new Txt(this.wayD);
  private wayF = new Flag(this.wayE, 'show'); private wayH = new Flag(this.wayE, 'hot'); private wayL = new Flag(this.wayE, 'left'); private wayR = new Flag(this.wayE, 'right'); private boothCall!: Flag; private brgMid!: Flag; private mid = false;
  private foes = new Foes(); private sco: Flag; private armF: Flag; private holyF: Flag;
  private arcs: { e: HTMLElement; a: number; t: number; q: number }[] = []; private arcI = 0;
  private scope: HTMLElement; private scF: Flag; private scFov = 0; private scT: Txt;
  private vig = el('div.vig'); private vigQ = -1; private vigLow: Flag; private flash = el('div.hitflash');
  // bottom
  private slots: SlotV[]; private med: Quick; private adr: Quick; private frg: Quick; private smk: Quick;
  private gear: HTMLElement; private vestOn: Flag; private vestBad: Flag; private vestF = el('i'); private vestQ = -1; private helm: Flag;
  private won: HTMLElement; private wonN: Txt; private wonSum = 0; private wonT = 0; private lostE: HTMLElement; private lostN: Txt; private lostSum = 0; private lostT = 0; private pain = 0;
  private chips: [Chip, Chip, Chip];
  // lists
  private near: { e: HTMLElement; ic: Icon; n: Txt; s: Txt; on: Flag; id: number; key: string }[] = []; private more: Txt; private moreF: Flag; private moreV = 0;
  private boothE: HTMLElement; private boothF: Flag; private boothOn: Flag; private boothNo: Flag; private boothA: Txt; private boothB: Txt; private boothBar: HTMLElement; private boothId = -1; private boothV = '';
  private crateE: HTMLElement; private crateF: Flag; private crateId = -1;
  private feedE = el('div.feed'); private toasts = el('div.toasts');
  private stack = el('div.stack'); private queue: Notice[] = []; private cur: HTMLElement | null = null; private curT = 0;
  private stolE = el('div.stol'); private stolT = 0; private combo = 0; private comboT = 0;
  // para
  private altN: Txt; private altB = el('i'); private altV = -1; private altP: Txt; private altPV = '';
  private net: Txt; private netK = -1; private offF: Flag;
  private last: HudState | null = null; private king = false; private kingAgo = 99;

  readonly ride: RideHud;
  constructor(map: GameMap, h: UIHandlers, open: (p: 'shop' | 'map' | 'board' | 'menu') => void, touch: TouchState) {
    this.ride = new RideHud(h, touch, () => this.e.parentElement);
    const act = (a: Action) => h.action(a);
    // ---- clock cluster
    const dT = el('b');
    this.drainT = new Txt(dT);
    this.drainE = el('div.drain', glyph('down'), dT);
    this.drainF = new Flag(this.drainE, 'show'); this.drnF = new Flag(this.topE, 'drn'); this.rifF = new Flag(this.topE, 'rif');
    // five cells, a minute each: a fresh life is full. What a bullet takes stays pale for a moment
    this.lifeE = el('div.life');
    for (let i = 0; i < START_TIME / 60; i++) { const g = el('i.g'), f = el('i.f'); this.ghost.push(g); this.life.push(f); this.lifeE.append(el('div', g, f)); }
    this.clk = el('div.clk', el('div.plate', this.dg.e, this.lifeE), this.drainE, el('div.rchip', glyph('shop'), bind(el('span'), 'inRift')));
    this.lowF = new Flag(this.clk, 'low'); this.critF = new Flag(this.clk, 'crit'); this.riftF = new Flag(this.clk, 'rift');
    for (let i = 0; i < 3; i++) { const p = el('div.pop'); this.pops.push(p); this.clk.append(p); }
    const kn = el('b'), an = el('b');
    this.kN = new Txt(kn); this.aN = new Txt(an);
    this.kE = el('div.wing.wl', kn, bind(el('span'), 'kills'));
    // ---- compass
    const brg = el('b'); this.brg = new Txt(brg); this.brgE = brg;
    for (const [g, c] of [['shop', 'm-rift'], ['crown', 'm-king'], ['crate', 'm-crate'], ['pin', 'm-pin'], ['med', 'm-booth'], ...Array.from({ length: FEW - 1 }, () => ['person', 'm-foe'])]) {
      const d = el('span'), e = el('div.cm.' + c, glyph(g), d);
      this.cm.push({ e, d: new Txt(d), on: new Flag(e, 'show'), far: new Flag(e, 'far'), x: 1e9, dv: -1 });
    }
    this.boothCall = new Flag(this.cm[4].e, 'call'); this.brgMid = new Flag(brg, 'mid');
    this.cmp.append(el('div.cw', this.strip), el('u'), brg, ...this.cm.map((m) => m.e));
    const pl = el('div.place'); this.place = pl; this.placeT = new Txt(pl);
    // ---- minimap
    this.mini = new Mini(map, 100);
    const rl = el('span'), rt = el('b');
    this.riftL = new Txt(rl); this.riftT = new Txt(rt);
    this.riftE = el('div.rline', glyph('shop'), rl, rt);
    this.riftOn = new Flag(this.riftE, 'show'); this.riftA = new Flag(this.riftE, 'act');
    this.mapBtn = el('button.mini', this.mini.cv, el('em', 'N'), el('kbd', 'M'));
    this.leadEl = el('button.lead');
    for (let i = 0; i < 6; i++) {
      const r = el('i'), n = el('span'), tm = el('b'), e = el('div', r, n, tm);
      this.rows.push({ e, n: new Txt(n), t: new Txt(tm), r: new Txt(r), self: new Flag(e, 'self'), on: new Flag(e, 'show'), v: -1, rk: -1, tn: -1 });
      this.leadEl.append(e);
    }
    this.menuBtn = el('button.mbtn', glyph('menu'));
    tap(this.mapBtn, () => open('map')); tap(this.leadEl, () => open('board')); tap(this.menuBtn, () => open('menu'));
    // ---- aim
    this.xhF = new Flag(this.xh, 'show'); this.xhRed = new Flag(this.xh, 'red'); this.xhAds = new Flag(this.xh, 'ads'); this.xhC = new Flag(this.xh, 'circ'); this.xhB = new Flag(this.xh, 'blk');
    const rs = svg('<svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="25" class="bg"/><circle cx="30" cy="30" r="25" class="fg" pathLength="100"/></svg>');
    this.ringC = rs.lastElementChild as SVGCircleElement;
    const rtx = el('span'); this.ringT = new Txt(rtx);
    this.ring = el('div.ring', rs, rtx); this.ringOn = new Flag(this.ring, 'show'); this.ringHeal = new Flag(this.ring, 'heal');
    this.sco = new Flag(this.e, 'sco'); this.armF = new Flag(this.e, 'arm'); this.holyF = new Flag(this.e, 'holy');
    const arcBox = el('div.arcs');
    for (let i = 0; i < 5; i++) {
      const e = el('div.arc', svg('<svg viewBox="0 0 200 200"><path d="M58 18.500A92 92 0 0 1 142 18.500Q100 9 58 18.500z"/><path d="M58 18.500A92 92 0 0 1 142 18.500L139 23.500A86 86 0 0 0 61 23.500z"/><path d="M92 7.500 100 0l8 7.500z"/></svg>'));
      arcBox.append(e); this.arcs.push({ e, a: 0, t: 0, q: -1 });
    }
    const sct = el('b'); this.scT = new Txt(sct);
    this.scope = el('div.scope', el('div.sc-l'), el('div.sc-m'), el('div.sc-r'), sct);
    this.scF = new Flag(this.scope, 'show');
    this.vigLow = new Flag(this.vig, 'beat');
    // ---- bottom
    this.slots = [new SlotV(0, '1', act), new SlotV(1, '2', act), new SlotV(2, '3', act)];
    this.med = new Quick('med', 'H', 'med', act); this.adr = new Quick('adren', 'X', 'adren', act);
    this.frg = new Quick('frag', 'G', 'frag', act); this.smk = new Quick('smoke', 'T', 'smoke', act);
    // what he wears, not a second life: two small icons, the vest empties as it wears out
    const helm = el('div.gi', glyph('helmet')), vest = el('div.gi.gv', glyph('vest'), el('div', this.vestF, glyph('vest')));
    this.helm = new Flag(helm, 'show'); this.vestOn = new Flag(vest, 'show'); this.vestBad = new Flag(vest, 'bad');
    this.gear = el('div.gear', helm, vest);
    const wn = el('b'), ln = el('b'); this.wonN = new Txt(wn); this.lostN = new Txt(ln);
    this.won = el('div.xt.won', wn); this.lostE = el('div.xt.lost', ln);
    this.chips = [new Chip('shield', 'protect', SPAWN_PROTECT, 'c-prot'), new Chip('adren', 'adrenOn', ADREN_TIME, 'c-adr'), new Chip('pulse', 'pulseOn', PULSE_TIME, 'c-pul')];
    // ---- loot
    const nearBox = el('div.near', this.ride.prompt);
    this.crateE = el('button.crate', glyph('crate'), el('div', bind(el('b'), 'openCrate'), bind(el('span'), 'crateSub')), el('kbd', 'F'));
    this.crateF = new Flag(this.crateE, 'show');
    tap(this.crateE, () => { if (this.crateId >= 0) h.openCrate(this.crateId); });
    const ba = el('b'), bb = el('span'); this.boothA = new Txt(ba); this.boothB = new Txt(bb); this.boothBar = el('i');
    this.boothE = el('button.crate.booth', this.boothBar, glyph('hand'), el('div', ba, bb), el('kbd', 'F'));
    this.boothF = new Flag(this.boothE, 'show'); this.boothOn = new Flag(this.boothE, 'on'); this.boothNo = new Flag(this.boothE, 'no');
    tap(this.boothE, () => { if (this.boothId >= 0) h.touchBooth(this.boothId); });
    nearBox.append(this.boothE, this.crateE);
    for (let i = 0; i < 3; i++) {
      const ic = new Icon(), n = el('b'), s = el('span'), e = el('button.nr', ic.e, el('div', n, s), i ? null : el('kbd', 'F'));
      const r = { e, ic, n: new Txt(n), s: new Txt(s), on: new Flag(e, 'show'), id: -1, key: '' };
      tap(e, () => { if (r.id >= 0) h.pick(r.id); });
      this.near.push(r); nearBox.append(e);
    }
    const mr = el('div.more'); this.more = new Txt(mr); this.moreF = new Flag(mr, 'show'); nearBox.append(mr);
    // ---- parachute, network
    const an2 = el('b'), ap = el('span'); this.altN = new Txt(an2); this.altP = new Txt(ap);
    const alt = el('div.alt', el('div.track', this.altB), el('div.ax', bind(el('span'), 'altitude'), el('div', an2, el('em', 'm')), ap));
    const nt = el('span'), net = el('div.net', bind(el('b'), 'offline'), nt); this.net = new Txt(nt); this.offF = new Flag(net, 'off');

    this.stack.append(this.stolE);
    const add = (...k: Kid[]) => { for (const x of k) if (x) this.e.append(x); };
    this.under.append(this.scope, this.vig, this.flash);
    this.topE.append(this.kE, this.clk, el('div.wing.wr', an, bind(el('span'), 'alive')));
    add(arcBox, this.xh, this.hm, this.won, this.lostE, this.ring, this.foes.e, this.wayE,
      this.topE,
      this.cmp, this.place, this.stack,
      el('div.tl', this.mapBtn, this.riftE, this.leadEl), this.menuBtn, this.feedE,
      nearBox, el('div.lowbar', this.toasts, el('div.chips', ...this.chips.map((c) => c.e))),
      el('div.bot', this.med.e, this.adr.e, el('div.slots', ...this.slots.map((s) => s.e)), this.gear), this.frg.e, this.smk.e, this.ride.e,
      alt, bind(el('div.steer'), 'steer'), net,
      el('div.keyh', ...([['B', 'k_shop'], ['Tab', 'k_board'], ['Esc', 'k_menu']] as [string, Key][]).map(([k, l]) => el('div', el('kbd', k), bind(el('span'), l)))));
    this.drawStrip();
    onLang(() => {
      this.drawStrip(); this.slots.forEach((s) => s.lang()); this.near.forEach((n) => { n.key = ''; }); this.riftV = -1; this.placeId = ''; this.altPV = ''; this.kV = this.aV = -1;
    });
  }

  resize() { this.mini.resize(); this.drawStrip(); this.gap = -1; this.cx = 1e9; this.scFov = 0; }

  private drawStrip() {
    const c = this.strip, d = Math.min(2, devicePixelRatio || 1) * view.u, W = 520 * CMP_PX, H = 17;
    c.width = Math.round(W * d); c.height = Math.round(H * d);
    c.style.width = `calc(var(--u)*${W})`; c.style.height = `calc(var(--u)*${H})`;
    const g = c.getContext('2d')!;
    g.scale(d, d);
    g.fillStyle = '#f6efe1'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    const N = ['north', 'east', 'south', 'west'] as Key[];
    for (let a = -80; a <= 440; a += 5) { // degrees; strip starts at -80
      const x = (a + 80) * CMP_PX, k = ((a % 360) + 360) % 360;
      if (k % 90 === 0) { g.font = isBn() ? '700 12px "Deadline Bangla"' : '700 12px "Saira Variable"'; g.globalAlpha = 1; g.fillText(t(N[k / 90]), x, 12.5); }
      else if (k % 45 === 0) { g.globalAlpha = 0.8; g.fillRect(x - 0.6, 5, 1.2, 8); }
      else if (k % 15 === 0) { g.font = '500 8.5px "Saira Variable"'; g.globalAlpha = 0.72; g.fillText('' + k, x, 12); }
      else { g.globalAlpha = 0.42; g.fillRect(x - 0.5, 8, 1, 4); }
    }
  }

  private popAgo = 9; private popSum = 0; private brgE!: HTMLElement;
  /** Quick repeats in the same direction add up in one number instead of piling on top of each other. */
  private pop(sec: number) {
    // a purchase and a clock tick can arrive together: show the price, not the price plus one
    if (sec < 0) { const five = Math.round(sec / 5) * 5; if (five && Math.abs(sec - five) < 1.3) sec = five; }
    if (this.popAgo < 0.9 && sec > 0 === this.popSum > 0) { sec += this.popSum; this.popI--; }
    this.popAgo = 0; this.popSum = sec;
    replay(this.brgE, 'duck');
    const p = this.pops[this.popI++ % this.pops.length];
    p.textContent = (sec > 0 ? '+' : '\u2212') + clock(Math.abs(sec));
    p.className = 'pop ' + (sec > 0 ? 'up' : 'dn');
    replay(p, 'go');
  }

  /** New life: forget the previous fight. */
  reset() {
    this.wonT = this.lostT = 0.001; this.pain = this.ghostHold = 0; this.ghostV = 0;
    this.disp = this.prev = -1; this.hold = 0; this.combo = 0; this.queue.length = 0;
    this.cur?.remove(); this.cur = null; this.stolE.className = 'stol'; this.placeId = '';
    for (const a of this.arcs) { a.t = 0; }
    this.toasts.replaceChildren();
  }

  update(s: HudState, dt: number) {
    this.last = s;
    if (!(dt > 0)) dt = 0;
    const para = s.phase === 'para', alive = s.phase === 'alive', u = view.u;

    // ---- life clock
    this.stoleAgo += dt; this.popAgo += dt;
    if (this.disp < 0) { this.disp = s.time; this.prev = s.time; }
    const jump = s.time - this.prev;
    this.prev = s.time;
    // seconds won or lost to bullets are counted at the crosshair, where he is looking
    if (jump > 1.8 && this.stoleAgo > 1.2 && this.wonT < 0.8) this.pop(jump);
    else if (jump < -3 && this.lostT < 0.8) this.pop(jump);
    const diff = s.time - this.disp;
    if (this.hold > 0 && diff > 0) { this.hold -= dt; this.disp = Math.max(0, this.disp - dt * s.drain); }
    else if (Math.abs(diff) > 1.2) this.disp += diff * (1 - Math.exp(-dt * 7.5));
    else this.disp = s.time;
    this.dg.set(this.disp);
    const tn = tone(this.disp);
    if (tn !== this.toneV) { this.clk.classList.remove(TONE[Math.max(0, this.toneV)]); this.clk.classList.add(TONE[tn]); this.toneV = tn; }
    this.lowF.set(tn === 2 && this.disp > 0); this.critF.set(this.disp < 10 && this.disp > 0);
    this.cells(this.life, Math.round((clamp(this.disp / START_TIME, 0, 1)) * 200), this.lifeQ); this.lifeQ = Math.round(clamp(this.disp / START_TIME, 0, 1) * 200);
    if (this.ghostHold > 0) this.ghostHold -= dt; else this.ghostV += (this.disp - this.ghostV) * (1 - Math.exp(-dt * 5));
    if (this.ghostV < this.disp) this.ghostV = this.disp;
    const gq = Math.round(clamp(this.ghostV / START_TIME, 0, 1) * 200); this.cells(this.ghost, gq, this.ghostQ); this.ghostQ = gq;
    if (this.wonT > 0 && (this.wonT -= dt) <= 0) { this.wonSum = 0; this.won.classList.remove('on'); }
    if (this.lostT > 0 && (this.lostT -= dt) <= 0) { this.lostSum = 0; this.lostE.classList.remove('on'); }
    this.pain = Math.max(0, this.pain - dt * 0.55);
    if (s.drain !== this.drainV) { const was = this.drainV; this.drainV = s.drain; this.drainF.set(s.drain > 1); this.drnF.set(s.drain > 1); if (s.drain > 1) this.drainT.set('\u00d7' + s.drain); if (s.drain > Math.max(1, was)) this.notice('drain', '\u00d7' + s.drain); }
    this.riftF.set(s.inRift); this.rifF.set(s.inRift);

    // ---- becoming the richest is worth a moment
    const king = !!s.top[0]?.self;
    this.kingAgo += dt;
    if (king && !this.king && s.time > 420 && this.kingAgo > 60) { this.kingAgo = 0; this.notice('king'); }
    this.king = king;

    // ---- counters
    if (s.kills !== this.kV) { if (this.kV >= 0 && s.kills > this.kV) replay(this.kE, 'got'); this.kV = s.kills; this.kN.set('' + s.kills); }
    if (s.alive !== this.aV) { this.aV = s.alive; this.aN.set('' + s.alive); }

    // ---- compass
    const deg = (((-s.yaw * DEG) % 360) + 360) % 360, off = -(deg + 80) * CMP_PX * u;
    if (Math.abs(off - this.cx) > 0.2) { this.cx = off; this.strip.style.transform = `translateX(${off.toFixed(1)}px)`; }
    const bd = Math.round(deg) % 360; if (bd !== this.bv) { this.bv = bd; this.brg.set('' + bd); }
    let foe = 5; // the marks after the five named ones
    for (const b of s.blips) if (b.compass && foe < this.cm.length) this.mark(foe++, true, b.x, b.z, s);
    while (foe < this.cm.length) this.mark(foe++, false, 0, 0, s);
    let bx = 0, bz = 0, bOn = false, bCall = false, kx = 0, kz = 0, kOn = false, cxx = 0, cz = 0, cOn = false, cd = 1e9;
    for (const b of s.blips) {
      if (b.kind === 'booth') { bx = b.x; bz = b.z; bOn = true; bCall = !!b.fade; }
      else if (b.kind === 'king') { kx = b.x; kz = b.z; kOn = true; }
      else if (b.kind === 'crate') { const d = Math.hypot(b.x - s.x, b.z - s.z); if (d < cd) { cd = d; cxx = b.x; cz = b.z; cOn = true; } }
    }
    this.mid = false;
    this.mark(0, !!s.rift, s.rift ? s.rift.x : 0, s.rift ? s.rift.z : 0, s);
    this.mark(1, kOn, kx, kz, s); this.mark(2, cOn, cxx, cz, s); this.mark(3, MARK.on, MARK.x, MARK.z, s); this.mark(4, bOn, bx, bz, s); this.boothCall.set(bCall); this.brgMid.set(this.mid);

    // ---- place name
    const pl = placeAt(s.x, s.z), pid = pl ? pl.id : '-';
    if (pid !== this.placeId) { const first = this.placeId === ''; this.placeId = pid; if (pl && alive && !first && !this.cur && this.stolT <= 0) { this.placeT.set(isBn() ? pl.bn : pl.en); replay(this.place, 'go'); } }

    // ---- minimap block
    this.mini.draw(s, dt);
    this.riftOn.set(!!s.rift);
    if (s.rift) {
      const v = Math.ceil(s.rift.left) + (s.rift.active ? 5000 : 0);
      if (v !== this.riftV) { this.riftV = v; this.riftL.set(t(s.rift.active ? 'riftOn' : 'riftIn')); this.riftT.set(clock(s.rift.left)); this.riftA.set(s.rift.active); }
    }
    let seen = false;
    for (let i = 0; i < 6; i++) {
      const r = this.rows[i], d = i < 5 ? s.top[i] : null;
      if (i === 5) { // own rank when outside the top five
        const show = !seen && s.rank > 5;
        r.on.set(show);
        if (show) { r.self.set(true); if (r.rk !== s.rank) { r.rk = s.rank; r.r.set('' + s.rank); } r.n.set(t('you')); this.rowTime(r, this.disp); }
        break;
      }
      r.on.set(!!d);
      if (!d) continue;
      if (d.self) seen = true;
      if (r.rk !== i + 1) { r.rk = i + 1; r.r.set('' + (i + 1)); }
      r.self.set(d.self); r.n.set(d.name);
      this.rowTime(r, d.self ? this.disp : d.time);
    }

    // ---- crosshair, reload, target
    const w = s.slots[s.active], wd = w ? WEAPONS[w.w] : null;
    const show = alive && !s.scoped && !s.swim;
    this.xhF.set(show);
    if (show) {
      this.xhRed.set(!!s.target); this.xhAds.set(s.ads); this.xhC.set(wd?.cls === 'shotgun'); this.xhB.set(!!s.blocked);
      const gap = Math.round(clamp((Math.tan(s.spread) / Math.tan(s.fov / 2)) * view.h * 0.5, 2 * u, 90 * u) * 2) / 2;
      if (gap !== this.gap) { this.gap = gap; this.xh.style.setProperty('--g', gap + 'px'); }
    }
    const busy = alive ? (s.reload >= 0 ? s.reload : s.heal) : -1;
    this.ringOn.set(busy >= 0);
    if (busy >= 0) {
      const q = Math.round(busy * 100);
      if (q !== this.ringQ) { this.ringQ = q; this.ringC.style.strokeDasharray = q + ' 100'; }
      this.ringHeal.set(s.reload < 0); this.ringT.set(t(s.reload >= 0 ? 'reloading' : 'healing'));
    }
    this.foes.update(alive ? s.foes : [], dt);
    const go = alive && !s.booth ? s.way : null; this.wayF.set(!!go);
    if (go) { this.wayE.style.transform = `translate(${go.x.toFixed(1)}px, ${go.y.toFixed(1)}px) translate(-50%, -50%)`; this.wayT.set(go.d + ' m'); this.wayH.set(go.hot); this.wayL.set(go.side < 0); this.wayR.set(go.side > 0); }
    for (const a of this.arcs) if (a.t > 0) {
      a.t -= dt;
      const q = Math.round(-(a.a - s.yaw) * DEG);
      if (q !== a.q) { a.q = q; a.e.style.transform = `rotate(${q}deg)`; }
      a.e.style.opacity = a.t <= 0 ? '0' : a.t < 0.5 ? (a.t * 2).toFixed(2) : '1';
    }
    this.scF.set(s.scoped && alive); this.sco.set(s.scoped); this.armF.set(!!s.arm && alive); this.holyF.set(!!s.holy && alive);
    if (s.scoped && Math.abs(this.scFov - s.fov) > 0.004) this.reticle(s.fov, wd?.adsZoom ?? 4);

    // ---- vitals
    // red closes in from the edges after a hit, by how much of his life it took, and when little is left
    const vq = !alive ? 0 : Math.round(Math.max(this.pain, this.disp < 45 ? 0.25 + 0.6 * (1 - this.disp / 45) : 0) * 20);
    if (vq !== this.vigQ) { this.vigQ = vq; this.vig.style.opacity = '' + vq / 20; this.vigLow.set(vq > 8); }
    this.helm.set(s.helmet); this.vestOn.set(s.vest > 0);
    const wq = s.vest > 0 ? Math.round(clamp(s.armor / VEST_ARMOR[s.vest], 0, 1) * 24) : 0;
    if (wq !== this.vestQ) { this.vestQ = wq; this.vestF.parentElement!.style.clipPath = `inset(${((1 - wq / 24) * 100).toFixed(0)}% 0 0 0)`; this.vestBad.set(wq < 7); }
    for (let i = 0; i < 3; i++) this.slots[i].set(s.slots[i as 0 | 1 | 2], s.active === i);
    this.med.set(s.med, s.heal); this.adr.set(s.adren, s.adrenLeft > 0 ? s.adrenLeft / ADREN_TIME : -1); this.frg.set(s.frag); this.smk.set(s.smoke);
    this.chips[0].set(s.protectedFor); this.chips[1].set(s.adrenLeft); this.chips[2].set(s.pulseLeft);

    // ---- loot in reach
    const cr = alive ? s.crate : null;
    this.crateF.set(cr !== null); this.crateId = cr ?? -1;
    const bo = alive ? s.booth : null;
    this.boothF.set(!!bo); this.boothId = bo ? bo.id : -1;
    if (bo) {
      const on = bo.on >= 0; this.boothOn.set(on); this.boothNo.set(!on && bo.why !== 'ok'); this.boothBar.style.width = on ? (bo.on * 100).toFixed(1) + '%' : '0';
      const v = (on ? 'on' : bo.why) + Math.ceil(bo.give) + isBn(); if (v !== this.boothV) { this.boothV = v; this.boothA.set(t(on ? 'bOn' : bo.why === 'ok' ? 'bHand' : 'bName')); this.boothB.set(on || bo.why === 'ok' ? '+' + clock(Math.ceil(bo.give)) : t(bo.why === 'rich' ? 'bRich' : 'bUsed')); }
    }
    this.ride.update(s);
    const cap = cr !== null || s.car || bo ? 2 : 3, nn = alive ? s.near.length : 0;
    for (let i = 0; i < 3; i++) {
      const r = this.near[i], d = i < cap && i < nn ? s.near[i] : null;
      r.on.set(!!d);
      if (!d) { r.id = -1; continue; }
      if (r.id !== d.id || !r.key) {
        r.id = d.id; r.key = d.kind;
        r.ic.set(d.kind); r.n.set(itemName(d.kind));
        const gd = d.kind[0] === 'w' ? WEAPONS[+d.kind[1]] : null;
        r.s.set(gd ? t(('c_' + gd.cls) as Key) : d.kind === 'time' ? '+' + clock(d.amount) : d.amount > 1 ? '\u00d7' + d.amount : '');
        r.e.classList.toggle('time', d.kind === 'time');
      }
    }
    const mv = Math.max(0, nn - cap); if (mv !== this.moreV) { this.moreV = mv; this.moreF.set(mv > 0); this.more.set('+' + mv); }

    // ---- parachute
    if (para) {
      const a = Math.max(0, Math.round(s.altitude));
      if (a !== this.altV) { this.altV = a; this.altN.set('' + a); this.altB.style.transform = `translateY(${(-clamp(a / 95, 0, 1) * 100).toFixed(1)}%)`; }
      const key = pid === '-' ? (s.y - s.altitude < 0.3 ? '~' : '-') : pid;
      if (key !== this.altPV) { this.altPV = key; this.altP.set(key === '~' ? t('sea') : key === '-' ? t('wild') : isBn() ? pl!.bn : pl!.en); }
    }
    const nk = Math.round(s.ping) * 1000 + Math.round(s.fps);
    if (nk !== this.netK) { this.netK = nk; this.net.set((s.offline ? '' : Math.round(s.ping) + ' ms  ') + Math.round(s.fps) + ' fps'); }
    this.offF.set(s.offline);

    // ---- queue of notices, combo window
    if (this.cur) { this.curT -= dt; if (this.curT <= 0 || (this.queue.length && this.curT < 1)) { const e = this.cur; this.cur = null; e.classList.add('out'); setTimeout(() => e.remove(), 260); } }
    if (!this.cur && this.queue.length) this.showNotice(this.queue.shift()!);
    if (this.comboT > 0) this.comboT -= dt;
    if (this.stolT > 0) { this.stolT -= dt; if (this.stolT <= 0) { this.stolE.classList.remove('show'); } }
  }

  private rowTime(r: { e: HTMLElement; t: Txt; v: number; tn: number }, sec: number) {
    const v = sec < 30 ? Math.floor(sec) : Math.ceil(sec - 0.001);
    if (v === r.v) return;
    r.v = v; r.t.set(clock(v));
    const k = tone(sec); if (k !== r.tn) { r.e.classList.remove(TONE[Math.max(0, r.tn)]); r.e.classList.add(TONE[k]); r.tn = k; }
  }

  private mark(i: number, on: boolean, x: number, z: number, s: HudState) {
    const m = this.cm[i];
    m.on.set(on);
    if (!on) return;
    const dx = x - s.x, dz = z - s.z, a = -angDelta(s.yaw, Math.atan2(-dx, -dz)) * DEG; // + is right of view
    m.far.set(a < -56 || a > 56); if (i > 2 && i < 5 && Math.abs(a) < 8) this.mid = true; // its metres stand where the bearing is written
    const px = Math.round(clamp(a, -56, 56) * CMP_PX * view.u * 2) / 2;
    if (px !== m.x) { m.x = px; m.e.style.transform = `translateX(${px}px)`; }
    const d = Math.round(Math.hypot(dx, dz)); if (d !== m.dv) { m.dv = d; m.d.set(d + 'm'); }
  }

  /** Mil-spaced reticle for the current field of view. */
  private reticle(fov: number, zoom: number) {
    this.scFov = fov;
    const R = 186, mil = (0.001 / Math.tan(fov / 2)) * 200; // the drawing is 400 units for the full stage height
    let step = 5; while (mil * step < 9) step += 5; // keep marks readable
    let p = '', dots = '', num = '';
    for (let k = 1; ; k++) {
      const d = k * step * mil; if (d > R * 0.62) break;
      const L = k % 2 ? 2.6 : 5;
      p += `M${d} ${-L}V${L}M${-d} ${-L}V${L}M${-L} ${d}H${L}M${-L} ${-d}H${L}`;
      if (k % 2 === 0) num += `<text x="8" y="${(d + 2.6).toFixed(1)}">${k * step}</text>`;
    }
    dots = `<circle r="1.300" class="dot"/>`;
    const post = R * 0.66;
    this.scope.children[1].innerHTML = `<svg viewBox="-200 -200 400 400"><defs><radialGradient id="scg" r=".5"><stop offset=".86" stop-color="#000" stop-opacity="0"/><stop offset=".965" stop-color="#000" stop-opacity=".62"/><stop offset="1" stop-color="#000"/></radialGradient></defs>
<path d="M-201-201H201V201H-201z M0-${R}A${R} ${R} 0 1 0 0 ${R}A${R} ${R} 0 1 0 0-${R}z" fill="#040403" fill-rule="evenodd"/><circle r="${R + 0.5}" fill="url(#scg)"/>
<path d="M4 0H${post}M-4 0H-${post}M0 4V${post}M0-4V-${post}${p}" class="ln"/><path d="M${post} 0H${R}M-${post} 0H-${R}M0 ${post}V${R}" class="post"/>${dots}<g class="nm">${num}</g></svg>`;
    this.scT.set(zoom + '\u00d7');
  }

  // ---------------------------------------------------------------- events
  /** Scales a row of cells to q of 200. */
  private cells(c: HTMLElement[], q: number, was: number) {
    if (q === was) return;
    const n = c.length, per = 200 / n;
    for (let i = 0; i < n; i++) c[i].style.transform = `scaleX(${clamp((q - i * per) / per, 0, 1)})`;
  }
  hitmarker(k: 'body' | 'head' | 'armor' | 'kill', sec = 0) {
    this.hm.className = 'hm ' + k; replay(this.hm, 'go');
    if (sec < 1) return;
    this.wonSum += sec; this.wonT = 1.5; this.wonN.set('+' + clock(this.wonSum));
    this.won.className = 'xt won on ' + k; replay(this.won, 'go'); replay(this.clk, 'win');
  }
  hurt(rel: number, sec: number) {
    if (sec >= 1) {
      this.lostSum += sec; this.lostT = 1.8; this.lostN.set('\u2212' + clock(this.lostSum));
      this.lostE.className = 'xt lost on'; replay(this.lostE, 'go'); replay(this.clk, 'lose');
      this.ghostHold = 0.55; this.pain = Math.min(1, this.pain + 0.25 + 0.9 * (sec / (sec + Math.max(20, this.disp))));
    }
    const amount = sec / 2.5;
    const yaw = this.last?.yaw ?? 0, a = this.arcs[this.arcI++ % this.arcs.length];
    a.a = yaw + rel; a.t = 1.6; a.q = 1e9;
    a.e.style.setProperty('--s', '' + clamp(0.8 + amount / 70, 0.85, 1.35));
    this.flash.style.setProperty('--a', '' + clamp(0.25 + amount / 60, 0.3, 0.9));
    replay(this.flash, 'go');
  }
  stole(sec: number, victim: string, head: boolean) {
    // no victim: a time orb from the ground, not a kill
    if (victim) { this.wonT = 0.001; this.combo = this.comboT > 0 ? this.combo + 1 : 1; this.comboT = 9; }
    this.stoleAgo = 0;
    if (!victim) this.hold = 0.95; // the orb's time lands on the clock when its digits do; a victim's came with the bullets
    const big = sec >= 300, hl = this.combo >= 4 ? 'kill4' : this.combo === 3 ? 'kill3' : this.combo === 2 ? 'kill2' : 'kill';
    this.stolE.replaceChildren(
      victim ? el('div.sk', el('b', t(hl as Key)), el('span', victim)) : '',
      el('div.sn', glyph('shop'), el('b', '+' + clock(sec))),
      head ? el('div.shs', glyph('kill'), el('span', t('headshot')), el('b', '+' + clock(HEADSHOT_BONUS))) : '');
    this.stolE.className = 'stol' + (big ? ' big' : '');
    replay(this.stolE, 'show'); this.place.classList.remove('go'); // same spot on the screen
    this.stolT = 2.1;
    setTimeout(() => replay(this.clk, 'hit'), 900);
  }
  feed(k: { killer: string | null; victim: string; w: KillWith; head: boolean; stolen: number; mine: 'killer' | 'victim' | null }) {
    const e = el('div.fd');
    if (k.mine) e.classList.add(k.mine === 'killer' ? 'mk' : 'mv');
    if (k.w === 'time' || !k.killer) e.append(el('span', k.victim), k.w === 'time' ? glyph('shop', 'tg') : new Icon(typeof k.w === 'number' ? 'w' + k.w : k.w).e, el('em', k.w === 'time' ? t('timeout') : ''));
    else {
      e.append(el('span.a', k.killer), new Icon(typeof k.w === 'number' ? 'w' + k.w : k.w).e);
      if (k.head) e.append(glyph('kill', 'hd'));
      e.append(el('span', k.victim));
      if (k.stolen > 0 && k.mine === 'killer') e.append(el('b', '+' + clock(k.stolen))); // what others win from each other is nobody's business here
    }
    this.feedE.append(e);
    while (this.feedE.childElementCount > 5) this.feedE.firstElementChild!.remove();
    setTimeout(() => { e.classList.add('out'); setTimeout(() => e.remove(), 400); }, k.mine ? 8000 : 5500);
  }
  toast(msg: string, kind: 'info' | 'good' | 'warn') {
    for (const c of Array.from(this.toasts.children)) if (c.textContent === msg && !c.classList.contains('out')) c.remove();
    const e = el('div.to.' + kind, el('span', msg));
    this.toasts.append(e);
    while (this.toasts.childElementCount > 2) this.toasts.firstElementChild!.remove();
    setTimeout(() => { e.classList.add('out'); setTimeout(() => e.remove(), 300); }, 2300);
  }
  notice(key: string, arg?: string) {
    const M: Record<string, [string, string]> = {
      riftSoon: ['shop', 't-g'], riftOpen: ['shop', 't-g'], riftEnd: ['shop', ''], airdrop: ['crate', 't-s'], king: ['crown', 't-k'],
      drain: ['down', 't-a'], offline: ['wifi', ''], reconnect: ['wifi', 't-r'], lowTime: ['clock', 't-r'], fell: ['kill', 't-r'],
      holy_baitul: ['hand', ''], holy_mosque: ['hand', ''], holy_temple: ['hand', ''], holy_church: ['hand', ''], holy_shrine: ['hand', ''], holy_leaders: ['hand', ''], holy_minar: ['hand', ''], holy_eidgah: ['hand', ''],
    };
    const [icon, cls] = M[key] ?? ['clock', ''];
    const title = key === 'king' && !arg ? t('n_kingYou') : t(('n_' + key) as Key, arg ?? '');
    const n = { key, title, sub: key === 'fell' && arg ? t('n_fellBy2', arg) : t(('n_' + key + '2') as Key), icon, cls, hold: key === 'fell' ? 6 : key === 'riftEnd' || key === 'reconnect' ? 2.4 : 3.6 };
    const i = this.queue.findIndex((q) => q.key === key);
    if (i >= 0) this.queue[i] = n; else { this.queue.push(n); if (this.queue.length > 3) this.queue.shift(); }
  }
  private showNotice(n: Notice) {
    const e = el(n.cls ? 'div.nt.' + n.cls : 'div.nt', el('div.nh', glyph(n.icon), el('b', n.title)), el('span', n.sub));
    this.stack.prepend(e); this.place.classList.remove('go');
    this.cur = e; this.curT = n.hold;
  }
}
