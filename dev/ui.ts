/**
 * UI bench: the whole interface on a painted backdrop with an animated fake match.
 *   ?phase=menu|connecting|para|alive|dead &panel=shop|map|board|menu &lang=bn|en &touch (phone controls)
 *   &time=252 &scoped=1 &rift=in|open|soon &drain=2 &low=1 &left=1 &near=3 &crate=1 &target=1 &ads=1 &reload=0.4 &heal=0.5
 *   &ev=stole,feed,notice:king,toast,hurt,hit:kill   &bg=bright|dark   &inset=47 (fake notch)   &still=1 (no motion)   &sheet (icons)
 * window.ui, window.st (state), window.log (handler calls) and window.ev(name) are for scripted tests.
 */
import type { HudState, Settings } from '../src/contracts';
import { getMap } from '../shared/map';
import { GLYPHS, Icon, glyph } from '../src/ui/icons';
import { createUI } from '../src/ui/ui';
import { initViewport, onViewChange, view } from '../src/ui/viewport';
import { WEAPONS } from '../shared/items';

const P = new URLSearchParams(location.search), n = (k: string, d: number) => (P.has(k) ? +P.get(k)! : d);
const stage = document.getElementById('stage')!;
const G = globalThis as unknown as Record<string, unknown>;

if (P.has('sheet')) sheet(); else bench();

