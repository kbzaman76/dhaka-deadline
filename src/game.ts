/** The client: owns the scene, the local fighter, everyone else's interpolated bodies, and the frame loop. */
import { BOOTH, BOOTH_BELOW, BOOTH_CALL, BOOTH_GIVES, BOOTH_SEC, boothAt, nearestBooth, standAt, type Booth } from '../shared/booths';
import type { BoothsApi } from './render/booths';
import type { PeopleApi } from './render/city/people';
import type { CitySound } from './audio/city';
import * as THREE from 'three';
import {
  AIRDROP_FALL, CROUCH_H, EYE_CROUCH, EYE_STAND, INTERP_DELAY, PICK_RANGE, RADIUS, SPEED_SPRINT, STAND_H, drainRate, RIFT_RADIUS,
} from '../shared/constants';
import { ADREN_SPEED, MED_TIME, NADE_FUSE, PULSE_RANGE, SHOP, SMOKE_TIME, WEAPONS, type AmmoType, type LootKind, type WeaponClass, type WeaponDef, type WeaponId } from '../shared/items';
import type { Surface } from '../shared/colliders';
import { AREAS, type GameMap } from '../shared/map';
import { angDelta, clamp, damp, lerp, lerpAngle } from '../shared/math';
import { NADE_SPEED, stepNade, type NadeState } from '../shared/nade';
import { bodyHit, newMove, rayBody, stepMove, type MoveInput } from '../shared/physics';
import { F, encodeDrive, encodeInput, encodeShot, pelletDirs, spreadDir, unpackItems, type InvMsg, type RiftRow, type S2C, type SnapEnt, type Snapshot } from '../shared/protocol';
import type { Action, AudioApi, Blip, CharPose, CharacterApi, FxApi, GroundItem, HudState, ObjectsApi, Phase, Settings, UIApi, UIHandlers } from './contracts';
import { Input } from './input';
import { Link } from './net/link';
import { Room } from './room';
import { shown } from '../shared/room';
import { guessQuality, type Quality, type QualityName } from './quality';
import { SUN_DIR } from './render/look';
import { Rides, type Car } from './ride';
import { view } from './ui/viewport';
import { FoeTags } from './foetags';
import { holyAt, holyNote, holyRay, holyShot, type Holy, type HolyKind } from '../shared/map/dhaka/holy';
import { SMOKE_FUSE, holyNade } from '../shared/holy-nade';
import { RIDE_GUNS, seatPos } from '../shared/vehicle';

type V3 = THREE.Vector3;
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

interface Remote {
  id: number; name: string; skin: number;
  buf: { t: number; s: SnapEnt }[];
  ch: CharacterApi | null;
  x: number; y: number; z: number; yaw: number; pitch: number; vx: number; vy: number; vz: number;
  flags: number; w: number; time: number; shownTime: number;
  seen: number; // local time of the last snapshot
  dist: number; stepAcc: number;
  reloadAt: number; healAt: number;
  shotAt: number;
  lag: number; // seconds this body is drawn behind the shared render clock, more for far ones that arrive at 5 Hz
  wasPara: boolean;
}
interface Corpse { ch: CharacterApi; until: number; pose: CharPose; vy: number; floor: number }
interface LocalNade extends NadeState { id: number; kind: 'frag' | 'smoke'; acc: number }

export interface GameDeps {
  canvas: HTMLCanvasElement;
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  map: GameMap;
  q: Quality;
  quality: QualityName;
  audio: AudioApi;
  fx: FxApi;
  objects: ObjectsApi;
  env: { update(dt: number, focus: V3, cam: THREE.Camera): void };
  structures: { update(cam: V3): void };
  booths?: BoothsApi;
  people?: PeopleApi;
  town?: CitySound; // only on the city map: what Dhaka sounds like here
  makeChar: (skin: number) => CharacterApi;
  makeUI: (h: UIHandlers) => UIApi;
}

const BASE_FOV = 62;
const NO_BOOTHS: Booth[] = [], HAND = F.reload | F.heal;
const newPose = (): CharPose => ({ yaw: 0, pitch: 0, vx: 0, vy: 0, vz: 0, grounded: true, crouch: false, sprint: false, ads: false, swim: false, para: false, reload: -1, heal: -1, dead: false, dist: 3 });
/** What goes on in a room while somebody is still in its lobby. */
const UNSEEN = new Set<S2C['t']>(['nade', 'boom', 'vboom', 'smokes', 'kill']);

export class Game {
  readonly ui: UIApi;
  readonly link = new Link();
  readonly room: Room; private shownWas = false; private shownTold = false;
  readonly input: Input;
  phase: Phase = 'menu';
  private time = 0;
  // ---- me
  private id = 0;
  private me = newMove();
  private yaw = 0; private pitch = 0; // where I look
  private punch = 0; private punchYaw = 0; // visual recoil that springs back
  private ch: CharacterApi;
  private pose = newPose();
  private inv: InvMsg | null = null;
  private armor = 0; private clock = 300;
  private crouchOn = false; private adsOn = false; private adsK = 0; private camCrouch = 0;
  private nextShot = 0; private shotSeq = 1; private heat = 0; private triggerWas = false;
  private reloadPredict = 0; private reloadUntil = 0; private boltPlayed = false; private askedAt = 0; private qTimer = 0;
  private probe: { from: number; fps: number; at: number } | null = null; private holdUntil = 0; private raisedAt = -99; private noRaiseUntil = 0; private myKills = 0; private wasModal = true;
  private lastLocalShot = -9;
  private inSeq = 0; private sendAcc = 0; private stepAcc = 0; private jumpBuf = 0;
  private spawnSkin = 0;
  private area: string | null = null;
  // ---- time booths
  private walkTo: { b: Booth; t: number } | null = null; private hand = 0; private handT = 0; private handGot = 0; private handFx = 0; private got = new Map<number, number>(); private lowAt = -99;
  private lastTick = 99; private lastWristT = -1;
  private lastBoard: Extract<S2C, { t: 'board' }> | null = null;
  /** What is drawn = where I am + this. Takes in steps and server corrections in one frame and lets them out smoothly. */
  private vis = v3(); private climb = 0; private blk = 0; private dip = 0; private dipV = 0;
  // ---- others
  private remotes = new Map<number, Remote>();
  private rt = 0; private late = 0.05; // render clock for others (world seconds) and how late snapshots have been arriving
  private pool: CharacterApi[] = [];
  private corpses: Corpse[] = [];
  private items = new Map<number, GroundItem>();
  private nades = new Map<number, LocalNade>();
  private drops = new Map<number, { x: number; y: number; z: number; t0: number; opened: boolean }>();
  private rift: RiftRow | null = null; private riftWas = false;
  private shotBlips: { x: number; z: number; t: number }[] = [];
  private boxes = 0;
  readonly rides: Rides; private lookT = 0; private rideYaw = 0; private camCut = false; private camOff = v3();
  // ---- camera
  private camPos = v3(); private camDist = 3; private shake = 0; private fov = BASE_FOV;
  private deathCam: { by: number; at: V3; yaw: number; t: number } | null = null;
  private hud: HudState;
  private near: HudState['near'] = []; private nearT = 0;
  private fps = 60; private frames = 0; private fpsT = 0; private slow = 0; private fast = 0; private scale = 1;
  private hidden = 0;
  private menuSpot = { x: 0, y: 0, z: 0, yaw: 0 };

  constructor(private d: GameDeps) {
    const s = this;
    this.ui = d.makeUI({
      play: (area) => s.play(area),
      action: (a) => s.action(a),
      pick: (id) => s.link.send({ t: 'pick', id }),
      openCrate: (id) => s.link.send({ t: 'open', id }),
      touchBooth: (id) => s.touchBooth(id),
      buy: (id) => s.buy(id),
      settings: (st) => s.applySettings(st),
      quit: () => s.quit(),
      room: (a, code) => { s.resetWorld(); if (a === 'leave') s.room.leave(); else if (a === 'retry') s.room.again(); else s.room.enter(a === 'new' ? a : code!); s.shownTold = false; },
      click: () => d.audio.play('click'),
    });
    this.room = new Room(this.link, this.ui);
    this.input = new Input(d.canvas, (a) => this.action(a), (l) => { if (!l && this.playing && !this.ui.modal && !view.touch) this.ui.toggle('menu', true); });
    this.spawnSkin = this.ui.settings.skin;
    this.rides = new Rides(d.scene, d.q, d.map, d.audio, d.fx);
    this.ch = d.makeChar(this.spawnSkin); this.ch.setOwn(true);
    d.scene.add(this.ch.root);
    this.hud = {
      phase: 'menu', time: 300, drain: 1, inRift: false, protectedFor: 0, armor: 0, vest: 0, helmet: false, slots: [null, null, null], active: 2, reload: -1, heal: -1,
      med: 0, frag: 0, smoke: 0, adren: 0, adrenLeft: 0, pulseLeft: 0, near: this.near, crate: null, booth: null, car: null, ride: null, crouch: false, ads: false, scoped: false, swim: false, spread: 0.02, fov: 1,
      x: 0, y: 0, z: 0, yaw: 0, altitude: 0, alive: 0, online: 0, kills: 0, rank: 0, blips: [], rift: null, target: false, foes: this.tags.list, top: [], ping: 0, fps: 60, offline: false,
    };
    this.link.onMsg = (m) => this.onMsg(m);
    this.link.onSnap = (q) => this.onSnap(q);
    this.link.onState = (st) => {
      if (st === 'online' || st === 'offline') { if (this.phase === 'connecting') this.sendSpawn(); this.hud.offline = st === 'offline'; if (st === 'offline') this.ui.notice('offline'); }
      if (st === 'lost') this.ui.notice('reconnect');
      if (st === 'noroom') this.toMenu();
      this.room.onState(st);
    };
    document.addEventListener('visibilitychange', () => {
      this.hidden = document.hidden ? this.time : 0;
      d.audio.mute(document.hidden);
      if (document.hidden) this.input.release();
    });
    this.applySettings(this.ui.settings);
    this.pickMenuSpot();
    this.ui.setPhase('menu');
    d.audio.music('menu');
    addEventListener('pagehide', () => { if (this.playing) this.link.send({ t: 'quit' }); });
    this.room.boot();
  }

  get playing() { return this.phase === 'alive' || this.phase === 'para'; }
  private setPhase(p: Phase) {
    if (p === this.phase) return;
    if (p === 'connecting') this.askedAt = this.time;
    this.phase = p; this.hud.phase = p;
    this.ui.setPhase(p);
    this.d.audio.music(p === 'menu' ? 'menu' : 'game');
  }

