/**
 * Dhaka Deadline interface: lobby, HUD, touch controls, shop, map, scoreboard, settings, death screen.
 *
 * Keyboard: the game owns it. This file only listens for typing in the name field and, while the shop is open,
 * the number keys (first number picks the row, second buys). Those events are stopped before the game sees them.
 * Panel buttons on screen (shop, map, board, menu) open their panel here directly and do not call handlers.action.
 */
import '@fontsource/chakra-petch/latin-700.css';
import './ui.css';
import type { DeathInfo, GameMap, HudState, Phase, Settings, TouchState, UIApi, UIHandlers } from '../contracts';
import { SKIN_COUNT } from '../../shared/skins';
import { el, setTapSound } from './dom';
import { Hud } from './hud';
import { bind, onLang, setLang, t, type Key } from './i18n';
import { Install } from './install';
import { cleanName, drop as zone, Board, Death, Loader, MapPanel, Menu, Pause, Shop } from './panels';
import { RoomSheet } from './room';
import { TouchPad } from './touch';
import { onViewChange, view } from './viewport';

export { setIconProvider } from './icons';
export { setSkinNames } from './panels';
export { setLang, t } from './i18n';

const STORE = 'deadline.settings';
export function loadSettings(): Settings {
  const lang: Settings['lang'] = (navigator.language || '').toLowerCase().startsWith('bn') ? 'bn' : 'en';
  const d: Settings = { name: '', skin: Math.floor(Math.random() * SKIN_COUNT), quality: 'auto', sens: 1, adsSens: 0.8, invertY: false, volume: 0.8, music: 0.5, lang, aimAssist: true, leftFire: false };
  try {
    const o = JSON.parse(localStorage.getItem(STORE) ?? '{}') as Record<string, unknown>;
    for (const k of Object.keys(d) as (keyof Settings)[]) if (typeof o[k] === typeof d[k]) (d as unknown as Record<string, unknown>)[k] = o[k];
  } catch { /* private mode or damaged data: defaults */ }
  if (d.lang !== 'bn') d.lang = 'en';
  if (!['auto', 'low', 'mid', 'high'].includes(d.quality)) d.quality = 'auto';
  const num = (v: number, a: number, b: number, z: number) => (Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : z);
  d.sens = num(d.sens, 0.2, 3, 1); d.adsSens = num(d.adsSens, 0.2, 2, 0.8); d.volume = num(d.volume, 0, 1, 0.8); d.music = num(d.music, 0, 1, 0.5);
  d.skin = Math.floor(num(d.skin, 0, SKIN_COUNT - 1, 0));
  d.name = cleanName(d.name) || (d.lang === 'bn' ? 'প্লেয়ার' : 'Player') + Math.floor(1000 + Math.random() * 9000);
  return d;
}

