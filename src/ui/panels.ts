/** Shop, map, scoreboard, settings, death screen, lobby and loader. */
import type { DeathInfo, GameMap, HudState, Settings, UIHandlers } from '../contracts';
import { CAP, SHOP, VEST_ARMOR, type ShopCat, type ShopItem } from '../../shared/items';
import { MIN_AFTER_BUY, RESPAWN_DELAY, START_TIME } from '../../shared/constants';
import { SKIN_COUNT } from '../../shared/skins';
import { AREAS } from '../../shared/map/terrain';
import { clamp } from '../../shared/math';
import { clock, el, Flag, replay, stageRect, tap, tone, TONE, Txt } from './dom';
import { bind, isBn, onLang, t, type Key } from './i18n';
import { glyph, Icon } from './icons';
import { keys, topField } from './field';
import { RoomBar, RoomCard } from './room';
import { itemName } from './hud';
import { BigMap } from './mapview';
import { goFullscreen, toStage, view } from './viewport';

/** The word stands on its own deadline: a life bar that is running out. */
const brand = () => el('div.brand', el('span', 'DHAKA'), el('b', 'DEADLINE'), el('i'));
const hook = (s: string) => el('kbd', s);

// ================================================================ shop
interface Tile { it: ShopItem; e: HTMLElement; after: Txt; tag: Txt; off: Flag; poor: Flag; own: Flag; a: number; state: string }
export class Shop {
  readonly e = el('div.shop');
  private tiles: Tile[] = [];
  private now: Txt; private nowE: HTMLElement; private v = -1; private tn = -1;
  private cat = -1; private rows: HTMLElement[] = [];
  constructor(private h: UIHandlers, close: () => void, private deny: (why: 'time' | 'full') => void) {
    const n = el('b'); this.now = new Txt(n); this.nowE = el('div.sclk', glyph('shop'), n);
    const x = el('button.x', glyph('close')); tap(x, close);
    this.e.append(el('div.shd', el('div', bind(el('b'), 'shopT'), this.sub), this.nowE, x));
    const sub = () => { this.sub.textContent = t('shopSub'); this.sub.classList.remove('why'); }; sub(); onLang(sub); this.calm = sub;
    (['gun', 'gear', 'use'] as ShopCat[]).forEach((c, ci) => {
      const items = SHOP.filter((i) => i.cat === c), row = el('div.sg.sg-' + c);
      items.forEach((it, i) => {
        const nm = el('span'), after = el('em'), tag = el('u'), ic = new Icon(it.kind);
        const e = el('button.st', hook('' + (i + 1)), ic.e, nm, el('div.pr', el('b', '\u2212' + clock(it.cost)), after), tag);
        const name = () => { nm.textContent = itemName(it.kind); }; name(); onLang(name);
        const tl: Tile = { it, e, after: new Txt(after), tag: new Txt(tag), off: new Flag(e, 'off'), poor: new Flag(e, 'poor'), own: new Flag(e, 'own'), a: -1, state: '' };
        tap(e, () => this.buy(tl), { quiet: true });
        this.tiles.push(tl); row.append(e);
      });
      const box = el('div.sc', el('div.sh', hook('' + (ci + 1)), bind(el('b'), ('c_' + c) as Key)), row);
      this.rows.push(box); this.e.append(box);
    });
    this.e.append(bind(el('div.sft'), 'shopKeys'));
    onLang(() => { for (const t of this.tiles) t.state = ''; });
  }
  private sub = el('span'); private calm = () => {}; private subT = 0;
  /** The reason a purchase failed appears in the header, where the eyes already are. */
  why(text: string) { this.sub.textContent = text; replay(this.sub, 'why'); clearTimeout(this.subT); this.subT = window.setTimeout(this.calm, 2600); }
  opened() { this.pick(-1); clearTimeout(this.subT); this.calm(); }
  private pick(c: number) { this.cat = c; this.rows.forEach((r, i) => r.classList.toggle('sel', i === c)); this.e.classList.toggle('kb', c >= 0); }
  /** Counter-Strike style: first number is the row, second is the item. */
  key(n: number): boolean {
    if (n < 1) return false;
    if (this.cat < 0) { if (n > 3) return false; this.pick(n - 1); return true; }
    const c = (['gun', 'gear', 'use'] as ShopCat[])[this.cat], tl = this.tiles.filter((t) => t.it.cat === c)[n - 1];
    if (tl) { this.buy(tl); this.pick(-1); }
    return true;
  }
  private buy(tl: Tile) {
    if (tl.off.on) { replay(tl.e, 'deny'); this.deny(tl.poor.on ? 'time' : 'full'); return; }
    replay(tl.e, 'done');
    this.h.buy(tl.it.id);
  }
  /** Same rules as the server, so nobody pays for nothing. */
  private blocked(it: ShopItem, s: HudState): Key | 'lower' | null {
    switch (it.kind) {
      case 'med': return s.med >= CAP.med ? 'full' : null;
      case 'frag': return s.frag >= CAP.frag ? 'full' : null;
      case 'smoke': return s.smoke >= CAP.smoke ? 'full' : null;
      case 'adren': return s.adren >= CAP.adren ? 'full' : null;
      case 'helmet': return s.helmet ? 'worn' : null;
      case 'vest1': case 'vest2': case 'vest3': { const v = +it.kind[4]; return v < s.vest ? 'lower' : s.armor >= VEST_ARMOR[v] - 1 ? 'worn' : null; }
      default: return null;
    }
  }
  update(s: HudState) {
    const v = Math.ceil(s.time);
    if (v !== this.v) { this.v = v; this.now.set(clock(v)); const k = tone(s.time); if (k !== this.tn) { this.nowE.classList.remove(TONE[Math.max(0, this.tn)]); this.nowE.classList.add(TONE[k]); this.tn = k; } }
    for (const tl of this.tiles) {
      const left = v - tl.it.cost, poor = s.time - tl.it.cost < MIN_AFTER_BUY, b = this.blocked(tl.it, s);
      tl.off.set(poor || !!b); tl.poor.set(poor && !b);
      if (left !== tl.a) { tl.a = left; tl.after.set(poor ? '' : clock(left)); }
      const own = tl.it.cat === 'gun' && s.slots.some((q) => q !== null && 'w' + q.w === tl.it.kind), st = b ?? (own ? 'owned' : '');
      if (st !== tl.state || !st) { tl.state = st; tl.tag.set(st === 'lower' ? '' : st ? t(st as Key) : this.count(tl.it, s)); }
      tl.own.set(!!st && st !== 'lower');
    }
  }
  private count(it: ShopItem, s: HudState): string {
    const n = it.kind === 'med' ? s.med : it.kind === 'frag' ? s.frag : it.kind === 'smoke' ? s.smoke : it.kind === 'adren' ? s.adren : 0;
    return n ? X[n] : '';
  }
}
const X = ['', '\u00d71', '\u00d72', '\u00d73', '\u00d74', '\u00d75'];