  // ================================================================ menu and session
  private pickMenuSpot() {
    // a flat open spot with the sun on the character's face: around the bazar on the island, near TSC in the city
    const { col, terrain: T, city } = this.d.map, home = city ? AREAS.find((a) => a.id === 'tsc') ?? AREAS[0] : null, hx = home?.x ?? 8, hz = home?.z ?? 2;
    let best = -1e9;
    for (let i = 0; i < 900; i++) {
      const a = i * 0.61803 * 6.283, r = city ? 4 + i * 0.075 : 48 + (i % 30), x = hx + Math.cos(a) * r, z = hz + Math.sin(a) * r, y = T.height(x, z);
      if (y < (city ? 0.5 : 2) || (!i && !best) || Math.abs(col.ground(x, z, 200) - y) > 0.05) continue;
      if (city && (city.ground.sd(city.ground.foot, x, z) > -0.3 && city.ground.surf(x, z) !== 'grass' || city.ground.sd(city.ground.road, x, z) < 0.6)) continue;
      const q = { x, z }; if (col.resolve(q, y, 1.8, 1.2, 0.3)) continue;
      const yaw = city ? Math.atan2(SUN_DIR.x, SUN_DIR.z) + ((i % 5) - 2) * 0.2 : Math.atan2(-(8 - x), -(2 - z)); // where his back is
      const cx = x + Math.sin(yaw) * -3.2, cz = z + Math.cos(yaw) * -3.2;
      const back = col.raycast(x, y + 1.3, z, Math.sin(yaw), 0.02, Math.cos(yaw), 14), lens = city ? col.raycast(x, y + 1.3, z, -Math.sin(yaw), 0.02, -Math.cos(yaw), 6) : null;
      const open = Math.min(back ? back.dist : 14, lens ? lens.dist * 2 : 99);
      const flat = Math.abs(T.height(cx, cz) - y);
      const paved = city && city.ground.sd(city.ground.foot, x, z) < -0.7 && city.ground.surf(x, z) !== 'grass'; // a footpath: no bushes around his legs
      const score = open - flat * 6 + (y - 4) * 0.4 + (paved ? 9 : 0);
      if (open > 6 && score > best) { best = score; this.menuSpot = { x, y, z, yaw }; }
    }
  }
  private play(area: string | null) {
    if (this.room.on && this.link.state === 'idle') return; // the card in the lobby says why and what to do
    this.d.audio.unlock();
    this.area = area;
    this.setPhase('connecting');
    if (!view.touch) this.input.lock();
    if (this.link.live) this.sendSpawn();
    else if (this.link.state === 'idle') this.link.start(new URLSearchParams(location.search).has('offline'));
  }
  private sendSpawn() {
    const st = this.ui.settings;
    this.spawnSkin = st.skin;
    this.link.send({ t: 'spawn', area: this.area, name: st.name, skin: st.skin });
  }
  private quit() {
    if (this.playing) this.link.send({ t: 'quit' });
    this.link.stop();
    this.toMenu();
    this.room.again();
  }
  private toMenu() {
    this.resetWorld();
    this.id = 0; this.inv = null; this.deathCam = null;
    this.input.unlock();
    this.setPhase('menu');
    this.checkQuality();
  }
  private resetWorld() {
    this.rides.reset();
    for (const r of this.remotes.values()) this.freeChar(r.ch);
    this.remotes.clear();
    for (const c of this.corpses) this.freeChar(c.ch);
    this.corpses.length = 0;
    this.clearThings();
  }
  private clearThings() {
    this.tags.reset();
    this.d.objects.clearItems(); this.items.clear();
    for (const id of this.nades.keys()) this.d.objects.removeNade(id);
    this.nades.clear();
    for (const id of this.drops.keys()) this.d.objects.removeDrop(id);
    this.drops.clear();
    this.d.objects.setRift(null); this.rift = null; this.riftWas = false;
    this.d.objects.setKing(null);
    this.shotBlips.length = 0;
  }
  private applySettings(s: Settings) {
    this.room.rename(s.name);
    this.d.audio.setVolume(s.volume, s.music);
    this.checkQuality();
    if (this.phase === 'menu' && s.skin !== this.spawnSkin) { this.spawnSkin = s.skin; this.ch.setSkin(s.skin); }
  }
  /** Meshes and textures are built for one quality level, so a change is applied by loading again, only ever in the lobby. */
  private checkQuality() {
    clearTimeout(this.qTimer);
    if (this.phase !== 'menu' || new URLSearchParams(location.search).has('q')) return;
    const want = this.ui.settings.quality;
    if ((want === 'auto' ? guessQuality() : want) !== this.d.quality) this.qTimer = window.setTimeout(() => { if (this.phase === 'menu') location.reload(); }, 900);
  }
  private buy(id: string) {
    const s = SHOP.find((q) => q.id === id);
    if (!s) return;
    this.link.send({ t: 'buy', id });
  }

  // ================================================================ server messages
  /** Who killed me while my line was gone ("" = the clock), told as soon as the new life begins. */
  private fell: string | null = null;
  private onMsg(m: S2C) {
    const { ui, audio, fx, objects } = this.d as GameDeps & { ui: never };
    const UI = this.ui, lobby = this.phase === 'menu';
    this.room.onMsg(m);
    if (lobby && UNSEEN.has(m.t)) { if (m.t === 'kill') this.remotes.delete(m.v); return; }
    switch (m.t) {
      case 'welcome': {
        this.clearThings(); this.rides.reset();
        const known = new Set(m.who.map((w) => w[0]));
        for (const r of [...this.remotes.values()]) if (!known.has(r.id)) this.dropRemote(r);
        for (const w of m.who) this.who(w);
        for (const i of unpackItems(m.items)) this.addItem(i);
        for (const dr of m.drops) this.drops.set(dr[0], { x: dr[1], y: dr[2], z: dr[3], t0: dr[4], opened: !!dr[5] });
        this.rift = m.rift;
        this.fell = m.fell ? m.fell.killer ?? '' : null;
        if (!m.resumed && this.playing) { this.setPhase('connecting'); this.sendSpawn(); }
        if (!m.resumed && this.phase === 'connecting' && this.link.state !== 'offline') this.sendSpawn();
        if (m.resumed) this.id = m.id;
        break;
      }
      case 'who': this.who(m.p); break;
      case 'left': { const r = this.remotes.get(m.id); if (r) this.dropRemote(r); break; }
      case 'spawned': {
        const again = this.id === m.id && this.playing;
        this.id = m.id;
        const r = this.remotes.get(m.id); if (r) this.dropRemote(r);
        if (again) break;
        this.inv = null; // the clock of the last life is not where the new one starts
        this.rides.id = 0; this.ch.root.quaternion.identity();
        this.myKills = 0;
        this.me = newMove(m.x, m.y, m.z);
        this.me.para = m.y - this.d.map.col.ground(m.x, m.z, m.y) > 6;
        this.yaw = m.yaw; this.pitch = -0.25;
        this.crouchOn = this.adsOn = false; this.deathCam = null; this.heat = 0; this.reloadPredict = 0;
        this.armor = 0; this.lastWristT = -1; this.lastTick = 99;
        this.camDist = 3; this.punch = this.punchYaw = 0; this.vis.set(0, 0, 0); this.dip = this.dipV = 0;
        if (this.ui.settings.skin !== this.spawnSkin || true) this.ch.setSkin(this.spawnSkin);
        this.pose.dead = false; this.ch.setVisible(true);
        this.camPos.set(m.x, m.y + 2, m.z);
        this.setPhase(this.me.para ? 'para' : 'alive');
        if (this.fell !== null) { this.ui.notice('fell', this.fell); this.fell = null; }
        audio.play('spawn');
        break;
      }
      case 'inv': this.onInv(m); break;
      case 'hurt': {
        const rel = m.by && m.by !== this.id ? angDelta(this.yaw, Math.atan2(-(m.x - this.me.x), -(m.z - this.me.z))) : 0;
        UI.hurt(rel, m.d); audio.play('hurt', { vol: clamp(0.4 + m.d / 150, 0.4, 1) });
        this.ch.hurt(); this.shake = Math.min(1, this.shake + m.d / 220);
        if (m.d > 0) { // his time runs out of my chest into the other one's wrist
          this.ch.lose(m.d);
          const o = m.by !== this.id ? this.remotes.get(m.by)?.ch : null;
          if (o) { o.gain(m.d); fx.timeHit(v3(this.me.x, this.me.y + 1.2, this.me.z), o.toWrist, m.d); }
        }
        break;
      }
      case 'hit': {
        UI.hitmarker(m.k ? 'kill' : m.z === 2 ? 'head' : m.a ? 'armor' : 'body', m.d);
        audio.play(m.z === 2 ? 'headshot' : m.a ? 'armorHit' : 'hit');
        const o = this.remotes.get(m.id);
        o?.ch?.hurt();
        this.tags.hit(m.id, this.time);
        if (o && m.d > 0) { o.ch?.lose(m.d); this.ch.gain(m.d, !!m.k); fx.timeHit(v3(o.x, o.y + 1.2, o.z), this.ch.toWrist, m.d); }
        break;
      }
      case 'kill': this.onKill(m); break;
      case 'dead': {
        this.deathCam = { by: m.by, at: v3(this.me.x, this.me.y, this.me.z), yaw: this.yaw, t: this.time };
        this.pose.dead = true; this.outOfSeat(); if (this.sacred) this.ch.setVisible(false); this.sacred = null; // nobody is left lying in a mosque
        audio.play('death');
        this.setPhase('dead');
        this.input.unlock();
        UI.death({ killer: m.killer, weapon: m.w === 'time' ? null : typeof m.w === 'number' ? 'w' + m.w : m.w, // an item key: the UI draws the icon and the name in the player's language
          head: !!m.h, lost: m.lost, survived: m.lived, kills: m.kills, bestTime: m.best, reason: m.r });
        break;
      }
      case 'item+': for (const i of m.i) this.addItem(i); break;
      case 'item-': {
        const i = this.items.get(m.id);
        if (i?.kind === 'time' && m.by === this.id && this.id) { fx.timeSteal(v3(i.x, i.y + 0.7, i.z), this.ch.toWrist, i.amount); }
        this.items.delete(m.id); objects.removeItem(m.id); break;
      }
      case 'got':
        audio.play(m.k === 'time' ? 'timePickup' : 'pickup');
        if (m.k === 'time') UI.stole(m.n, '', false);
        break;
      case 'bought': audio.play(m.id === 'pulse' ? 'pulse' : 'buy'); break;
      case 'no': audio.play('deny'); if (m.why !== 'far' && m.why !== 'state') UI.toast(m.why, 'warn'); break;
      case 'nade': {
        this.nades.set(m.id, { id: m.id, kind: m.k, x: m.p[0], y: m.p[1], z: m.p[2], vx: m.v[0], vy: m.v[1], vz: m.v[2], rest: false, acc: 0 });
        objects.addNade(m.id, m.k); objects.moveNade(m.id, ...m.p);
        this.remotes.get(m.by)?.ch?.throwNade();
        audio.play('nadeThrow', { x: m.p[0], y: m.p[1], z: m.p[2] });
        break;
      }
      case 'boom': {
        this.nades.delete(m.id); objects.removeNade(m.id);
        const p = v3(...m.p);
        if (m.k === 'frag') {
          fx.explosion(p); audio.play('explosion', { x: p.x, y: p.y, z: p.z }); this.d.people?.scare(p.x, p.y, p.z);
          this.shake = Math.min(1.4, this.shake + 14 / Math.max(6, p.distanceTo(this.camPos)));
        } else { this.tags.smoke(p.x, p.y, p.z, this.time + SMOKE_TIME); fx.smoke(p, SMOKE_TIME); audio.play('smoke', { x: p.x, y: p.y, z: p.z }); }
        break;
      }
      case 'smokes': for (const s of m.s) { this.tags.smoke(s[0], s[1], s[2], this.time + s[3]); fx.smoke(v3(s[0], s[1], s[2]), s[3]); } break;
      case 'drop': this.drops.set(m.d[0], { x: m.d[1], y: m.d[2], z: m.d[3], t0: m.d[4], opened: !!m.d[5] }); UI.notice('airdrop'); if (!lobby) audio.play('airdrop'); break;
      case 'dropOpen': { const q = this.drops.get(m.id); if (q) { q.opened = true; audio.play('crate', { x: q.x, y: q.y, z: q.z }); } break; }
      case 'dropGone': this.drops.delete(m.id); objects.removeDrop(m.id); break;
      case 'rift': this.rift = m.r; if (m.r) UI.notice('riftSoon'); else UI.notice('riftEnd'); break;
      case 'board': this.lastBoard = m; this.myKills = m.kills; break;
      case 'fix': {
        const dx = this.me.x - m.x, dy = this.me.y - m.y, dz = this.me.z - m.z;
        if (Math.hypot(dx, dy, dz) < 4) { this.vis.x += dx; this.vis.y += dy; this.vis.z += dz; }
        this.me.x = m.x; this.me.y = m.y; this.me.z = m.z; this.me.vx = this.me.vz = 0; break;
      }
      case 'ride': {
        const old = v3(this.me.x, this.me.y, this.me.z).add(this.vis), was = this.rides.id;
        this.rides.onRide(m);
        this.camCut = !was !== !m.v; this.reloadPredict = 0; this.adsOn = this.crouchOn = this.ui.touch.ads = this.ui.touch.crouch = false;
        if (m.v) {
          const c = this.rides.mine!; this.rideYaw = m.p[3]; this.lookT = 9;
          if (!was || !m.s) { this.yaw += angDelta(this.yaw, m.p[3]) * (m.s ? 0 : 1); if (!m.s) this.pitch = -0.19; }
          const q = c.ready ? c : { x: m.p[0], y: m.p[1], z: m.p[2], yaw: m.p[3] }; seatPos(c.k, q, m.s, this.me); this.me.para = this.me.swim = false;
          audio.play('open', { vol: 0.5 });
        } else {
          const c = m.p; this.me.x = c[0]; this.me.y = c[1]; this.me.z = c[2]; this.me.vx = this.me.vy = this.me.vz = 0; this.me.crouch = false; this.me.grounded = true; this.jumpBuf = 0;
          this.ch.root.quaternion.identity(); this.pose.ride = null;
        }
        this.vis.set(old.x - this.me.x, old.y - this.me.y, old.z - this.me.z); if (this.vis.length() > 5) this.vis.set(0, 0, 0);
        break;
      }
      case 'vfix': this.rides.onFix(m.p); break;
      case 'bump':
        if (this.rides.driving) this.rides.onBump(m.x, m.z);
        else if (!this.rides.id) { this.me.vx = m.x; this.me.vz = m.z; if (m.y > 0) { this.me.vy = m.y; this.me.grounded = false; } this.shake = Math.min(1.2, this.shake + 0.7); }
        break;
      case 'vboom': {
        const p = v3(...m.p); fx.explosion(p); audio.play('explosion', { x: p.x, y: p.y, z: p.z }); this.d.people?.scare(p.x, p.y, p.z);
        this.shake = Math.min(1.4, this.shake + 16 / Math.max(6, p.distanceTo(this.camPos)));
        break;
      }
      case 'flee': this.rides.onFlee(m); break;
      case 'idle': if (this.room.on) { this.toMenu(); this.room.out('idle'); break; } this.quit(); UI.toast('idle', 'warn'); break;
    }
    void ui;
  }