function bench() {
  const saved: Partial<Settings> = { name: P.get('name') ?? 'Rafi_7', leftFire: P.has('left'), skin: 2 };
  if (P.has('lang')) saved.lang = P.get('lang') as 'bn' | 'en';
  if (!P.has('keep')) localStorage.setItem('deadline.settings', JSON.stringify({ lang: 'en', ...saved }));
  initViewport(stage);
  backdrop();
  if (P.has('inset')) { const i = n('inset', 47); addEventListener('load', () => 0); queueMicrotask(() => { const k = stage.querySelector('.kui') as HTMLElement; k.style.setProperty('--il', i + 'px'); k.style.setProperty('--ir', i + 'px'); k.style.setProperty('--ib', '21px'); }); }

  const log: unknown[][] = [], put = (...a: unknown[]) => { log.push(a); };
  const ui = createUI(stage, getMap(), {
    play: (a) => put('play', a, !!navigator.userActivation?.isActive), action: (a) => { put('action', a); act(a); }, pick: (i) => put('pick', i), openCrate: (i) => put('crate', i), touchBooth: (i) => put('booth', i),
    buy: (i) => { put('buy', i); s.time -= 45; }, settings: (x) => put('settings', { ...x }), room: (a, c) => console.log('room', a, c), quit: () => put('quit'), click: () => put('click'),
  });
  const time = n('time', 252), drain = n('drain', 1);
  const s: HudState = {
    phase: (P.get('phase') as HudState['phase']) ?? 'alive', time, drain, inRift: P.get('rift') === 'in', protectedFor: n('prot', 0),
    armor: n('armor', 118), vest: n('vest', 3), helmet: true,
    slots: [{ w: n('g0', 4) as 4, mag: n('mag', 24), reserve: 120 }, P.has('g1') && !n('g1', 0) ? null : { w: n('g1', 6) as 6, mag: 5, reserve: 15 }, { w: 1, mag: 15, reserve: 60 }], active: n('active', 0) as 0,
    reload: n('reload', -1), heal: n('heal', -1), med: 2, frag: 1, smoke: n('smoke', 0), adren: 1, adrenLeft: n('adr', 0), pulseLeft: n('pulse', 0),
    near: ([{ id: 11, kind: 'w7', amount: 75, dist: 1 }, { id: 12, kind: 'time', amount: 134, dist: 1.4 }, { id: 13, kind: 'vest2', amount: 1, dist: 1.6 }, { id: 14, kind: 'med', amount: 2, dist: 2 }, { id: 15, kind: 'ammo', amount: 1, dist: 2 }] as HudState['near']).slice(0, n('near', 0)),
    crate: P.has('crate') ? 77 : null, booth: P.has('booth') ? { id: 1, give: 90, on: n('hand', -1), why: (P.get('booth') || 'ok') as 'ok' } : null, car: null, ride: null, crouch: false, ads: P.has('ads') || P.has('scoped'), scoped: P.has('scoped'), swim: false,
    spread: n('spread', 0.024), fov: P.has('scoped') ? (70 / 57.3) / WEAPONS[n('active', 0) ? 6 : 5].adsZoom : 70 / 57.3,
    x: n('x', 30), y: 6, z: n('z', 34), yaw: n('yaw', 0.7), altitude: n('alt', 62), alive: 24, online: 25, kills: 3, rank: n('rank', 7),
    blips: [{ x: 52, z: 10, kind: 'enemy', yaw: 1.2 }, { x: 8, z: 60, kind: 'shot', fade: 0.7 }, { x: -60, z: -30, kind: 'king' }, { x: 70, z: 62, kind: 'crate' }, ...(time < 60 ? [{ x: 8, z: -20, kind: 'booth' as const }] : [])],
    rift: P.get('rift') === 'none' ? null : { x: 60, z: -20, active: P.get('rift') === 'in' || P.get('rift') === 'open', left: 42 },
    target: P.has('target'), foes: P.has('target') ? [{ id: 1, name: 'Shakib_BD', sec: n('bait', 172), x: innerWidth * 0.51, y: innerHeight * 0.42 }, { id: 2, name: '', sec: 24, x: innerWidth * 0.62, y: innerHeight * 0.46 }] : [],
    top: [['NightWolf', 1124, 9], ['তানভীর', 846, 6], ['Shakib_BD', 372, 4], ['Mim', 301, 2], ['Boss-Rakib-007', 288, 3], ['Jony', 262, 1], [saved.name!, time, 3], ['Tuhin', 188, 0], ['Arif', 96, 1], ['Sumon', 24, 0]].map(([name, tm, k], i) => ({ id: i, name: name as string, time: tm as number, kills: k as number, self: i === 6 })),
    ping: 38, fps: 60, offline: P.has('offline'),
  };
  if (P.has('selftop')) s.top[1].self = true;
  function act(a: string) { if (a === 'slot0') s.active = 0; if (a === 'slot1') s.active = 1; if (a === 'slot2') s.active = 2; if (a === 'nextGun') s.active = s.active ? 0 : 1; if (a === 'reload') s.reload = 0; }

  const EV: Record<string, (a?: string) => void> = {
    stole: (a) => { const v = a ? +a : 252; ui.stole(v, 'Shakib_BD', true); s.time += v + 10; ui.hitmarker('kill'); },
    feed: () => {
      ui.feed({ killer: 'NightWolf', victim: 'তানভীর', w: 6, head: true, stolen: 412, mine: null });
      ui.feed({ killer: null, victim: 'Sumon', w: 'time', head: false, stolen: 0, mine: null });
      ui.feed({ killer: 'Jony', victim: 'Boss-Rakib-007', w: 'frag', head: false, stolen: 95, mine: null });
      ui.feed({ killer: s.top[6].name, victim: 'Shakib_BD', w: 4, head: true, stolen: 252, mine: 'killer' });
    },
    notice: (a) => ui.notice((a ?? 'riftOpen') as 'king', a === 'king' ? 'NightWolf' : a === 'drain' ? '\u00d71.5' : undefined),
    toast: () => { ui.toast('Bagh-47', 'good'); ui.toast(P.get('lang') === 'bn' ? 'গুলি শেষ' : 'No ammo', 'warn'); },
    hurt: (a) => { const v = +(a ?? 55); ui.hurt(0.6, v); s.time = Math.max(1, s.time - v); },
    hit: (a) => { const v = a === 'head' ? 110 : 55; ui.hitmarker((a ?? 'body') as 'body', v); s.time += v; },
    gain: () => { s.time += 30; }, spend: () => { s.time -= 45; },
    load: (a) => ui.loading(+(a ?? 0.5)), err: (a) => ui.loading(0.05, a ?? 'failed'), msg: (a) => ui.toast(a ?? 'time', 'warn'),
  };
  Object.assign(G, { ui, st: s, log, view, ev: (k: string, a?: string) => EV[k](a) });
  if (s.phase === 'dead') ui.death(P.has('timeout') ? { killer: null, weapon: null, head: false, lost: 0, survived: 402, kills: 3, bestTime: 611, reason: 'time' } : { killer: P.get('killer') ?? 'NightWolf', weapon: 'w6', head: true, lost: 252, survived: 402, kills: 3, bestTime: 611, reason: 'shot' });

  let last = performance.now(), T = 0;
  const still = P.has('still');
  const frame = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; T += dt;
    if (!still) {
      s.time = Math.max(0, s.time - dt * s.drain); s.yaw = n('yaw', 0.7) + Math.sin(T * 0.5) * 0.12; s.spread = n('spread', 0.024) * (1 + Math.max(0, Math.sin(T * 5)) * 0.5);
      if (s.rift) s.rift.left = Math.max(0, s.rift.left - dt);
      if (s.reload >= 0 && !P.has('reload')) { s.reload += dt / 2; if (s.reload >= 1) s.reload = -1; }
      s.x += Math.sin(T * 0.3) * dt * 3;
    }
    if (ui.touch.lookX || ui.touch.lookY) { (G.look as number[] | undefined) ??= [0, 0]; const l = G.look as number[]; l[0] += ui.touch.lookX; l[1] += ui.touch.lookY; ui.touch.lookX = ui.touch.lookY = 0; }
    ui.update(s, dt);
    requestAnimationFrame(frame);
  };
  ui.setPhase(s.phase);
  requestAnimationFrame(frame);
  if (P.has('panel')) ui.toggle(P.get('panel') as 'shop', true);
  const evs = (P.get('ev') ?? '').split(',').filter(Boolean);
  setTimeout(() => evs.forEach((e) => { const [k, a] = e.split(':'); EV[k](a); }), n('evat', 700));
}