// ================================================================ full map
export class MapPanel {
  readonly e = el('div.pmap');
  readonly map: BigMap;
  private clk: Txt; private clkE: HTMLElement; private tn = -1; private rift: Txt;
  constructor(m: GameMap, close: () => void) {
    this.map = new BigMap(m, 'live');
    const x = el('button.x', glyph('close')); tap(x, close);
    const cb = el('b'), rb = el('b');
    this.clk = new Txt(cb); this.clkE = el('div.lclk', glyph('shop'), cb); this.rift = new Txt(rb);
    const L = (g: string, k: Key, c: string) => el('div.' + c, g === 'dot' ? el('i') : glyph(g), bind(el('span'), k));
    this.e.append(this.map.e, el('div.leg', el('div.lh', bind(el('b'), 'map'), x), this.clkE,
      L('nav', 'l_you', 'k-you'), L('dot', 'l_enemy', 'k-en'), L('dot', 'l_shot', 'k-shot'), L('crown', 'l_king', 'k-king'), L('crate', 'l_crate', 'k-crate'), L('shop', 'l_rift', 'k-rift'), L('med', 'l_booth', 'k-rift'), L('pin', 'l_mark', 'k-pin'),
      bind(el('p'), 'mapHint')));
    this.e.querySelector('.k-rift')!.append(rb);
  }
  update(s: HudState, dt: number) {
    this.clk.set(clock(s.time)); this.rift.set(s.rift ? clock(s.rift.left) : '');
    const k = tone(s.time); if (k !== this.tn) { this.clkE.classList.remove(TONE[Math.max(0, this.tn)]); this.clkE.classList.add(TONE[k]); this.tn = k; }
    this.map.draw(s, dt);
  }
}