  private who(w: [number, string, number]) {
    const r = this.remotes.get(w[0]);
    if (r) { if (r.name !== w[1] || r.skin !== w[2]) { this.dropRemote(r); } else return; }
    this.remotes.set(w[0], { id: w[0], name: w[1], skin: w[2], buf: [], ch: null, x: 0, y: -50, z: 0, yaw: 0, pitch: 0, vx: 0, vy: 0, vz: 0, flags: 0, w: 0, time: 0, shownTime: -1, seen: -9, dist: 999, stepAcc: 0, reloadAt: 0, healAt: 0, shotAt: -9, lag: 0, wasPara: false });
  }
  private dropRemote(r: Remote) { this.tags.drop(r.id); this.freeChar(r.ch); r.ch = null; this.remotes.delete(r.id); }
  private freeChar(c: CharacterApi | null) { if (!c) return; c.setVisible(false); c.root.quaternion.identity(); this.pool.push(c); }
  private takeChar(skin: number): CharacterApi {
    const c = this.pool.pop() ?? this.d.makeChar(skin);
    c.setSkin(skin); c.setVisible(true);
    if (!c.root.parent) this.d.scene.add(c.root);
    return c;
  }
  private addItem(i: [number, LootKind, number, number, number, number]) {
    const it: GroundItem = { id: i[0], kind: i[1], x: i[2], y: i[3], z: i[4], amount: i[5] };
    this.items.set(it.id, it); this.d.objects.addItem(it);
  }

  private onInv(m: InvMsg) {
    this.got = new Map(m.booths);
    const p = this.inv, now = this.time;
    // while the trigger is held our own count is ahead of the server's: never let it jump back up
    if (p && now - this.lastLocalShot < 0.45) m.guns.forEach((g, i) => { const q = p.guns[i]; if (g && q && g[0] === q[0] && g[1] > q[1] && !(p.reload && !m.reload)) g[1] = q[1]; });
    if (p && p.reload && !m.reload && m.active === p.active) this.reloadPredict = 0;
    if (!m.reload && now - this.reloadPredict > 0.7) this.reloadPredict = 0;
    if (m.reload) { const g = m.guns[m.active]; if (g) this.reloadUntil = m.reload; this.reloadPredict = now; }
    if (p && p.protectUntil !== m.protectUntil && m.protectUntil > this.link.worldNow() + 2) { /* fresh landing */ }
    if (p && m.active !== p.active) this.d.audio.play('swap');
    this.inv = m;
  }

  private onKill(m: Extract<S2C, { t: 'kill' }>) {
    const mine = m.k === this.id && this.id ? 'killer' : m.v === this.id && this.id ? 'victim' : null;
    this.ui.feed({ killer: m.kn, victim: m.vn, w: m.w, head: !!m.h, stolen: m.s, mine });
    const from = v3(m.p[0], m.p[1] + 1.1, m.p[2]);
    if (mine === 'killer') { this.myKills++; this.ui.stole(m.s, m.vn, !!m.h); this.d.audio.play('kill'); this.d.audio.play('steal'); }
    if (m.s > 0) {
      const killer = this.remotes.get(m.k), tmp = v3();
      const to = mine === 'killer' ? () => this.ch.wrist(tmp) : () => (killer?.ch ? killer.ch.wrist(tmp) : tmp.set(killer?.x ?? from.x, (killer?.y ?? from.y) + 1.1, killer?.z ?? from.z));
      if (from.distanceTo(this.camPos) < 150) this.d.fx.timeSteal(from, to, m.s);
    }
    const r = this.remotes.get(m.v);
    if (r) {
      if (r.ch && holyAt(r.x, r.y, r.z)) { this.freeChar(r.ch); r.ch = null; } // nobody is left lying in a mosque
      if (r.ch) {
        const pose = { ...newPose(), yaw: r.yaw, vx: r.vx, vz: r.vz, dead: true, dist: r.dist };
        this.lay(r.ch, r, this.rides.of(m.v));
        this.corpses.push({ ch: r.ch, until: this.time + 7, pose, vy: 0, floor: this.d.map.col.ground(r.x, r.z, r.y + 0.6) });
        r.ch = null;
        if (this.corpses.length > (this.d.q.name === 'low' ? 4 : 9)) { const c = this.corpses.shift()!; this.freeChar(c.ch); }
      }
      this.remotes.delete(m.v);
    }
  }

  private onSnap(s: Snapshot) {
    if (this.phase === 'menu') return; // waiting in the lobby of a room
    this.rides.snap(s.now, s.vehs);
    this.late = Math.max(this.late, Math.min(0.3, this.link.worldNow() - s.now));
    this.armor = s.armor;
    if (this.playing) this.clock = s.time;
    for (const e of s.ents) {
      const r = this.remotes.get(e.id);
      if (!r || e.id === this.id) continue;
      if (r.buf.length && s.now <= r.buf[r.buf.length - 1].t) continue;
      const last = r.buf[r.buf.length - 1];
      if (last && Math.hypot(e.x - last.s.x, e.z - last.s.z) > 12) r.buf.length = 0; // a jump, not a run
      r.buf.push({ t: s.now, s: e });
      if (r.buf.length > 14) r.buf.shift();
      r.seen = this.time;
    }
    for (const q of s.shots) this.remoteShot(q);
  }

  /** A body that dies in a seat falls out at the side. */
  private lay(ch: CharacterApi, at: { x: number; y: number; z: number }, s: ReturnType<Rides['of']>) {
    ch.root.quaternion.identity(); if (!s) return;
    if (this.rides.beside(s.car, s.seat, at)) ch.root.position.set(at.x, at.y + 0.35, at.z);
  }
  private outOfSeat() { const c = this.rides.mine; if (c) { this.lay(this.ch, this.me, { car: c, seat: this.rides.seat }); this.vis.set(0, 0, 0); } this.rides.id = 0; this.pose.ride = null; this.ch.root.quaternion.identity(); }
  private tmpA = v3(); private tmpB = v3(); private tmpC = v3(); private tmpD = v3();
  private remoteShot(q: Snapshot['shots'][number]) {
    const r = this.remotes.get(q.by), a = this.tmpA, b = this.tmpB.set(q.x, q.y, q.z), dir = this.tmpC;
    if (!r) return;
    if (r.ch && r.dist < 140) r.ch.muzzle(a); else a.set(r.x, r.y + 1.4, r.z);
    dir.subVectors(b, a); const len = dir.length() || 1; dir.divideScalar(len);
    this.d.fx.tracer(a, b, q.w, false);
    if (!q.extra) {
      r.shotAt = this.time; r.ch?.fire();
      this.d.fx.muzzle(a, dir, q.w, false); this.d.people?.scare(a.x, a.y, a.z);
      this.d.audio.shot(q.w, a.x, a.y, a.z, false);
      if (r.dist < 110) { const o = this.shotBlips.find((z) => Math.hypot(z.x - r.x, z.z - r.z) < 4); if (o) { o.x = r.x; o.z = r.z; o.t = this.time; } else this.shotBlips.push({ x: r.x, z: r.z, t: this.time }); }
      // near miss
      const t = clamp(this.tmpD.subVectors(this.camPos, a).dot(dir), 0, len), miss = this.tmpD.copy(a).addScaledVector(dir, t).distanceTo(this.camPos);
      if (miss < 3 && t > 5 && t < len - 1) this.d.audio.play('whiz', { x: this.tmpD.x, y: this.tmpD.y, z: this.tmpD.z });
    }
    this.impact(a, dir, len, q.kind, b);
  }
  private impact(from: V3, dir: V3, len: number, kind: number, at: V3) {
    if (at.distanceToSquared(this.camPos) > 130 * 130) return;
    if (kind === 2) this.d.fx.blood(at, dir, false);
    else if (kind === 1) {
      const h = this.d.map.col.raycast(at.x - dir.x * 0.4, at.y - dir.y * 0.4, at.z - dir.z * 0.4, dir.x, dir.y, dir.z, 1);
      if (h) this.d.fx.impact(at, this.tmpD.set(h.nx, h.ny, h.nz), h.idx < 0 ? this.groundSurf(at.x, at.z, at.y) : h.surf);
      else if (this.rides.ray(at.x - dir.x * 0.6, at.y - dir.y * 0.6, at.z - dir.z * 0.6, dir.x, dir.y, dir.z, 1.4, this.tmpD) >= 0) this.d.fx.impact(at, this.tmpD, 'metal');
    }
    void from; void len;
  }
  groundSurf(x: number, z: number, y: number): Surface {
    const { terrain: T, city } = this.d.map;
    if (y < 0.05) return 'water';
    if (city) return city.ground.surf(x, z);
    if (T.roadDist(x, z) < 3.2 || T.padAt(x, z) > 0.6) return 'dirt';
    return y < 1.9 ? 'sand' : 'grass';
  }

  // ================================================================ actions
  private action(a: Action) {
    const ui = this.ui;
    if (a === 'menu') { ui.toggle('menu'); return; }
    if (a === 'map' || a === 'board') { if (this.playing || this.phase === 'dead') ui.toggle(a); return; }
    if (!this.playing) return;
    if (a === 'shop') { if (this.phase === 'alive') { ui.toggle('shop'); this.d.audio.play('open'); } return; }
    if (this.phase !== 'alive' || !this.inv) return;
    const car = this.hud.car, riding = this.rides.id > 0;
    if (riding && a.startsWith('slot')) a = ('seat' + a[4]) as Action; // the number keys choose the seat in there
    if (a === 'pick' && !riding && this.hud.booth?.why === 'ok') { this.touchBooth(this.hud.booth.id); return; }
    if (a === 'use' || (a === 'pick' && (riding || (this.hud.crate === null && !this.near[0])))) a = riding ? 'getout' : car?.drive ? 'drive' : 'getin';
    switch (a) {
      case 'drive': if (car?.drive) this.link.send({ t: 'ride', v: car.id, s: 0 }); return;
      case 'getin': if (car && car.sit > 0) this.link.send({ t: 'ride', v: car.id, s: car.sit }); return;
      case 'getout': if (riding) this.link.send({ t: 'leave' }); return;
      case 'seat0': case 'seat1': case 'seat2': case 'seat3': if (riding && +a[4] !== this.rides.seat) this.link.send({ t: 'seat', s: +a[4] }); return;
      case 'seat': { const p = this.rides.panel(this.id); if (p) for (let i = 1; i < p.seats.length; i++) { const n = (p.seat + i) % p.seats.length; if (!p.seats[n]) { this.link.send({ t: 'seat', s: n }); return; } } this.ui.toast('seat', 'warn'); return; }
    }
    if (this.rides.driving) return; // both hands on the bar
    if (riding && (a === 'frag' || a === 'smoke')) { this.d.audio.play('deny'); return; }
    switch (a) {
      case 'reload': this.reload(); break;
      case 'pick': { const c = this.hud.crate; if (c !== null) this.link.send({ t: 'open', id: c }); else if (this.near[0]) this.link.send({ t: 'pick', id: this.near[0].id }); break; }
      case 'slot0': case 'slot1': case 'slot2': this.equip(+a[4] as 0 | 1 | 2); break;
      case 'nextGun': for (let i = 1; i < 3; i++) { const s = ((this.inv.active + i) % 3) as 0 | 1 | 2; if (this.inv.guns[s]) { this.equip(s); break; } } break;
      case 'frag': case 'smoke': this.nade(a); break;
      case 'med': if (this.inv.med && !this.inv.heal) { this.link.send({ t: 'use', k: 'med' }); this.d.audio.play('heal'); } else this.d.audio.play('deny'); break;
      case 'adren': if (this.inv.adren) { this.link.send({ t: 'use', k: 'adren' }); this.d.audio.play('adren'); } else this.d.audio.play('deny'); break;
      case 'toggleCrouch': this.crouchOn = !this.crouchOn; break;
      case 'toggleAds': this.adsOn = !this.adsOn; break;
    }
  }
  private equip(s: 0 | 1 | 2) {
    if (!this.inv?.guns[s] || this.inv.active === s) return;
    this.inv.active = s; this.inv.reload = 0; this.reloadPredict = 0; this.adsOn = false; this.heat = 0;
    this.nextShot = Math.max(this.nextShot, this.time + 0.4);
    this.link.send({ t: 'equip', s }); this.d.audio.play('swap');
  }
  private gun() { const g = this.inv?.guns[this.inv.active]; return g ? { w: WEAPONS[g[0]], g } : null; }
  private reload() {
    const c = this.gun();
    if (!c || this.reloading || c.g[1] >= c.w.mag || !this.inv!.ammo[c.w.ammo as AmmoType] || this.me.swim) return;
    this.link.send({ t: 'reload' });
    this.reloadPredict = this.time; this.reloadUntil = this.link.worldNow() + c.w.reload + 0.05; this.adsOn = false;
    this.d.audio.play('reloadStart');
  }
  private get reloading() { return this.reloadPredict > 0 && (!!this.inv?.reload || this.time - this.reloadPredict < 0.7); }
  private nade(k: 'frag' | 'smoke') {
    if (!this.inv?.[k] || this.me.swim) { this.d.audio.play('deny'); return; }
    const y = this.yaw, p = clamp(this.pitch + 0.2, -1.2, 1.3), c = Math.cos(p);
    const v: [number, number, number] = [-Math.sin(y) * c * NADE_SPEED + this.me.vx * 0.3, Math.sin(p) * NADE_SPEED, -Math.cos(y) * c * NADE_SPEED + this.me.vz * 0.3];
    const no = this.sacred ?? holyNade(this.d.map.col, { x: this.me.x, y: this.me.y + (this.me.crouch ? EYE_CROUCH : EYE_STAND), z: this.me.z, vx: v[0], vy: v[1], vz: v[2], rest: false }, k === 'frag' ? NADE_FUSE : SMOKE_FUSE);
    if (no) { this.holyWarn(this.sacred ? 'in' : 'nade', no.kind, true); return; }
    this.inv[k]--;
    this.ch.throwNade();
    setTimeout(() => this.playing && this.link.send({ t: 'nade', k, v }), 260);
  }