/** A blurred golden-hour landscape with a figure where the player stands. */
function backdrop() {
  const c = document.createElement('canvas'); c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  stage.prepend(c);
  const bright = P.get('bg') === 'bright', dark = P.get('bg') === 'dark';
  const draw = () => {
    const W = (c.width = view.w), H = (c.height = view.h), g = c.getContext('2d')!;
    const sky = g.createLinearGradient(0, 0, 0, H * 0.55);
    (bright ? ['#dfeaf0', '#fff4dc'] : dark ? ['#1a2830', '#4c4636'] : ['#6f9db4', '#f2d3a0']).forEach((x, i) => sky.addColorStop(i, x));
    g.filter = 'blur(5px)';
    g.fillStyle = sky; g.fillRect(-20, -20, W + 40, H + 40);
    let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (const [y, col, a] of [[0.46, '#8fa58f', 40], [0.5, '#5f7d57', 26]] as const) { g.fillStyle = bright ? '#b9c9a8' : col; g.beginPath(); g.moveTo(-20, H); for (let x = -20; x <= W + 40; x += 24) g.lineTo(x, H * y - Math.sin(x / 130 + y * 40) * a * 0.6 - rnd() * 8); g.lineTo(W + 20, H); g.fill(); }
    const gr = g.createLinearGradient(0, H * 0.52, 0, H); (bright ? ['#d8c690', '#c9b078'] : ['#9a8a55', '#574a2c']).forEach((x, i) => gr.addColorStop(i, x));
    g.fillStyle = gr; g.fillRect(-20, H * 0.53, W + 40, H);
    for (let i = 0; i < 26; i++) { g.fillStyle = ['#b5653a', '#d9c49a', '#7b8f6a', '#46603c', '#c9b28a'][i % 5]; const x = rnd() * W, w = 30 + rnd() * 110, h = 20 + rnd() * 80; g.fillRect(x, H * 0.56 - h, w, h); }
    g.filter = 'blur(1.5px)';
    const menu = ['menu', 'dead'].includes(P.get('phase') ?? ''), cx = menu ? W * 0.5 + 34 * view.u : W * 0.44, fh = menu ? H * 0.74 : H * 0.5, base = menu ? H * 0.88 : H * 0.98;
    g.fillStyle = '#3c4a3a'; g.beginPath(); g.ellipse(cx, base - fh * 0.92, fh * 0.065, fh * 0.08, 0, 0, 7); g.fill();
    g.fillStyle = '#7a3b2a'; g.fillRect(cx - fh * 0.14, base - fh * 0.83, fh * 0.28, fh * 0.4); g.fillStyle = '#39424c'; g.fillRect(cx - fh * 0.12, base - fh * 0.45, fh * 0.1, fh * 0.45); g.fillRect(cx + fh * 0.02, base - fh * 0.45, fh * 0.1, fh * 0.45);
  };
  draw(); onViewChange(draw);
}

function sheet() {
  const d = document.body;
  d.style.cssText = 'background:#1a1814;color:#f4ecdd;font:11px sans-serif;overflow:auto';
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px;padding:10px';
  for (const g of GLYPHS) { const c = document.createElement('div'); c.style.cssText = 'width:80px;text-align:center'; const a = glyph(g); a.style.cssText = 'width:56px;height:56px'; const b = glyph(g); b.style.cssText = 'width:18px;height:18px'; c.append(a, b, g); row.append(c); }
  for (let i = 1; i < 8; i++) { const c = document.createElement('div'); c.style.cssText = 'width:300px'; const a = new Icon('w' + i).e; (a.firstElementChild as HTMLElement).style.cssText = 'width:256px;height:88px'; c.append(a, 'w' + i); row.append(c); }
  d.append(row);
}