// ================================================================ scoreboard
export class Board {
  readonly e = el('div.board');
  private rows: { e: HTMLElement; on: Flag; self: Flag; r: Txt; n: Txt; k: Txt; t: Txt; tn: number }[] = [];
  private al: Txt; private on: Txt; private ki: Txt; private rk: Txt;
  constructor(close: () => void) {
    const st = (k: Key) => { const b = el('b'); return [el('div', b, bind(el('span'), k)), new Txt(b)] as const; };
    const [a, at] = st('alive'), [o, ot] = st('online'), [k, kt] = st('kills'), [r, rt] = st('yourRank');
    this.al = at; this.on = ot; this.ki = kt; this.rk = rt;
    const x = el('button.x', glyph('close')); tap(x, close);
    const list = el('div.bl', el('div.br.hd', el('i', '#'), bind(el('span'), 'player'), bind(el('em'), 'kills'), bind(el('b'), 'time')));
    for (let i = 0; i < 10; i++) {
      const ri = el('i'), n = el('span'), kl = el('em'), tm = el('b'), e = el('div.br', ri, n, kl, tm);
      this.rows.push({ e, on: new Flag(e, 'show'), self: new Flag(e, 'self'), r: new Txt(ri), n: new Txt(n), k: new Txt(kl), t: new Txt(tm), tn: -1 });
      list.append(e);
    }
    this.e.append(el('div.bh', bind(el('b'), 'board'), x), list, el('div.bs', r, k, a, o));
  }
  update(s: HudState) {
    this.al.set('' + s.alive); this.on.set('' + s.online); this.ki.set('' + s.kills); this.rk.set('#' + s.rank);
    this.rows.forEach((r, i) => {
      const d = s.top[i];
      r.on.set(!!d);
      if (!d) return;
      r.self.set(d.self); r.r.set('' + (i + 1)); r.n.set(d.name); r.k.set('' + d.kills); r.t.set(clock(d.time));
      const k = tone(d.time); if (k !== r.tn) { r.e.classList.remove(TONE[Math.max(0, r.tn)]); r.e.classList.add(TONE[k]); r.tn = k; }
    });
  }
}