  // ================================================================ shooting
  private spread(): number {
    const c = this.gun();
    if (!c) return 0.02;
    const sp = Math.hypot(this.me.vx, this.me.vz) / SPEED_SPRINT, ads = this.adsK > 0.6;
    let s = lerp(c.w.spreadHip, c.w.spreadAds, this.adsK) * (1 + Math.min(1, sp) * (ads ? 0.9 : 0.6));
    if (!this.me.grounded) s *= 2.2;
    if (this.me.crouch) s *= 0.75;
    return s * (1 + this.heat * 0.5);
  }
  private readonly tags = new FoeTags();
  private readonly mate = (id: number) => !!this.rides.shares(id);
  private readonly clearLine = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => this.d.map.col.clear(ax, ay, az, bx, by, bz);
  private aim = { p: v3(), o: v3(), ent: null as Remote | null, dist: 0, blocked: false, holy: null as Holy | null, back: false };
  /** The place of worship I stand in: the gun is put away there. */
  private sacred: Holy | null = null; private holyT = -9;
  /** Tells why nothing happened; not more than once in two seconds, unless he pulls the trigger anew. */
  private holyWarn(what: 'in' | 'at' | 'back' | 'nade', kind: HolyKind, anew: boolean) {
    if (this.time - this.holyT < (anew ? 0.5 : 2)) return; this.holyT = this.time;
    this.d.audio.play('deny'); this.ui.toast(`holy_${what}_${kind}`, 'warn');
  }
  /** What the crosshair rests on: first solid or body along the camera ray, starting level with my own body. */
  private aimPoint() {
    const cam = this.d.camera, o = cam.position, dir = this.tmpC.set(0, 0, -1).applyQuaternion(cam.quaternion), a = this.aim;
    const skip = Math.max(0.05, this.tmpD.set(this.me.x, this.me.y + 1.4, this.me.z).sub(o).dot(dir));
    const ox = o.x + dir.x * skip, oy = o.y + dir.y * skip, oz = o.z + dir.z * skip;
    let best = 280; a.ent = null;
    for (const r of this.remotes.values()) {
      if (this.time - r.seen > 1 || r.flags & F.para || this.rides.shares(r.id)) continue;
      const t = rayBody(ox, oy, oz, dir.x, dir.y, dir.z, best, r.x, r.y, r.z, !!(r.flags & F.crouch));
      if (t >= 0) { best = t; a.ent = r; }
    }
    const h = this.d.map.col.raycast(ox, oy, oz, dir.x, dir.y, dir.z, best);
    if (h && h.dist < best) { best = h.dist; a.ent = null; }
    const k = this.rides.ray(ox, oy, oz, dir.x, dir.y, dir.z, best); if (k >= 0) { best = k; a.ent = null; }
    a.dist = best;
    a.p.set(ox + dir.x * best, oy + dir.y * best, oz + dir.z * best);
    this.shotOrigin();
    const w = this.gun()?.w.range ?? 200, l = Math.max(1e-6, a.p.distanceTo(a.o)); a.holy = holyShot(this.d.map.col, a.o.x, a.o.y, a.o.z, (a.p.x - a.o.x) / l, (a.p.y - a.o.y) / l, (a.p.z - a.o.z) / l, w); a.back = holyNote.back;
  }
  /**
   * Where the bullet starts. Through a scope that is the eye, so it goes where the glass looks. Otherwise the gun shoulder,
   * or, when a trunk or a door frame covers just that line, the eye or a small lean out: what the crosshair can see, the gun
   * can hit. If cover stands in the way of all three the crosshair says so.
   */
  private shotOrigin() {
    const a = this.aim, me = this.me, col = this.d.map.col, y = me.y + lerp(EYE_STAND, EYE_CROUCH, this.camCrouch), cx = Math.cos(this.yaw), cz = -Math.sin(this.yaw), scoped = this.scoped;
    a.blocked = false;
    for (let i = 0; i < 3; i++) {
      const s = scoped ? 0 : i === 0 ? 0.22 : i === 1 ? 0 : 0.5, x = me.x + cx * s, z = me.z + cz * s;
      if (s && !col.clear(me.x, y, me.z, x + cx * 0.08, y, z + cz * 0.08)) continue; // stay on my side of a wall
      const dx = a.p.x - x, dy = a.p.y - y, dz = a.p.z - z, l = Math.hypot(dx, dy, dz) || 1, far = l - 0.5 - l * 0.02;
      const h = far > 0 ? col.raycast(x, y, z, dx / l, dy / l, dz / l, far) : null;
      if (!h) { a.o.set(x, y, z); a.blocked = false; return; }
      if (h.dist < 8) a.blocked = true; // something far off in the line is scenery, not my cover
      if (scoped) break;
    }
    a.o.set(me.x, y, me.z);
    if (!scoped && col.clear(me.x, y, me.z, me.x + cx * 0.3, y, me.z + cz * 0.3)) { a.o.x += cx * 0.22; a.o.z += cz * 0.22; }
  }
  /** From a bench only to the sides and only with something short; never with the hands on the handlebar. */
  private canShoot(cls: WeaponClass) { return !this.rides.id || (!this.rides.driving && RIDE_GUNS.includes(cls) && this.rides.canAim(this.yaw)); }
  private tryFire(held: boolean, pressed: boolean) {
    const c = this.gun();
    if (!c || !this.inv || this.phase !== 'alive' || this.me.swim || !this.canShoot(c.w.cls)) return;
    if (!held) return;
    if (!c.w.auto && !pressed && !(view.touch && this.time > this.nextShot + 0.08)) return;
    if (this.time < this.nextShot || this.reloading) return;
    const no = this.sacred ?? this.aim.holy; if (no) { this.holyWarn(this.sacred ? 'in' : this.aim.back ? 'back' : 'at', no.kind, pressed); return; }
    if (c.g[1] <= 0) {
      if (pressed || c.w.auto) { if (this.inv.ammo[c.w.ammo]) this.reload(); else if (pressed) this.d.audio.play('dry'); this.nextShot = this.time + 0.25; }
      return;
    }
    this.nextShot = Math.max(this.time - 0.02, this.nextShot) + 60 / c.w.rpm;
    c.g[1]--; this.lastLocalShot = this.time; this.inv.heal = 0;
    const seq = this.shotSeq = (this.shotSeq % 65000) + 1;
    const o = this.tmpA.copy(this.aim.o);
    const d = this.tmpB.subVectors(this.aim.p, o);
    if (d.length() < 1.2) d.set(0, 0, -1).applyQuaternion(this.d.camera.quaternion); d.normalize();
    const out = [d.x, d.y, d.z];
    if (c.w.pellets === 1) spreadDir(d.x, d.y, d.z, this.spread(), Math.random(), Math.random(), out);
    const stray = holyShot(this.d.map.col, o.x, o.y, o.z, out[0], out[1], out[2], c.w.range); if (stray) { c.g[1]++; this.holyWarn(holyNote.back ? 'back' : 'at', stray.kind, pressed); return; } // it would stray there
    this.link.sendBin(encodeShot({ seq, w: c.w.id, time: this.rt - (this.aim.ent?.lag ?? 0), ox: o.x, oy: o.y, oz: o.z, dx: out[0], dy: out[1], dz: out[2] }));
    const dirs = c.w.pellets > 1 ? pelletDirs(out[0], out[1], out[2], this.adsK > 0.6 ? c.w.spreadAds : c.w.spreadHip, c.w.pellets, seq) : [out];
    const mz = v3(); this.scoped ? mz.copy(o).addScaledVector(d, 0.8).add(this.tmpD.set(0, -0.12, 0)) : this.ch.muzzle(mz);
    const ox = o.x, oyy = o.y, oz = o.z;
    for (const q of dirs) {
      const h = this.localTrace(ox, oyy, oz, q[0], q[1], q[2], Math.min(300, c.w.range)), end = v3(ox + q[0] * h.dist, oyy + q[1] * h.dist, oz + q[2] * h.dist);
      this.d.fx.tracer(mz, end, c.w.id, true);
      this.impact(mz, this.tmpC.set(q[0], q[1], q[2]), h.dist, h.kind, end);
    }
    this.d.fx.muzzle(mz, this.tmpC.set(out[0], out[1], out[2]), c.w.id, true); this.d.people?.scare(mz.x, mz.y, mz.z);
    if (!this.scoped) this.d.fx.shell(mz, this.yaw, c.w.id);
    this.d.audio.shot(c.w.id, mz.x, mz.y, mz.z, true);
    this.ch.fire();
    // recoil: part climbs for good, part springs back
    const k = (this.me.crouch ? 0.8 : 1) * lerp(1.15, 1, this.adsK), keep = view.touch ? 0.28 : 0.5;
    const v = c.w.recoilV * k, hz = (Math.random() - 0.5) * 2 * c.w.recoilH * k;
    this.pitch = clamp(this.pitch + v * keep, -1.45, 1.45); this.yaw += hz * keep;
    this.punch += v * (1 - keep); this.punchYaw += hz * (1 - keep);
    this.heat = Math.min(2.2, this.heat + 0.42);
    this.shake = Math.min(0.6, this.shake + c.w.recoilV * 3);
    if (c.g[1] === 0 && this.inv.ammo[c.w.ammo]) setTimeout(() => { const q = this.gun(); if (this.phase === 'alive' && q && q.w === c.w && q.g[1] === 0) this.reload(); }, 220);
  }
  private localTrace(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number) {
    let best = holyRay(ox, oy, oz, dx, dy, dz, max).dist, kind: 0 | 1 | 2 = 0;
    for (const r of this.remotes.values()) {
      if (this.time - r.seen > 1 || r.flags & F.para) continue;
      const t = rayBody(ox, oy, oz, dx, dy, dz, best, r.x, r.y, r.z, !!(r.flags & F.crouch));
      if (t >= 0 && t < best) { best = t; kind = 2; void bodyHit; }
    }
    const h = this.d.map.col.raycast(ox, oy, oz, dx, dy, dz, best);
    if (h && h.dist < best) { best = h.dist; kind = 1; }
    const k = this.rides.ray(ox, oy, oz, dx, dy, dz, best); if (k >= 0) { best = k; kind = 1; }
    return { dist: best, kind };
  }