export function createUI(stage: HTMLElement, map: GameMap, h: UIHandlers): UIApi {
  const settings = loadSettings();
  const touch: TouchState = { mx: 0, mz: 0, sprint: false, lookX: 0, lookY: 0, fire: false, ads: false, jump: false, crouch: false, gas: false, brake: false, horn: false };
  setTapSound(() => h.click());
  setLang(settings.lang);

  const root = el('div.kui');
  type P = 'shop' | 'map' | 'board' | 'menu' | 'room' | 'install';
  let phase: Phase = 'menu', open: P | null = null, last: HudState | null = null, held = false;
  const store = () => { try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch { /* storage blocked */ } };
  const save = () => {
    store();
    if (root.classList.contains('bn') !== (settings.lang === 'bn')) { root.classList.toggle('bn', settings.lang === 'bn'); setLang(settings.lang); pause.draw(); }
    menu.draw();
    h.settings(settings);
  };

  const hud = new Hud(map, h, (p) => toggle(p), touch);
  const pad = new TouchPad(touch, h, () => toggle('shop'));
  const shop = new Shop(h, () => toggle('shop', false), (why) => say(why, 'warn'));
  const mapP = new MapPanel(map, () => toggle('map', false));
  const board = new Board(() => toggle('board', false));
  const death = new Death(map, h);
  const install = new Install(() => toggle('install', true), () => toggle('install', false), (k) => say(t(k), 'good'));
  const menu = new Menu(map, settings, save, h, () => toggle('menu', true), () => toggle('room', true), root, install.button);
  const pause = new Pause(settings, save, () => toggle('menu', false), h, root);
  const rooms = new RoomSheet(h, () => toggle('room', false), root);
  const loader = new Loader();
  const shade = el('div.shade');
  shade.addEventListener('pointerdown', (e) => { if (open && e.target === shade) toggle(open, false); });
  const conn = el('div.conn', el('i'), bind(el('span'), 'connecting'));
  const panels: Record<P, HTMLElement> = { shop: shop.e, map: mapP.e, board: board.e, menu: pause.e, room: rooms.e, install: install.e };
  root.classList.toggle('bn', settings.lang === 'bn');
  root.append(hud.under, pad.e, hud.e, menu.e, death.e, shade, shop.e, mapP.e, board.e, pause.e, rooms.e, install.e, conn, loader.e);
  stage.append(root);
  store();
  menu.draw();

  // outside a match the HUD is hidden, so messages get their own place at the top
  const gt = el('div.gt');
  root.append(gt);
  const SAY: Record<string, Key> = { shown: 'm_shown', time: 'm_time', full: 'm_full', idle: 'm_idle', seat: 'm_seat', block: 'm_block', rich: 'm_rich', used: 'm_used' };
  function say(m: string, k: 'info' | 'good' | 'warn') {
    const x = SAY[m] ? t(SAY[m]) : m.startsWith('holy') ? t(m as Key) : m;
    if (open === 'shop' && k === 'warn') { shop.why(x); return; }
    if (inGame()) { hud.toast(x, k); return; }
    const e = el('div.to.' + k, el('span', x));
    gt.replaceChildren(e);
    setTimeout(() => { e.classList.add('out'); setTimeout(() => e.remove(), 300); }, 4500);
  }

  const inGame = () => phase === 'para' || phase === 'alive';
  function toggle(p: P, want?: boolean) {
    if (p === 'menu' && want === undefined && (open === 'room' || open === 'install')) p = open; // Escape closes what is open
    const on = want ?? open !== p;
    if (!on && open !== p) return;
    if (on && ((p === 'shop' && phase !== 'alive') || ((p === 'room' || p === 'install') && phase !== 'menu') || (p !== 'menu' && p !== 'room' && p !== 'install' && !inGame() && phase !== 'dead'))) return;
    if (open) panels[open].classList.remove('show');
    open = on ? p : null;
    if (open) panels[open].classList.add('show');
    root.dataset.panel = open ?? '';
    if (open === 'menu') pause.draw();
    if (open === 'room') rooms.clear();
    if (open === 'map') mapP.map.fit();
    if (open === 'shop') { shop.opened(); if (last) shop.update(last); }
    if (open === 'board' && last) board.update(last);
    if (open) { pad.release(false); hud.ride.release(); }
  }
  function setPhase(p: Phase) {
    if (p === phase && root.dataset.phase === p) return;
    const fresh = p === 'para' && phase !== 'alive';
    phase = p;
    root.dataset.phase = p;
    if (open) toggle(open, false);
    pad.release();
    if (fresh || p === 'menu') hud.reset();
    if (p === 'menu') { menu.draw(); menu.map.fit(); }
    if (p === 'dead') death.map.fit();
  }

  // ---- browser gestures that must never reach a game
  const block = (e: Event) => { if (e.cancelable) e.preventDefault(); };
  for (const n of ['contextmenu', 'selectstart', 'dragstart', 'gesturestart', 'gesturechange', 'dblclick']) stage.addEventListener(n, (e) => { if (!(e.target instanceof HTMLInputElement)) e.preventDefault(); });
  // stops iOS magnifier, double-tap zoom and rubber banding; pointer events still arrive
  stage.addEventListener('touchstart', (e) => { if (!(e.target instanceof HTMLInputElement)) block(e); }, { passive: false });
  document.addEventListener('touchmove', block, { passive: false });
  const drop = () => { pad.release(false); hud.ride.release(); };
  addEventListener('blur', drop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) drop(); });
  addEventListener('keydown', (e) => {
    if (open !== 'shop' || e.target instanceof HTMLInputElement || e.ctrlKey || e.metaKey || e.altKey) return;
    const m = /^(?:Digit|Numpad)([0-9])$/.exec(e.code);
    if (m && !e.repeat) shop.key(+m[1]);
    if (m) { e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);

  onViewChange(() => { hud.resize(); pad.release(false); requestAnimationFrame(refit); });
  function refit() { if (phase === 'menu' || phase === 'connecting') menu.map.fit(); if (phase === 'dead') death.map.fit(); if (open === 'map') mapP.map.fit(); }
  onLang(() => { document.documentElement.lang = settings.lang; });
  document.documentElement.lang = settings.lang;
  void Promise.all([document.fonts?.load('700 12px "Saira Variable"', 'N0'), document.fonts?.load('700 12px "Deadline Bangla"', 'উ')]).then(() => hud.resize()).catch(() => {});

  setPhase('menu');
  requestAnimationFrame(refit);

  return {
    touch, settings,
    // on a phone the shop leaves the stick free, so you can keep moving while you buy
    get clock() { return inGame() && phase !== 'dead' ? hud.shown : -1; },
    get modal() { return phase === 'menu' || phase === 'connecting' || phase === 'dead' || (open === 'shop' && !view.touch) || open === 'map' || open === 'menu'; },
    setPhase,
    update(s, dt) {
      last = s;
      if (s.phase !== phase) setPhase(s.phase);
      if (phase === 'menu') { menu.count(s.online); return; }
      if (phase === 'dead') { death.update(dt); if (open === 'map') mapP.update(s, dt); else if (open === 'board') board.update(s); return; }
      if (!inGame()) return;
      hud.update(s, dt);
      if (view.touch) pad.update(s, settings.leftFire);
      if (open === 'shop') shop.update(s); else if (open === 'map') mapP.update(s, dt); else if (open === 'board') board.update(s);
    },
    feed: (k) => hud.feed(k),
    hitmarker: (k, sec) => hud.hitmarker(k, sec),
    hurt: (r, a) => hud.hurt(r, a),
    stole: (s, v, x) => hud.stole(s, v, x),
    toast: (m, k = 'info') => say(m, k),
    notice: (k, a) => { if (phase !== 'menu') hud.notice(k, a); }, // in the lobby of a room the match goes on unseen
    death(d: DeathInfo) { death.show(d); },
    room(v) {
      root.classList.toggle('in-room', !!v); root.classList.toggle('ready', v?.state === 'ready');
      menu.room.set(v); pause.room.set(v);
      if (zone.room !== !!v) { zone.room = !!v; zone.subs.forEach((f) => f()); }
      if (v && open === 'room') toggle('room', false);
    },
    toggle,
    loading: (p, l) => { menu.wait(p); if (held || l) loader.set(p, l); if (p >= 1) held = false; },
    hold() { held = true; loader.set(menu.late); },
    mapReady: refit,
  };
}