// ================================================================ settings and pause
class Slider {
  readonly e: HTMLElement; private f = el('i'); private k = el('u'); private n: Txt;
  constructor(private min: number, private max: number, step: number, private fmt: (v: number) => string, private get: () => number, private set: (v: number) => void) {
    const tr = el('div.tr', this.f, this.k), n = el('b');
    this.n = new Txt(n);
    this.e = el('div.sl', tr, n);
    let id = -1;
    const at = (ev: PointerEvent) => {
      const r = stageRect(tr), p = toStage(ev.clientX, ev.clientY), q = clamp((p.x - r.x) / r.w, 0, 1);
      const v = Math.round((min + q * (max - min)) / step) * step;
      if (Math.abs(v - this.get()) > 1e-6) { this.set(+v.toFixed(3)); this.draw(); }
    };
    this.e.addEventListener('pointerdown', (ev) => { id = ev.pointerId; try { this.e.setPointerCapture(id); } catch { /* synthetic */ } this.e.classList.add('on'); at(ev); });
    this.e.addEventListener('pointermove', (ev) => { if (ev.pointerId === id) at(ev); });
    const up = (ev: PointerEvent) => { if (ev.pointerId === id) { id = -1; this.e.classList.remove('on'); } };
    this.e.addEventListener('pointerup', up); this.e.addEventListener('pointercancel', up);
  }
  draw() { const v = this.get(), q = clamp((v - this.min) / (this.max - this.min), 0, 1) * 100; this.f.style.width = q + '%'; this.k.style.left = q + '%'; this.n.set(this.fmt(v)); }
}
class Seg<T extends string | boolean> {
  readonly e = el('div.seg'); private b: [T, HTMLElement][] = [];
  constructor(opts: [T, Key | null, string?][], private get: () => T, set: (v: T) => void) {
    for (const [v, k, raw] of opts) {
      const b = el('button'); if (k) bind(b, k); else b.textContent = raw ?? '';
      tap(b, () => { if (this.get() !== v) { set(v); this.draw(); } });
      this.b.push([v, b]); this.e.append(b);
    }
  }
  draw() { for (const [v, b] of this.b) b.classList.toggle('sel', v === this.get()); }
}
/** Name entry. On phones a bar at the top edge, so it stays visible above the keyboard. */
export class NameField {
  readonly e = el('div.name');
  private input = el<HTMLInputElement>('input');
  constructor(private s: Settings, private save: () => void, private root: HTMLElement) {
    const i = this.input;
    i.type = 'text'; i.maxLength = 16; i.autocomplete = 'off'; i.spellcheck = false; i.setAttribute('enterkeyhint', 'done'); i.setAttribute('autocapitalize', 'off');
    bind(i, 'nameHint', 'placeholder');
    const shown = el('b');
    this.txt = new Txt(shown);
    this.e.append(i, shown, glyph('edit'));
    i.addEventListener('blur', () => this.commit(i.value));
    keys(i);
    this.e.addEventListener('pointerup', () => { if (view.touch) this.overlay(); else i.focus(); });
    this.draw();
  }
  private txt: Txt;
  draw() { if (document.activeElement !== this.input) this.input.value = this.s.name; this.txt.set(this.s.name); }
  private commit(v: string) {
    const n = cleanName(v);
    if (n && n !== this.s.name) { this.s.name = n; this.save(); }
    this.draw();
  }
  private overlay() { topField(this.root, 'name', this.s.name, 16, (v) => this.commit(v)); }
}
export const cleanName = (v: string) => v.replace(/[\u0000-\u001f\u007f<>&"'`\u200b-\u200f\u202a-\u202e\u2060-\u206f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16);

export class Pause {
  readonly e = el('div.pause');
  private ctl: { draw(): void }[] = [];
  private quitT: ReturnType<typeof setTimeout> | undefined;
  private quit: HTMLElement; readonly room: RoomBar;
  constructor(s: Settings, save: () => void, close: () => void, h: UIHandlers, root: HTMLElement) {
    const num = <K extends 'sens' | 'adsSens' | 'volume' | 'music'>(k: K, min: number, max: number, step: number, pct: boolean) =>
      this.reg(new Slider(min, max, step, (v) => (pct ? Math.round(v * 100) + '' : v.toFixed(2)), () => s[k], (v) => { s[k] = v; save(); })).e;
    const bool = (k: 'invertY' | 'aimAssist' | 'leftFire') => this.reg(new Seg<boolean>([[false, 'offS'], [true, 'on']], () => s[k], (v) => { s[k] = v; save(); })).e;
    const row = (k: Key, c: HTMLElement, cls = '') => el('div.row' + cls, bind(el('span'), k), c);
    const name = this.reg(new NameField(s, save, root));
    const q = this.reg(new Seg<Settings['quality']>([['auto', 'q_auto'], ['low', 'q_low'], ['mid', 'q_mid'], ['high', 'q_high']], () => s.quality, (v) => { s.quality = v; save(); }));
    const lang = this.reg(new Seg<Settings['lang']>([['bn', null, 'বাংলা'], ['en', null, 'English']], () => s.lang, (v) => { s.lang = v; save(); }));
    const pgS = el('div.pg.pg-s',
      el('div', row('s_name', name.e), row('s_lang', lang.e), el('div.row', el('div.rl', bind(el('span'), 's_quality'), bind(el('em.hint'), 'q_hint')), q.e), row('s_vol', num('volume', 0, 1, 0.01, true)), row('s_music', num('music', 0, 1, 0.01, true))),
      el('div', row('s_sens', num('sens', 0.2, 3, 0.05, false)), row('s_ads', num('adsSens', 0.2, 2, 0.05, false)), row('s_assist', bool('aimAssist')), row('s_left', bool('leftFire'), '.only-touch'), row('s_invert', bool('invertY'))));
    const K = (k: Key, ...caps: (string | [Key])[]) => el('div.kr', bind(el('span'), k), el('div', ...caps.map((c) => (typeof c === 'string' ? hook(c) : bind(el('kbd'), c[0])))));
    const pgK = el('div.pg.pg-k',
      el('div', K('k_move', 'W', 'A', 'S', 'D'), K('k_sprint', 'Shift'), K('k_jump', ['space']), K('k_crouch', 'C'), K('k_aim', ['mouseR']), K('k_fire', ['mouseL'])),
      el('div', K('k_reload', 'R'), K('k_pick', 'F'), K('k_ride', 'E'), K('k_guns', '1', '2', '3', 'Q'), K('k_frag', 'G'), K('k_smoke', 'T'), K('k_heal', 'H')),
      el('div', K('k_adren', 'X'), K('k_shop', 'B'), K('k_map', 'M'), K('k_board', 'Tab'), K('k_menu', 'Esc')));
    const tabs: [HTMLElement, HTMLElement][] = [[bind(el('button'), 'settings'), pgS], [bind(el('button'), 'controls'), pgK]];
    const show = (i: number) => tabs.forEach(([b, p], j) => { b.classList.toggle('sel', i === j); p.classList.toggle('show', i === j); });
    tabs.forEach(([b], i) => tap(b, () => show(i))); show(0);
    this.quit = el('button.btn.quit', glyph('door'), bind(el('span'), 'quit'), bind(el('em'), 'quit2'));
    tap(this.quit, () => {
      if (this.quit.classList.contains('sure')) { this.quit.classList.remove('sure'); h.quit(); return; }
      this.quit.classList.add('sure'); clearTimeout(this.quitT); this.quitT = setTimeout(() => this.quit.classList.remove('sure'), 2600);
    });
    const back = el('button.btn.go', bind(el('span.in-game'), 'resume'), bind(el('span.in-lobby'), 'done')); tap(back, close);
    const x = el('button.x', glyph('close')); tap(x, close);
    this.room = new RoomBar(root);
    this.e.append(el('div.ph', el('div.tabs', tabs[0][0], tabs[1][0]), bind(el('span.live'), 'noPause'), x), pgS, pgK, el('div.pf', this.quit, this.room.e, back));
  }
  private reg<T extends { draw(): void }>(c: T): T { this.ctl.push(c); return c; }
  draw() { for (const c of this.ctl) c.draw(); this.quit.classList.remove('sure'); }
}

// ================================================================ drop zone picker (lobby and death screen share one choice)
export const drop = { area: null as string | null, room: false, subs: [] as (() => void)[] };
function picker(m: GameMap) {
  const map = new BigMap(m, 'pick', (id) => set(drop.area === id ? null : id));
  const lab = el('b'), rt = el('span'), rnd = el('button.rnd', glyph('swap'), rt);
  const set = (id: string | null) => { drop.area = id; drop.subs.forEach((f) => f()); };
  const draw = () => {
    map.select(drop.area);
    const a = AREAS.find((q) => q.id === drop.area);
    const any = rt.textContent = t(drop.room ? 'r_near' : 'random'); // in a room whoever does not choose lands where the others are
    lab.textContent = a ? (isBn() ? a.bn : a.en) : any;
    rnd.classList.toggle('sel', !a);
  };
  tap(rnd, () => set(null));
  drop.subs.push(draw); onLang(draw); draw();
  return { e: el('div.pick', el('div.pkh', bind(el('span'), 'drop'), lab), map.e, rnd), map };
}

// ================================================================ death
export class Death {
  readonly e = el('div.death');
  private left = 0; private lv = -1; private go: HTMLElement; private cd: Txt; private body = el('div.dl'); readonly map: BigMap;
  private info: DeathInfo | null = null;
  constructor(m: GameMap, h: UIHandlers) {
    const p = picker(m); this.map = p.map;
    const cd = el('i'); this.cd = new Txt(cd);
    this.go = el('button.btn.go.big', bind(el('span'), 'again'), cd);
    tap(this.go, () => { if (this.left <= 0) h.play(drop.area); });
    const lobby = el('button.btn.gho', glyph('door'), bind(el('span'), 'lobby')); tap(lobby, () => h.quit());
    this.e.append(this.body, lobby, el('div.dr', p.e, this.go));
    onLang(() => { if (this.info) this.fill(this.info); });
  }
  show(d: DeathInfo) { this.left = RESPAWN_DELAY; this.lv = -1; this.info = d; this.fill(d); }
  private fill(d: DeathInfo) {
    const own = d.reason === 'time' || d.reason === 'self' || !d.killer;
    const st = (v: string, k: Key, c = '') => el('div' + c, el('b', v), bind(el('span'), k));
    this.body.replaceChildren(
      el('div.dt', t(('d_' + d.reason) as Key)),
      own ? el('div.dk', el('p', t(d.reason === 'self' ? 'd_selfWhy' : 'd_timeWhy')))
        : el('div.dk', el('span', t('d_by')), el('b', d.killer!), el('div.dw', new Icon(d.weapon ?? 'frag').e, el('em', itemName(d.weapon ?? 'frag')), d.head ? el('div.hs', glyph('kill'), t('headshot')) : '')),
      d.lost > 0 ? el('div.dx', el('span', t('d_lost')), el('b', '\u2212' + clock(d.lost)), el('em', t(d.killer && d.reason !== 'self' ? 'd_took' : 'd_spill'))) : '',
      el('div.ds', st(clock(d.survived), 'd_survived'), st('' + d.kills, 'd_kills'), st(clock(d.bestTime), 'd_best', '.tm')));
    replay(this.body, 'in');
  }
  update(dt: number) {
    if (this.left > 0) this.left -= dt;
    const v = Math.ceil(Math.max(0, this.left));
    if (v !== this.lv) { this.lv = v; this.cd.set(v ? '' + v : ''); this.go.classList.toggle('wait', v > 0); }
  }
}

// ================================================================ lobby
let skinNames: { name: string; bn: string }[] = [];
const skinSubs: (() => void)[] = [];
/** Outfit names for the lobby: pass SKINS from the characters module. */
export function setSkinNames(n: { name: string; bn: string }[]) { skinNames = n; skinSubs.forEach((f) => f()); }

export class Menu {
  readonly e = el('div.menu');
  readonly map: BigMap;
  readonly room: RoomCard;
  private live: Txt; private nameF: NameField; private lang: Seg<Settings['lang']>; private on = -1; private skin: () => void;
  constructor(m: GameMap, s: Settings, save: () => void, h: UIHandlers, openSettings: () => void, openRoom: () => void, root: HTMLElement, install: HTMLElement) {
    this.nameF = new NameField(s, save, root);
    const how = (n: number, icon: Node, k: Key) => el('li', el('i', icon), bind(el('span'), k));
    const c5 = el('b', clock(START_TIME));
    const p = picker(m); this.map = p.map;
    const sk = el('b'), no = el('em');
    this.skin = () => {
      const q = skinNames[s.skin]; sk.textContent = q ? (isBn() ? q.bn : q.name) : t('outfitN', s.skin + 1);
      no.textContent = `${s.skin + 1}/${SKIN_COUNT}`;
    };
    const turn = (d: number) => { s.skin = (s.skin + d + SKIN_COUNT) % SKIN_COUNT; this.skin(); save(); };
    const pv = el('button.ar', glyph('prev')), nx = el('button.ar', glyph('next'));
    tap(pv, () => turn(-1)); tap(nx, () => turn(1));
    skinSubs.push(this.skin); onLang(this.skin); this.skin();
    const play = el('button.btn.go.big.play', bind(el('span.rm-o'), 'play'), bind(el('span.rm-i'), 'r_drop')), room = el('button.btn.rb', glyph('users'), bind(el('span'), 'room'));
    tap(room, openRoom); this.room = new RoomCard(h, openRoom, root);
    // plain release handler: the full screen request must sit directly inside the tap
    tap(play, () => { if (view.touch) void goFullscreen(); h.play(drop.area); });
    const gear = el('button.ibtn', glyph('menu')), fs = el('button.ibtn', glyph('full'));
    tap(gear, openSettings);
    tap(fs, () => { if (document.fullscreenElement) void document.exitFullscreen(); else void goFullscreen(); });
    this.lang = new Seg<Settings['lang']>([['bn', null, 'বাং'], ['en', null, 'EN']], () => s.lang, (v) => { s.lang = v; save(); });
    const lv = el('span.rm-o'); this.live = new Txt(lv);
    this.e.append(
      el('div.ml', brand(), bind(el('p.tag'), 'tagline'),
        el('ol.how', bind(el('h3'), 'how'), how(1, c5, 'how1'), how(2, glyph('kill'), 'how2'), how(3, new Icon('w4').e, 'how3')),
        this.room.e,
        el('div.nm', bind(el('label'), 'name'), this.nameF.e)),
      el('div.fit', pv, el('div', bind(el('span'), 'outfit'), sk, no), nx),
      el('div.mt', install, this.lang.e, fs, gear),
      el('div.mr', p.e, el('div.lv', el('i'), bind(el('span.rm-i'), 'r_only'), lv), el('div.go2', room, play)));
    onLang(() => { this.on = -1; this.count(0); });
    this.count(0);
  }
  draw() { this.nameF.draw(); this.lang.draw(); this.skin(); }
  /** How much of the world is here, 0..1. Before 1 the menu says so where it otherwise says that the match is live, and the bar of the name fills. */
  late = 0;
  wait(p: number) { this.late = p; this.on = -1; this.count(0); const b = this.e.querySelector<HTMLElement>('.brand i')!.style; if (p < 1) b.setProperty('--f', `${Math.round(p * 71)}%`); else b.removeProperty('--f'); }
  count(n: number) { if (n === this.on) return; this.on = n; if (this.late < 1) { this.live.set(`${t('charging')}  ${Math.round(this.late * 100)}%`); return; } this.live.set(n > 1 ? t('liveN', n) : t('live')); }
}

// ================================================================ loader
export class Loader {
  readonly e = el('div.load');
  private n: Txt; private f = el('i'); private l: Txt; private v = -1; private shown = 0; private p = 0; private raf = 0;
  constructor() {
    const n = el('b'), l = el('span'); this.n = new Txt(n); this.l = new Txt(l);
    const again = el('button.btn.go', bind(el('span'), 'retry')); tap(again, () => location.reload());
    this.e.append(brand(), el('div.lc', n), el('div.lb', this.f), l, el('div.lerr', this.et, this.ed, again));
    onLang(() => { if (this.bad) this.fail(this.bad); });
  }
  private et = el('b'); private ed = el('p'); private bad: 'webgl' | 'failed' | null = null;
  private fail(k: 'webgl' | 'failed') {
    this.bad = k;
    cancelAnimationFrame(this.raf); this.raf = 0;
    this.et.textContent = t(k === 'webgl' ? 'e_webgl' : 'e_failed'); this.ed.textContent = t(k === 'webgl' ? 'e_webgl2' : 'e_failed2');
    this.e.classList.add('show', 'bad'); this.e.classList.remove('out');
  }
  /** label 'webgl' or 'failed' turns the loader into a full-stop message; any other label is shown as it is. */
  set(p: number, label?: string) {
    if (label === 'webgl' || label === 'failed') { this.fail(label); return; }
    if (this.bad) return;
    this.p = p; this.l.set(label ?? t('charging'));
    if (p < 1) { this.e.classList.add('show'); this.e.classList.remove('out'); }
    if (!this.raf) this.raf = requestAnimationFrame(this.step);
  }
  /** The clock fills from 0:00 to 5:00 while files arrive. */
  private step = () => {
    this.raf = 0;
    this.shown += (this.p - this.shown) * 0.18;
    if (this.p - this.shown < 0.004) this.shown = this.p;
    const v = Math.round(this.shown * START_TIME);
    if (v !== this.v) { this.v = v; this.n.set(clock(v)); this.f.style.transform = `scaleX(${v / START_TIME})`; }
    if (this.shown >= 1) { this.e.classList.add('out'); setTimeout(() => { if (this.p >= 1) this.e.classList.remove('show', 'out'); }, 420); return; }
    if (this.shown !== this.p) this.raf = requestAnimationFrame(this.step);
  };
}