  // ================================================================ frame
  private get scoped() { const c = this.gun(); return this.phase === 'alive' && this.adsK > 0.75 && !!c?.w.scope; }
  /** Slow the view and pull it gently toward a target near the crosshair. Touch only. */
  private assist(dt: number, firing: boolean): number {
    if (!view.touch || !this.ui.settings.aimAssist || this.phase !== 'alive') return 1;
    const cam = this.d.camera, f = this.tmpC.set(0, 0, -1).applyQuaternion(cam.quaternion);
    let bestA = 0.075, b: Remote | null = null, by = 0, bp = 0;
    for (const r of this.remotes.values()) {
      if (r.dist > 95 || this.time - r.seen > 0.5 || r.flags & (F.para | F.safe) || this.rides.shares(r.id)) continue;
      const t = this.tmpD.set(r.x, r.y + (r.flags & F.crouch ? 0.75 : 1.15), r.z).sub(cam.position), l = t.length();
      t.divideScalar(l);
      const a = Math.acos(clamp(t.dot(f), -1, 1)) - 0.3 / l;
      if (a < bestA) { bestA = a; b = r; by = Math.atan2(-t.x, -t.z); bp = Math.asin(t.y); }
    }
    if (!b || !this.d.map.col.clear(cam.position.x + f.x * 3, cam.position.y + f.y * 3, cam.position.z + f.z * 3, b.x, b.y + 1.1, b.z)) return 1;
    const t = this.ui.touch, dy = angDelta(Math.atan2(-f.x, -f.z), by), dp = bp - Math.asin(f.y), swipe = Math.hypot(t.lookX, t.lookY);
    // a thumb that is leaving the target gets out at full speed; one that rests without firing is left alone
    if (swipe > 0.3 && Math.abs(dy) > 0.012 && t.lookX * dy > 0 && Math.abs(t.lookX) > Math.abs(t.lookY) * 0.5) return 1;
    if (swipe < 0.01 && !firing) return 1;
    const near = 1 - clamp(bestA / 0.075, 0, 1), pull = (firing ? 3.2 : 1.1) * dt * (0.4 + 0.6 * near);
    this.yaw += clamp(dy * 4, -1, 1) * pull * 0.35;
    this.pitch += clamp(dp * 4, -1, 1) * pull * 0.25;
    return 1 - 0.42 * near;
  }

  frame(dt: number) {
    this.time += dt;
    const { d, me, ui } = this, st = ui.settings, inp = this.input, touch = ui.touch;
    inp.enabled = this.playing && !ui.modal;
    const modal = ui.modal && this.phase !== 'connecting';
    if (modal && inp.locked) inp.unlock();
    if (!modal && this.wasModal && this.playing && !view.touch) inp.lock(); // closing a panel puts the mouse back on the aim
    this.wasModal = modal;
    const run = this.playing, live = run && !ui.modal;
    const c = this.gun();

    // ---- look
    const firing = live && (inp.fire || touch.fire);
    const zoom = this.adsK > 0.5 && c ? st.adsSens / Math.sqrt(c.w.adsZoom) : 1;
    const slowK = live ? this.assist(dt, firing) : 1;
    if (live) {
      const inv = st.invertY ? -1 : 1, mk = 0.0021 * st.sens * zoom, tk = (0.0052 / view.u) * st.sens * zoom * slowK;
      this.yaw -= inp.dx * mk + touch.lookX * tk;
      this.pitch = clamp(this.pitch - (inp.dy * mk + touch.lookY * tk * 0.85) * inv, -1.45, 1.45);
    }
    this.lookT = Math.abs(inp.dx) + Math.abs(inp.dy) + Math.abs(touch.lookX) + Math.abs(touch.lookY) > 0.4 ? 0 : this.lookT + dt;
    inp.dx = inp.dy = 0; touch.lookX = touch.lookY = 0;

    // ---- move
    const mi: MoveInput = { mx: 0, mz: 0, yaw: this.yaw, jump: false, crouch: false, sprint: false, ads: false, speedMul: 1 };
    const riding = run && this.rides.id > 0, driving = riding && this.rides.driving;
    const wantAds = live && !this.sacred && this.phase === 'alive' && !!c && !this.reloading && !me.swim && !driving && (inp.ads || this.adsOn || touch.ads);
    if (live) {
      mi.mx = clamp(inp.axis('KeyD', 'KeyA') + touch.mx, -1, 1); mi.mz = clamp(inp.axis('KeyW', 'KeyS') + touch.mz, -1, 1);
      if (inp.keys.has('Space') || touch.jump) this.jumpBuf = 0.12; else this.jumpBuf -= dt;
      if (this.jumpBuf > 0 && this.crouchOn) { this.crouchOn = false; this.jumpBuf = -1; }
      mi.jump = this.jumpBuf > 0;
      mi.sprint = (inp.keys.has('ShiftLeft') || touch.sprint) && !wantAds && !firing;
      if (mi.sprint && mi.mz > 0.3) this.crouchOn = false;
      mi.crouch = this.crouchOn || touch.crouch; mi.ads = wantAds;
      if (this.walkTo) this.stepUp(mi, dt, firing);
      const wn = this.link.worldNow();
      mi.speedMul = (this.inv && this.inv.adrenUntil > wn ? ADREN_SPEED : 1) * (this.inv?.heal ? 0.6 : 1);
    }
    if (riding) this.steerRide(dt, live, driving, firing || wantAds);
    if (run && !riding) {
      const n = Math.max(1, Math.ceil(dt / 0.02)), wasG = me.grounded, wasPara = me.para, wasSwim = me.swim;
      let land = 0;
      const duck = mi.crouch;
      for (let i = 0; i < n; i++) {
        const y = me.y, g = me.grounded;
        mi.crouch = this.vault(mi, dt / n) || duck;
        land = Math.max(land, stepMove(me, mi, dt / n, d.map.col)); if (me.vy > 0) mi.jump = false;
        this.rides.block(me, me.crouch ? CROUCH_H : STAND_H);
        // a stair or kerb lifts the feet at once: what the last few steps did not lead up to goes into the drawn offset
        if (g && me.grounded) {
          const h = dt / n, dy = me.y - y, max = Math.abs(this.climb) * h + 0.003;
          if (Math.abs(dy) > max) this.vis.y = clamp(this.vis.y - dy + Math.sign(dy) * max, -0.6, 0.6);
          this.climb = damp(this.climb, clamp(dy / h, -6, 6), 12, h);
        } else this.climb = 0;
      }
      if (land > 2) this.dipV -= Math.min(3.4, land * 0.42);
      const surf = d.map.col.groundSurf === 'grass' ? this.groundSurf(me.x, me.z, me.y) : d.map.col.groundSurf;
      if (land > 2) { d.audio.play('land', { vol: clamp(land / 12, 0.25, 1) }); d.fx.puff(this.tmpA.set(me.x, me.y, me.z), surf, clamp(land / 9, 0.5, 1.6)); this.shake = Math.min(1, this.shake + land / 40); }
      if (wasG && !me.grounded && me.vy > 3) d.audio.play('jump');
      if (me.swim && !wasSwim) { d.audio.play('splash'); d.fx.puff(this.tmpA.set(me.x, 0, me.z), 'water', 1.5); }
      if (wasPara && !me.para) this.setPhase('alive');
      const sp = Math.hypot(me.vx, me.vz);
      if (me.grounded && sp > 0.8) {
        this.stepAcc += sp * dt;
        if (this.stepAcc > (sp > 6 ? 2.5 : me.crouch ? 1.3 : 2.05)) { this.stepAcc = 0; d.audio.step(surf, me.x, me.y, me.z, me.crouch ? 0.25 : sp > 6 ? 1 : 0.6, true); if (sp > 6) d.fx.puff(this.tmpA.set(me.x, me.y, me.z), surf, 0.35); }
      }
    }
    this.adsK = damp(this.adsK, wantAds ? 1 : 0, 14, dt);
    this.camCrouch = damp(this.camCrouch, me.crouch ? 1 : 0, 10, dt);
    this.punch = damp(this.punch, 0, 9, dt); this.punchYaw = damp(this.punchYaw, 0, 9, dt);
    this.heat = Math.max(0, this.heat - dt * 3); this.shake = damp(this.shake, 0, 7, dt);

    this.vis.multiplyScalar(Math.exp(-13 * dt));
    for (let q = Math.min(dt, 0.1); q > 0; q -= 0.02) { const h = Math.min(q, 0.02); this.dipV += (-170 * this.dip - 21 * this.dipV) * h; this.dip += this.dipV * h; }
    this.clockwork(dt);
    this.rides.update(dt, this.rt, this.camPos, this.walkers(), this.id);
    const car = riding ? this.rides.mine : null;
    if (car) { seatPos(car.k, car, this.rides.seat, me, car.slope); me.vx = car.vx; me.vz = car.vz; me.vy = 0; me.grounded = me.crouch = true; }
    this.updateRemotes(dt);
    this.updateMe(dt, mi, wantAds);
    this.camera(dt);
    this.aimPoint();
    if (live) this.tryFire(firing, inp.firePressed || (touch.fire && !this.triggerWas));
    inp.firePressed = false; this.triggerWas = touch.fire;

    // ---- send
    for (const m of this.rides.out.splice(0)) this.link.sendBin(encodeDrive({ ...m, seq: (this.inSeq = (this.inSeq + 1) & 0xffff) }));
    if (run) {
      this.sendAcc += dt;
      if (this.sendAcc >= 0.05) {
        this.sendAcc = Math.min(this.sendAcc - 0.05, 0.05);
        if (!this.rides.driving) this.link.sendBin(encodeInput({ seq: (this.inSeq = (this.inSeq + 1) & 0xffff), x: me.x, y: me.y, z: me.z, yaw: this.yaw, pitch: this.pitch, flags: (me.grounded ? F.ground : 0) | (me.crouch ? F.crouch : 0) | (mi.sprint && mi.mz > 0.3 ? F.sprint : 0) | (wantAds ? F.ads : 0) | (me.swim ? F.swim : 0) | (me.para ? F.para : 0) }));
      }
    }
    this.things(dt);
    this.sound();
    const focus = this.tmpA.set(me.x, me.y, me.z);
    if (this.phase === 'dead' || this.phase === 'menu' || this.phase === 'connecting') focus.copy(this.camPos);
    d.env.update(dt, focus, d.camera);
    d.structures.update(this.camPos); d.people?.update(dt, this.link.worldNow(), this.camPos, focus, this.phase === 'menu' || this.phase === 'connecting' ? 7 : 1.2);
    d.booths?.update(dt, this.camPos, this.playing && this.phase === 'alive' ? this.clock : Infinity, this.got, this.hand, this.handK());
    d.fx.update(dt, d.camera);
    d.objects.update(dt, d.camera);
    this.updateHud(dt);
    this.adapt(dt);
  }

  private updateMe(dt: number, mi: MoveInput, ads: boolean) {
    const p = this.pose, me = this.me, ch = this.ch, wn = this.link.worldNow(), inv = this.inv;
    if (this.phase === 'menu' || (this.phase === 'connecting' && !this.deathCam)) {
      const s = this.menuSpot;
      ch.root.position.set(s.x, s.y, s.z);
      Object.assign(p, newPose()); p.yaw = s.yaw + Math.PI + 0.35; p.dist = 3;
      ch.setWeapon(4); ch.setBack(0); ch.setArmor(0, false);
      if (this.lastWristT !== 300) { ch.setTime(300); this.lastWristT = 300; }
      ch.setVisible(true); ch.update(dt, p);
      return;
    }
    ch.root.position.set(me.x, me.y, me.z).add(this.vis);
    if (!this.playing) { ch.update(dt, p); return; }
    p.yaw = this.yaw; p.pitch = this.pitch; p.vx = me.vx; p.vy = me.vy; p.vz = me.vz; p.grounded = me.grounded; p.crouch = me.crouch;
    p.sprint = mi.sprint && mi.mz > 0.3 && me.grounded; p.ads = ads; p.swim = me.swim; p.para = me.para; p.dist = 3; p.dead = false;
    const car = this.rides.mine;
    if (car) { this.rides.sit(car, this.rides.seat, ch.root, p, this.seatV); ch.root.position.add(this.vis); if (this.rides.seat === 0) p.yaw = car.yaw; } else if (p.ride) { p.ride = null; ch.root.quaternion.identity(); }
    const c = this.gun();
    p.reload = c && this.reloading ? clamp(1 - (this.reloadUntil - wn) / c.w.reload, 0, 0.999) : -1;
    if (p.reload < 0) this.boltPlayed = false;
    else if (!this.boltPlayed && this.reloadUntil - wn < 0.4) { this.boltPlayed = true; this.d.audio.play('reloadEnd'); }
    p.heal = inv?.heal ? clamp(1 - (inv.heal - wn) / MED_TIME, 0, 0.999) : -1;
    this.handOn(dt, p, wn);
    if (inv) {
      if (me.para && this.phase === 'para') { const no = holyAt(me.x, undefined, me.z, 5.4); if (no && me.y < 80 && this.time - this.holyT > 3) { this.holyT = this.time; this.ui.toast(`holy_land_${no.kind}`, 'warn'); } }
      const at = me.para || this.phase !== 'alive' ? null : holyAt(me.x, me.y, me.z); if (at && at.id !== this.sacred?.id && at.id !== 'house') this.ui.notice(at.id === 'baitul' || at.id === 'leaders' ? `holy_${at.id}` : `holy_${at.kind}`); this.sacred = at; if (at) this.adsOn = false;
      ch.setWeapon((at ? 0 : c?.w.id ?? 0) as WeaponId);
      const b = [0, 1].find((i) => i !== inv.active && inv.guns[i]);
      ch.setBack((b !== undefined ? inv.guns[b]![0] : 0) as WeaponId);
      ch.setArmor(inv.vest, inv.helmet);
    }
    const t = Math.ceil(this.clock - 0.001); // like the big clock on the screen
    if (t !== this.lastWristT) { this.lastWristT = t; ch.setTime(t); }
    const seen = !this.scoped && (this.camDist > 0.75 || !!car); ch.setVisible(seen); this.hud.arm = seen && !p.para;
    ch.update(dt, p);
  }

  // ================================================================ time booths
  private get booths(): readonly Booth[] { return this.d.map.city?.booths ?? NO_BOOTHS; }
  /** The button: walk the last step to the plate, then put the hand on it. */
  private touchBooth(id: number) {
    const b = this.booths[id - 1], v = this.hud.booth;
    if (!b || !v || this.hand || this.rides.id) return;
    if (v.why !== 'ok') { this.d.audio.play('deny'); this.ui.toast(v.why, 'warn'); return; }
    this.walkTo = { b, t: 0 };
  }
  private stepUp(mi: MoveInput, dt: number, firing: boolean) {
    const w = this.walkTo!, me = this.me, s = standAt(w.b), dx = s.x - me.x, dz = s.z - me.z, d = Math.hypot(dx, dz);
    if (Math.abs(mi.mx) + Math.abs(mi.mz) > 0.2 || mi.jump || firing || this.phase !== 'alive') { this.walkTo = null; return; }
    if (d < 0.05 || (w.t += dt) > 1.3) { this.walkTo = null; this.crouchOn = false; this.link.send({ t: 'booth', id: w.b.id }); return; }
    const k = clamp(d * 2.6, 0.12, 1) / d, sn = Math.sin(this.yaw), cs = Math.cos(this.yaw);
    mi.mx = (dx * cs - dz * sn) * k; mi.mz = (-dx * sn - dz * cs) * k; mi.sprint = false;
  }
  private handK() { return this.hand ? clamp((this.handGot + ((this.link.worldNow() - this.handT) * BOOTH_GIVES) / BOOTH_SEC) / BOOTH_GIVES, 0, 1) : -1; }
  /** What the booth does to my own body, clock and ears. */
  private handOn(dt: number, p: CharPose, wn: number) {
    const id = this.inv?.booth ?? 0;
    if (id !== this.hand) {
      if (this.hand) { const won = Math.round((this.got.get(this.hand) ?? 0) - this.handGot); if (won > 0) this.ui.stole(won, '', false); }
      this.hand = id; this.handT = wn; this.handGot = this.got.get(id) ?? 0; this.handFx = 0;
    }
    p.touch = -1;
    const b = id ? this.booths[id - 1] : null; if (!b) return;
    p.touch = this.handK(); p.reload = p.heal = -1; p.yaw = Math.atan2(this.me.x - b.x, this.me.z - b.z); p.pitch = 0;
    if ((this.handFx -= dt) <= 0) { this.handFx = 0.5; this.d.audio.play('timePickup', { vol: 0.4, rate: 0.85 + p.touch * 0.6 }); this.d.fx.timeHit(this.plate(b), this.ch.toWrist, 9); }
  }
  /** The same for somebody else. */
  private handOf(r: Remote, p: CharPose, dt: number) {
    const b = boothAt(this.booths, r.x, r.y, r.z, 2.4); if (!b) return;
    const was = Math.floor((this.time - dt - r.reloadAt) * 1.6), now = Math.floor((this.time - r.reloadAt) * 1.6), ch = r.ch;
    p.touch = clamp((this.time - r.reloadAt) / BOOTH_SEC, 0, 1); p.reload = p.heal = -1; p.yaw = Math.atan2(r.x - b.x, r.z - b.z); p.pitch = 0;
    if (now !== was && r.dist < 35 && ch) { this.d.fx.timeHit(this.plate(b), ch.toWrist, 9); }
  }
  private plate = (b: Booth) => v3(b.x - Math.sin(b.yaw) * 0.22, b.y + 1.17, b.z - Math.cos(b.yaw) * 0.22);
  private goal: Booth | null = null; private readonly wayV = { x: 0, y: 0, d: 0, side: 0 as -1 | 0 | 1, hot: false }; private readonly wayP = new THREE.Vector3();
  /** Where on the screen the booth to run to stands; at the edge when it is out of the picture. */
  private wayTo(b: Booth | null): HudState['way'] {
    if (!b || !this.playing || this.clock >= BOOTH_CALL) return null;
    const c = this.d.camera, w = this.wayV, p = this.wayP.set(b.x, b.y + BOOTH.top + 0.5, b.z).applyMatrix4(c.matrixWorldInverse), px = view.h / (2 * Math.tan((c.fov * Math.PI) / 360));
    const deep = Math.max(0.5, -p.z), m = 0.2 * view.w; let x = view.w / 2 + (p.x / deep) * px, y = view.h / 2 - (p.y / deep) * px;
    w.side = p.z > -0.5 ? (p.x < 0 ? -1 : 1) : x < m ? -1 : x > view.w - m ? 1 : 0;
    if (w.side) { x = w.side < 0 ? m : view.w - m; y = view.h * 0.42; }
    w.x = x; w.y = clamp(y, view.h * 0.37, view.h * 0.62); w.d = Math.round(Math.hypot(b.x - this.me.x, b.z - this.me.z)); w.hot = this.clock < BOOTH_BELOW;
    return w;
  }
  private boothView(wn: number): HudState['booth'] {
    if (this.phase !== 'alive' || this.rides.id) return null;
    const b = this.hand ? this.booths[this.hand - 1] : boothAt(this.booths, this.me.x, this.me.y, this.me.z); if (!b) return null;
    const got = this.got.get(b.id) ?? 0, on = this.hand ? this.handK() : -1;
    return { id: b.id, give: this.hand ? BOOTH_GIVES * (1 - on) : BOOTH_GIVES - got, on, why: got >= BOOTH_GIVES - 0.5 ? 'used' : this.clock >= BOOTH_BELOW ? 'rich' : 'ok' };
  }

  private rp = newPose(); private seatV = { x: 0, y: 0, z: 0 };
  private clockwork(dt: number) {
    // Bodies run on their own clock that advances with the frames and only leans toward the network's estimate, held back
    // by one snapshot plus the worst recent delay. An uneven connection then costs a little delay, not a stutter.
    this.late = Math.max(0.03, this.late - dt * 0.012);
    const goal = this.link.worldNow() - clamp(0.06 + this.late, INTERP_DELAY * 0.8, 0.34), off = goal - this.rt;
    this.rt = Math.abs(off) > 0.4 ? goal : this.rt + dt * (1 + clamp(off * 2.5, -0.15, 0.15));
  }
  /** Everybody on foot I can see. */
  private *walkers() { for (const r of this.remotes.values()) if (this.time - r.seen < 0.6 && !(r.flags & F.para) && !this.rides.of(r.id)) yield r; }
  private updateRemotes(dt: number) {
    const cam = this.camPos, col = this.d.map.col;
    for (const r of this.remotes.values()) {
      const b = r.buf, n = b.length;
      if (!n || this.time - r.seen > 2.5) { if (r.ch) { this.freeChar(r.ch); r.ch = null; } continue; }
      const gap = n > 1 ? b[n - 1].t - b[n - 2].t : 0.05, lag = gap > 0.12 ? 0.16 : 0;
      r.lag = r.ch ? r.lag + clamp(lag - r.lag, -0.15 * dt, 0.3 * dt) : lag;
      const t = this.rt - r.lag;
      let i = n - 1;
      while (i > 0 && b[i].t > t) i--;
      const A = b[i], B = b[Math.min(i + 1, n - 1)], ox = r.x, oy = r.y, oz = r.z;
      const k = B === A ? 0 : clamp((t - A.t) / (B.t - A.t), 0, 1);
      r.x = lerp(A.s.x, B.s.x, k); r.y = lerp(A.s.y, B.s.y, k); r.z = lerp(A.s.z, B.s.z, k);
      if (B === A && n > 1 && t > A.t) { const P = b[n - 2], q = Math.min(t - A.t, 0.08) / (A.t - P.t || 1); r.x += (A.s.x - P.s.x) * q; r.z += (A.s.z - P.s.z) * q; } // late: carry on for a moment
      r.yaw = lerpAngle(A.s.yaw, B.s.yaw, k); r.pitch = lerp(A.s.pitch, B.s.pitch, k);
      const s = k > 0.5 ? B.s : A.s;
      const was = r.flags; r.flags = s.flags; r.w = s.w; r.time = s.time;
      r.dist = Math.hypot(r.x - cam.x, r.y - cam.y, r.z - cam.z);
      if (B !== A && B.t > A.t) { const q = B.t - A.t; r.vx = (B.s.x - A.s.x) / q; r.vy = (B.s.y - A.s.y) / q; r.vz = (B.s.z - A.s.z) / q; }
      else { r.vx *= 0.8; r.vz *= 0.8; r.vy *= 0.8; }
      if ((s.flags & F.reload) && !(was & F.reload)) r.reloadAt = this.time;
      if ((s.flags & F.heal) && !(was & F.heal)) r.healAt = this.time;
      const seat = this.rides.of(r.id), inside = seat && seat.car.ready ? seat : null;
      if (inside) { r.lag = inside.car.lag - inside.car.age; seatPos(inside.car.k, inside.car, inside.seat, r, inside.car.slope); r.vx = inside.car.vx; r.vz = inside.car.vz; r.vy = 0; r.dist = Math.hypot(r.x - cam.x, r.y - cam.y, r.z - cam.z); }
      const far = this.d.q.viewDist;
      if (r.dist > far) { if (r.ch) { this.freeChar(r.ch); r.ch = null; } continue; }
      if (!r.ch) { r.ch = this.takeChar(r.skin); r.shownTime = -1; }
      const ch = r.ch, p = this.rp;
      ch.root.position.set(r.x, r.y, r.z);
      p.yaw = r.yaw; p.pitch = r.pitch; p.vx = r.vx; p.vy = r.vy; p.vz = r.vz;
      p.grounded = !!(s.flags & F.ground); p.crouch = !!(s.flags & F.crouch); p.sprint = !!(s.flags & F.sprint); p.ads = !!(s.flags & F.ads) || this.time - r.shotAt < 0.6;
      p.swim = !!(s.flags & F.swim); p.para = !!(s.flags & F.para); p.dead = false; p.dist = r.dist;
      const w = WEAPONS[r.w];
      p.reload = s.flags & F.reload && w ? clamp((this.time - r.reloadAt) / w.reload, 0, 0.999) : -1;
      p.heal = s.flags & F.heal ? clamp((this.time - r.healAt) / MED_TIME, 0, 0.999) : -1;
      p.touch = -1;
      if ((s.flags & HAND) === HAND) this.handOf(r, p, dt);
      if (inside) this.rides.sit(inside.car, inside.seat, ch.root, p, this.seatV); else if (p.ride) { p.ride = null; }
      if (!inside) ch.root.quaternion.identity();
      ch.setWeapon((r.dist < 160 && !p.para && holyAt(r.x, r.y, r.z) ? 0 : r.w) as WeaponId); ch.setBack(((s.flags >> F.backShift) & 7) as WeaponId); ch.setArmor((s.flags >> F.vestShift) & 3, !!(s.flags & F.helmet));
      if (r.time !== r.shownTime && r.dist < 90) { r.shownTime = r.time; ch.setTime(r.time); }
      ch.update(dt, p);
      // footsteps
      if (p.grounded && !inside && r.dist < 42) {
        const m = Math.hypot(r.x - ox, r.z - oz), sp = Math.hypot(r.vx, r.vz);
        r.stepAcc += m;
        if (m < 3 && sp > 0.8 && r.stepAcc > (sp > 6 ? 2.5 : p.crouch ? 1.3 : 2.05)) {
          r.stepAcc = 0; col.ground(r.x, r.z, r.y + 0.4);
          const g = col.groundSurf === 'grass' ? this.groundSurf(r.x, r.z, r.y) : col.groundSurf;
          this.d.audio.step(g, r.x, r.y, r.z, p.crouch ? 0.2 : sp > 6 ? 1 : 0.65, false);
        }
      }
      if (r.wasPara && !p.para && r.dist < 90) this.d.fx.puff(this.tmpA.set(r.x, r.y, r.z), 'dirt', 1);
      r.wasPara = p.para; void oy;
    }
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const c = this.corpses[i];
      if (this.time > c.until) { this.freeChar(c.ch); this.corpses.splice(i, 1); continue; }
      const y = c.ch.root.position;
      if (y.y > c.floor) { c.vy -= 18 * dt; y.y = Math.max(c.floor, y.y + c.vy * dt); }
      c.pose.vx = damp(c.pose.vx, 0, 6, dt); c.pose.vz = damp(c.pose.vz, 0, 6, dt);
      c.pose.dist = y.distanceTo(cam);
      c.ch.update(dt, c.pose);
    }
  }

  /**
   * In the air towards a window: a standing body does not fit, and a full jump hits the lintel with the head. So the legs come
   * up, the rise stops under the lintel and the body keeps moving, all inside the normal walking speed.
   */
  private vault(mi: MoveInput, h: number): boolean {
    const me = this.me, col = this.d.map.col, l = Math.hypot(mi.mx, mi.mz);
    if (me.grounded || me.para || me.swim || l < 0.3) return false;
    const s = Math.sin(mi.yaw), c = Math.cos(mi.yaw), wx = (mi.mx * c - mi.mz * s) / l, wz = (-mi.mx * s - mi.mz * c) / l;
    const top = col.ceiling(me.x + wx * 0.5, me.z + wz * 0.5, me.y + CROUCH_H - 0.05, RADIUS);
    if (top > me.y + STAND_H + 0.05 || col.raycast(me.x, me.y + 0.75, me.z, wx, 0, wz, 1)) return false;
    me.vy = Math.min(me.vy, Math.max(0, (top - CROUCH_H - 0.03 - me.y) / h));
    const f = me.vx * wx + me.vz * wz; if (f < 3) { me.vx += wx * (3 - f); me.vz += wz * (3 - f); }
    return true;
  }

  private camera(dt: number) {
    const cam = this.d.camera, me = this.me, col = this.d.map.col, c = this.gun();
    let fov = BASE_FOV;
    if (this.phase === 'menu' || (this.phase === 'connecting' && !this.deathCam)) {
      const s = this.menuSpot, sway = Math.sin(this.time * 0.25) * 0.05, a = s.yaw + Math.PI + sway, dist = 2.9, off = (this.d.map.city ? -0.115 : 0.098) * view.w / view.h; // the map of Dhaka is wide: the figure stands further left, so that its clock is seen
      // the character stands just right of centre, between the menu columns
      const fx = -Math.sin(a), fz = -Math.cos(a), rx = Math.cos(a), rz = -Math.sin(a);
      cam.position.set(s.x + fx * dist + rx * off, s.y + 1.42 + Math.sin(this.time * 0.4) * 0.015, s.z + fz * dist + rz * off);
      cam.lookAt(s.x + rx * off, s.y + 1.12, s.z + rz * off);
      this.camPos.copy(cam.position);
      fov = 46;
    } else if (this.deathCam && !this.playing) {
      const q = this.deathCam, t = this.time - q.t, k = this.remotes.get(q.by), at = this.tmpA;
      // my own body first, then the one who has my time now; if that one dies or leaves, the view rests where it was
      if (k && t > 1.8) { q.at.set(k.x, k.y + 0.6, k.z); q.yaw += angDelta(q.yaw, k.yaw) * (1 - Math.exp(-3 * dt)); at.copy(q.at).setY(k.y + 1.2); } else at.copy(q.at).setY(q.at.y + 0.6);
      const a = q.yaw + Math.sin(t * 0.3) * 0.5, dist = 4.2, up = 1.7;
      const h = col.raycast(at.x, at.y, at.z, Math.sin(a) * 0.93, 0.36, Math.cos(a) * 0.93, dist), l = h ? Math.max(0.5, h.dist - 0.25) : dist;
      const goal = this.tmpB.set(at.x + Math.sin(a) * l * 0.93, at.y + l * 0.36 + up * 0.1, at.z + Math.cos(a) * l * 0.93);
      this.camPos.lerp(goal, 1 - Math.exp(-(t > 1.8 && t < 2.2 ? 30 : 6) * dt));
      cam.position.copy(this.camPos); cam.lookAt(at);
    } else if (this.rides.mine) fov = this.rideCamera(this.rides.mine, c?.w ?? null);
    else {
      const yaw = this.yaw + this.punchYaw, pitch = clamp(this.pitch + this.punch, -1.5, 1.5);
      const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
      const eye = me.y + this.vis.y + lerp(EYE_STAND, EYE_CROUCH, this.camCrouch) + (me.para ? 0.4 : 0) + this.dip, mx = me.x + this.vis.x, mz = me.z + this.vis.z;
      const scoped = !!c?.w.scope && this.adsK > 0.75, ads = this.adsK;
      if (scoped) { cam.position.set(mx - sy * 0.1, eye, mz - cy * 0.1); this.camDist = 0; }
      else {
        const side = lerp(0.62, 0.48, ads), up = lerp(0.28, 0.1, ads), want = me.para ? 6.2 : lerp(2.75, 1.25, ads);
        // shoulder first, then straight back from it
        const px = mx, py = eye, pz = mz;
        const hs = col.raycast(px, py, pz, cy, 0, -sy, side + 0.25), sd = hs ? Math.max(0, hs.dist - 0.25) : side;
        const hx = px + cy * sd, hz = pz - sy * sd, hy = py + up;
        const bx = sy * cp, by = -sp, bz = cy * cp;
        const h = col.raycast(hx, hy, hz, bx, by, bz, want + 0.3), lim = h ? Math.max(0.15, h.dist - 0.3) : want;
        // a trunk beside that line can still hide my whole body: ease in front of it (the line itself is clear, so no snap)
        const ex = hx + bx * lim - px, ey = hy + by * lim - py, ez = hz + bz * lim - pz, el = Math.hypot(ex, ey, ez);
        const e = lim > 0.9 && !me.para ? col.raycast(px, py, pz, ex / el, ey / el, ez / el, el - 0.1) : null, goal = e ? clamp(lim * e.dist / el - 0.35, 0.9, lim) : lim;
        this.camDist = lim < this.camDist ? lim : damp(this.camDist, goal, goal < this.camDist ? 11 : 7, dt);
        cam.position.set(hx + bx * this.camDist, hy + by * this.camDist, hz + bz * this.camDist);
        const floor = this.d.map.terrain.height(cam.position.x, cam.position.z) + 0.15;
        if (cam.position.y < floor) cam.position.y = floor;
      }
      const s = this.shake * 0.02, t = this.time * 38;
      cam.rotation.set(pitch + Math.sin(t) * s, yaw + Math.sin(t * 1.3 + 1) * s, Math.sin(t * 0.7) * s * 0.6, 'YXZ');
      this.camPos.copy(cam.position);
      const z = c?.w.adsZoom ?? 1.2;
      fov = scoped ? BASE_FOV / z : lerp(BASE_FOV + (Math.hypot(me.vx, me.vz) > 6 ? 5 : 0), BASE_FOV / Math.min(z, 1.6), ads);
    }
    // getting on and off moves the eye, it does not teleport it
    if (this.camCut) { this.camCut = false; this.camOff.subVectors(this.camWas, cam.position); if (this.camOff.length() > 9) this.camOff.set(0, 0, 0); }
    this.camOff.multiplyScalar(Math.exp(-7 * dt)); if (this.playing) cam.position.add(this.camOff); this.camWas.copy(cam.position);
    // keep horizontal field sane on very wide phones
    const aspect = view.w / view.h;
    if (aspect > 2.05) fov *= 2.05 / aspect * 0.5 + 0.5;
    this.fov = this.scoped ? fov : damp(this.fov, fov, 14, dt);
    if (Math.abs(cam.fov - this.fov) > 0.01 || Math.abs(cam.aspect - aspect) > 1e-3) { cam.fov = this.fov; cam.aspect = aspect; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
  }

  private camWas = v3();
  /** Stick, pedals and view while sitting in a vehicle. The view turns with the body; a driver's comes back to the road by itself. */
  private steerRide(dt: number, live: boolean, driving: boolean, aiming: boolean) {
    const R = this.rides, i = R.input, inp = this.input, t = this.ui.touch, car = R.mine;
    if (!car) return;
    if (driving) {
      const y = live ? clamp(inp.axis('KeyW', 'KeyS') + inp.axis('ArrowUp', 'ArrowDown') + (Math.abs(t.mz) > 0.8 && Math.abs(t.mx) < 0.5 ? t.mz : 0), -1, 1) : 0; // the stick steers; straight up or down it is the pedal too, and it locks as for running
      i.steer = live ? clamp(inp.axis('KeyD', 'KeyA') + inp.axis('ArrowRight', 'ArrowLeft') + Math.sign(t.mx) * Math.abs(t.mx) ** 1.3, -1, 1) : 0;
      i.gas = live ? (t.gas ? 1 : t.brake ? -1 : y) : 0; i.brake = !live || inp.keys.has('Space') || (t.gas && t.brake); i.horn = live && (inp.keys.has('KeyH') || t.horn);
    }
    const was = this.rideYaw; this.rideYaw += angDelta(this.rideYaw, car.yaw) * (1 - Math.exp(-7.5 * dt));
    if (driving || !aiming) this.yaw += angDelta(was, this.rideYaw);
    if (driving && this.lookT > 1.1 && Math.abs(car.speed) > 1.5) { const k = 1 - Math.exp(-2.6 * dt); this.yaw += angDelta(this.yaw, car.yaw) * k; this.pitch += (-0.19 - this.pitch) * k; }
    if (R.jolt) { if (R.jolt > 1.5) this.shake = Math.min(1.1, this.shake + R.jolt * 0.07); R.jolt = 0; }
  }
  /** Behind the vehicle for the driver, above the roof and over the shoulder for a passenger. */
  private rideCamera(car: Car, w: WeaponDef | null): number {
    const cam = this.d.camera, col = this.d.map.col, me = this.me, yaw = this.yaw + this.punchYaw, pitch = clamp(this.pitch + this.punch, -1.2, 1.2), ads = this.adsK, drv = this.rides.driving;
    const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch), side = drv ? 0 : lerp(0.42, 0.34, ads);
    const px = (drv ? car.x : me.x) + cy * side, pz = (drv ? car.z : me.z) - sy * side, py = car.y + (drv ? 1.72 : 2.2), want = drv ? 5.2 + Math.min(0.9, Math.abs(car.speed) * 0.05) : lerp(3.4, 1.5, ads);
    // up to the roof first, then straight back
    const up = col.raycast(car.x, car.y + 1.2, car.z, 0, 1, 0, py - car.y - 1), y0 = up ? car.y + 1.2 + Math.max(0, up.dist - 0.25) : py;
    const h = col.raycast(px, y0, pz, sy * cp, -sp, cy * cp, want + 0.3), lim = h ? Math.max(0.3, h.dist - 0.3) : want;
    this.camDist = lim < this.camDist ? lim : damp(this.camDist, lim, 6, 0.016);
    cam.position.set(px + sy * cp * this.camDist, y0 - sp * this.camDist, pz + cy * cp * this.camDist);
    const floor = this.d.map.terrain.height(cam.position.x, cam.position.z) + 0.25; if (cam.position.y < floor) cam.position.y = floor;
    const s = this.shake * 0.02, t = this.time * 38;
    cam.rotation.set(pitch + Math.sin(t) * s, yaw + Math.sin(t * 1.3 + 1) * s, Math.sin(t * 0.7) * s * 0.6 + (drv ? car.roll * 0.25 : 0), 'YXZ');
    this.camPos.copy(cam.position);
    return lerp(BASE_FOV + Math.min(9, Math.abs(car.speed) * 0.6), BASE_FOV / Math.min(w?.adsZoom ?? 1.2, 1.6), ads);
  }

  private things(dt: number) {
    const o = this.d.objects, wn = this.link.worldNow();
    for (const n of this.nades.values()) {
      n.acc = Math.min(n.acc + dt, 0.2);
      while (n.acc >= 1 / 60) { n.acc -= 1 / 60; if (stepNade(n, this.d.map.col) && this.tmpA.set(n.x, n.y, n.z).distanceTo(this.camPos) < 40) this.d.audio.play('nadeBounce', { x: n.x, y: n.y, z: n.z }); }
      o.moveNade(n.id, n.x, n.y, n.z);
    }
    for (const [id, q] of this.drops) o.setDrop(id, q.x, q.y, q.z, q.opened ? 999 : wn - q.t0, q.opened);
    const r = this.rift;
    if (r) {
      const on = wn >= r[3] && wn < r[4];
      if (on && !this.riftWas && this.phase !== 'menu') { this.ui.notice('riftOpen'); this.d.audio.play('riftStart'); }
      this.riftWas = on;
      o.setRift({ x: r[0], y: r[1], z: r[2], radius: RIFT_RADIUS, active: on });
    } else { o.setRift(null); this.riftWas = false; }
    const k = this.lastBoard?.king ?? 0;
    if (k && k !== this.id && this.remotes.has(k)) { const q = this.remotes.get(k)!; o.setKing(this.time - q.seen < 2.5 ? this.tmpA.set(q.x, q.y, q.z) : null); } else o.setKing(null);
  }

  private sound() {
    const a = this.d.audio, me = this.me, cam = this.d.camera, y = this.phase === 'menu' || this.phase === 'dead' ? cam.rotation.y : this.yaw;
    a.listener(this.camPos.x, this.camPos.y, this.camPos.z, y); this.rides.listen(this.camPos.x, this.camPos.y, this.camPos.z, y);
    if (this.d.town) this.d.town.frame(this.link.worldNow(), this.camPos.x, this.camPos.y, this.camPos.z, y, this.playing ? me.x : NaN, me.y, me.z, this.phase === 'menu' ? 0.5 : 0.9);
    else a.loop('ambient', this.phase === 'menu' ? 0.5 : 0.8);
    a.loop('wind', me.para && this.playing ? clamp(0.5 + Math.hypot(me.vx, me.vz) / 22, 0, 1) : this.rides.id ? clamp(Math.hypot(me.vx, me.vz) / 34, 0, 0.36) : 0);
    const wn = this.link.worldNow();
    let plane = 0, px = 0, pz = 0;
    if (this.phase !== 'menu') for (const q of this.drops.values()) { const t = wn - q.t0; if (!q.opened && t > -4 && t < 12) { plane = 1 - Math.abs(t) / 12; px = q.x; pz = q.z; } }
    a.loop('plane', plane, px, 60, pz);
    const r = this.rift;
    if (r && this.riftWas && this.phase !== 'menu') a.loop('rift', 1, r[0], r[1] + 1, r[2]); else a.loop('rift', 0);
    a.loop('heartbeat', !this.playing ? 0 : this.phase === 'alive' && this.clock < 45 ? 0.3 + 0.65 * (1 - this.clock / 45) : 0);
    if (this.playing && this.phase === 'alive') {
      const t = Math.ceil(this.clock);
      if (t < 30 && t !== this.lastTick && t < this.lastTick) a.play('lowTime', { rate: t < 10 ? 1.15 : 1, vol: t < 10 ? 1 : 0.65 });
      if (t <= BOOTH_BELOW && this.lastTick > BOOTH_BELOW && this.time - this.lowAt > 20) { this.lowAt = this.time; this.ui.notice('lowTime'); }
      this.lastTick = t;
    }
  }

  private updateHud(dt: number) {
    const h = this.hud, me = this.me, inv = this.inv, wn = this.link.worldNow(), c = this.gun();
    h.time = this.clock; h.drain = drainRate(this.clock); h.armor = this.armor;
    h.x = me.x; h.y = me.y; h.z = me.z; h.yaw = this.yaw;
    h.crouch = me.crouch; h.ads = this.adsK > 0.5; h.scoped = this.scoped; h.swim = me.swim;
    this.blk = (this.aim.blocked || !this.canShoot(c?.w.cls ?? 'pistol')) && this.phase === 'alive' && !!c && !h.scoped ? Math.min(1, this.blk + dt) : 0; h.blocked = this.blk > 0.09 || (this.phase === 'alive' && !!(this.sacred ?? this.aim.holy)); h.holy = !!this.sacred;
    h.spread = this.spread(); h.fov = (this.fov * Math.PI) / 180;
    h.altitude = me.para ? Math.max(0, me.y - this.d.map.col.ground(me.x, me.z, me.y)) : 0;
    h.ping = Math.round(this.link.ping); h.fps = this.fps; h.ride = this.phase === 'alive' ? this.rides.panel(this.id) : null;
    if (inv) {
      h.vest = inv.vest; h.helmet = inv.helmet; h.active = inv.active;
      for (let i = 0; i < 3; i++) {
        const g = inv.guns[i];
        if (!g) { h.slots[i] = null; continue; }
        const s = h.slots[i] ?? (h.slots[i] = { w: g[0], mag: 0, reserve: 0 });
        s.w = g[0]; s.mag = g[1]; s.reserve = inv.ammo[WEAPONS[g[0]].ammo];
      }
      h.med = inv.med; h.frag = inv.frag; h.smoke = inv.smoke; h.adren = inv.adren;
      h.adrenLeft = Math.max(0, inv.adrenUntil - wn); h.pulseLeft = Math.max(0, inv.pulseUntil - wn); h.protectedFor = this.phase === 'alive' ? Math.max(0, inv.protectUntil - wn) : 0;
      h.reload = c && this.reloading ? this.pose.reload : -1; h.heal = inv.heal ? this.pose.heal : -1;
    }
    const r = this.rift;
    h.inRift = !!r && this.riftWas && Math.hypot(me.x - r[0], me.z - r[2]) < RIFT_RADIUS && this.phase === 'alive';
    if (r) { const on = wn >= r[3]; h.rift ??= { x: 0, z: 0, active: false, left: 0 }; h.rift.x = r[0]; h.rift.z = r[2]; h.rift.active = on; h.rift.left = Math.max(0, (on ? r[4] : r[3]) - wn); } else h.rift = null;
    this.nearT -= dt;
    if (this.nearT <= 0) { this.nearT = 0.12; this.slowHud(wn); }
    const e = this.aim.ent, o = this.d.camera.position; this.d.camera.updateMatrixWorld(); this.tags.update(dt, this.time, this.d.camera, this.playing && this.phase === 'alive' ? this.remotes.values() : [], e ? e.id : 0, this.mate, this.clearLine);
    h.way = this.wayTo(this.goal);
    h.target = !!e && this.playing && !this.aim.holy && !this.sacred && e.dist < 160 && !this.tags.smoky(o.x, o.y, o.z, e.x, e.y + 1.2, e.z);
    this.ui.update(h, dt); this.ch.follow(this.ui.clock);
  }
  private slowHud(wn: number) {
    const h = this.hud, me = this.me, near = this.near, inv = this.inv, b = this.lastBoard;
    near.length = 0; h.crate = null; h.booth = this.boothView(wn); h.car = this.phase === 'alive' && !this.rides.id && !me.swim ? this.rides.near(me) : null;
    if (this.phase === 'alive' && !this.rides.id) {
      for (const i of this.items.values()) {
        const dx = i.x - me.x, dz = i.z - me.z, d = Math.hypot(dx, dz);
        if (d < PICK_RANGE && Math.abs(i.y - me.y) < 1.8) near.push({ id: i.id, kind: i.kind, amount: i.amount, dist: d });
      }
      near.sort((p, q) => p.dist - q.dist);
      if (near.length > 6) near.length = 6;
      for (const [id, q] of this.drops) if (!q.opened && wn - q.t0 > AIRDROP_FALL && Math.hypot(q.x - me.x, q.z - me.z) < PICK_RANGE + 0.6) h.crate = id;
    }
    h.kills = this.myKills;
    if (b) {
      h.alive = b.alive; h.online = b.alive; h.rank = b.rank;
      h.top = b.top.map(([id, time, kills]) => ({ id, name: id === this.id ? this.ui.settings.name : this.remotes.get(id)?.name ?? '...', time, kills, self: id === this.id }));
    }
    const bl: Blip[] = [];
    for (let i = this.shotBlips.length - 1; i >= 0; i--) { const s = this.shotBlips[i], a = this.time - s.t; if (a > 2.5) this.shotBlips.splice(i, 1); else bl.push({ x: s.x, z: s.z, kind: 'shot', fade: 1 - a / 2.5 }); }
    const pulse = inv && inv.pulseUntil > wn;
    // a handful of friends on a big map: everybody shows up for a moment
    const all = this.room.on && this.playing && !!b && shown(wn, b.alive);
    if (all && !this.shownWas) { this.d.audio.play('pulse', { vol: 0.6 }); if (!this.shownTold) { this.shownTold = true; this.ui.toast('shown'); } }
    this.shownWas = all;
    for (const r of this.remotes.values()) {
      if (this.time - r.seen > 2.5) continue;
      if (b && r.id === b.king) bl.push({ x: r.x, z: r.z, kind: 'king' });
      else if (all) bl.push({ x: r.x, z: r.z, kind: 'enemy', yaw: r.yaw, compass: true });
      else if (pulse && Math.hypot(r.x - me.x, r.z - me.z) < PULSE_RANGE) bl.push({ x: r.x, z: r.z, kind: 'enemy', yaw: r.yaw });
    }
    for (const q of this.drops.values()) if (!q.opened) bl.push({ x: q.x, z: q.z, kind: 'crate' });
    if (this.rift) bl.push({ x: this.rift[0], z: this.rift[2], kind: 'rift', fade: this.riftWas ? 1 : 0.5 });
    this.goal = this.phase === 'alive' && !this.hand ? nearestBooth(this.booths, me.x, me.z, (z) => (this.got.get(z.id) ?? 0) < BOOTH_GIVES - 0.5) : null;
    if (this.goal) bl.push({ x: this.goal.x, z: this.goal.z, kind: 'booth', fade: this.clock < BOOTH_CALL ? 1 : 0 });
    h.blips = bl;
  }

  /** Hold the frame rate by trading resolution, slowly and only when it matters. */
  /**
   * Dynamic resolution. Drops in steps while the frame rate is poor, climbs back when there is room.
   * A drop that does not help means the CPU is the limit, so the sharper picture comes back and stays for a while.
   */
  private adapt(dt: number) {
    this.frames++; this.fpsT += dt;
    if (this.fpsT < 0.5) return;
    this.fps = Math.round(this.frames / this.fpsT); this.frames = 0; this.fpsT = 0;
    if (document.hidden || this.time < 4) return;
    const base = Math.min(devicePixelRatio || 1, this.d.q.maxDpr), floor = Math.min(1, Math.max(0.55, 0.72 / base)), s = this.scale;
    if (this.fps < 43) { this.slow++; this.fast = 0; } else if (this.fps > 55) { this.fast++; this.slow = Math.max(0, this.slow - 1); } else this.fast = 0;
    if (this.probe && this.time > this.probe.at) {
      const p = this.probe; this.probe = null;
      if (this.fps < p.fps * 1.07 && this.fps < 50) { this.scale = p.from; this.holdUntil = this.time + 25; this.slow = 0; }
    }
    if (!this.probe && this.slow >= 3 && s > floor && this.time > this.holdUntil) {
      if (this.time - this.raisedAt < 6) this.noRaiseUntil = this.time + 40; // the last climb was too much
      this.probe = { from: s, fps: this.fps, at: this.time + 1.6 };
      this.scale = Math.max(floor, s * 0.85); this.slow = 0;
    } else if (this.fast >= 8 && s < 1 && this.time > this.noRaiseUntil) { this.scale = Math.min(1, s * 1.12); this.fast = 0; this.raisedAt = this.time; }
    if (s !== this.scale) this.resize();
  }
  resize() {
    const dpr = Math.min(devicePixelRatio || 1, this.d.q.maxDpr) * this.scale;
    this.d.renderer.setDrawingBufferSize(view.w, view.h, dpr); // both at once: every step in between would be a new buffer
  }
  /** Leave the match when the tab has been in the background for a while: a fighter nobody drives only burns quota. */
  watchdog() {
    this.room.tick(this.phase === 'menu');
    // a lost request must never leave the player on the connecting screen
    if (this.phase === 'connecting' && this.link.live && this.time - this.askedAt > 4) { this.askedAt = this.time; this.sendSpawn(); }
    if (this.hidden && this.playing && document.hidden) { this.boxes++; if (this.boxes > 40) { this.boxes = 0; this.quit(); } } else this.boxes = 0;
  }
  get stats() { return { fps: this.fps, scale: this.scale, phase: this.phase, link: this.link.state, ping: this.link.ping, id: this.id, clock: this.clock, remotes: this.remotes.size, chars: [...this.remotes.values()].filter((r) => r.ch).length, pos: [this.me.x, this.me.y, this.me.z], calls: this.d.renderer.info.render.calls, tris: this.d.renderer.info.render.triangles }; }
}
