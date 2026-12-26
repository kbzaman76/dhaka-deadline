/** Fighters: 12 outfits, armour, life clock, weapons in hand and all their animation. See char/ for the parts. */
import * as THREE from 'three';
import type { CharacterApi, CharPose, V3 } from '../contracts';
import type { Quality } from '../quality';
import type { WeaponId } from '../../shared/items';
import { SKIN_COUNT } from '../../shared/skins';
import { createWeapon, GUN_ASSETS, weaponGeometry } from './weapons';
import { Animator, useRig, type GunAnchors } from './char/animator';
import { Canopy } from './char/canopy';
import { DIGIT_TEX } from './char/digits';
import { lightGun } from './char/gunlight';
import { clocks } from './char/hologram';
import { LifeClock, type Wearer } from './char/lifeclock';
import { charMaterial, DETAIL_TEX, FlatSkeleton, P } from './char/material';
import { charData, charGeometry, CHAR_FILE, J, NMAT, PARAMS, type Outfit } from './char/rig';

export const CHAR_ASSETS: string[] = [CHAR_FILE, DETAIL_TEX, DIGIT_TEX, ...GUN_ASSETS];

export { SKINS } from '../../shared/skins';

const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _q2 = new THREE.Quaternion(), _m = new THREE.Matrix4();

/** How a slung gun lies on the back, in chest space: muzzle over the left shoulder, flat against the pack. Slot 1 mirrors it. */
const slingQ = [-1, 1].map((s) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, s), new THREE.Vector3(0.9 , -s * -0.436, 0).multiplyScalar(s === -1 ? 1 : -1), new THREE.Vector3(-s * -0.436, -0.9, 0))));

/** Thickness of the back plate by vest level. */
const VEST = [0, 0.012, 0.024, 0.034];
/** How far knobs and handles stick out past the body of a gun on its +x and -x sides; those press into the pack instead of holding the gun off it. */
const knobs = new Map<number, [number, number]>();
function knob(id: number, side: 0 | 1): number {
  let k = knobs.get(id);
  if (!k) {
    const g = weaponGeometry(id as WeaponId), b = g.boundingBox!, x = Array.from({ length: g.attributes.position.count }, (_, i) => g.attributes.position.getX(i)).sort((p, q) => p - q), n = x.length;
    knobs.set(id, (k = [b.max.x - x[Math.floor(n * 0.88)], x[Math.floor(n * 0.12)] - b.min.x]));
  }
  return k[side];
}

/** What a fighter can do beyond the common contract: the life clock's reactions. */
export interface Fighter extends CharacterApi {
  /** Seconds won: the figures run up with a bright pulse and "+0:55" rises from the arm. Calls in quick succession grow into one number. The clock counts them at once, the next setTime confirms. */
  gain(seconds: number, quiet?: boolean): void;
  /** Seconds lost to a bullet: the figures run down, flash red and tear, "-0:55" breaks off the arm. */
  lose(seconds: number): void;
  /** My own body: its projection is always up. Without this call the one that is updated with dist = 3 counts as mine. */
  setOwn(v: boolean): void;
  follow(seconds: number): void;
  /** wrist() without an argument, always the same function and the same vector: hand it to fx.timeHit and fx.timeSteal. */
  readonly toWrist: () => V3;
}
/** Free line between two points of the world, so that a projection never gives away somebody behind a wall. Defaults to the city's colliders. */

class Body implements Fighter {
  readonly root = new THREE.Group();
  private readonly inner = new THREE.Group();
  private readonly skel = new FlatSkeleton(NMAT);
  private readonly mesh: THREE.SkinnedMesh;
  private readonly anim: Animator;
  private readonly canopy: Canopy;
  private outfit!: Outfit;
  private skin = -1; private vest = 0; private helmet = false; private far = false;
  private gunId = 0; private backId = 0; private gun: THREE.Group | null = null; private back: THREE.Group | null = null;
  private clock!: LifeClock; private own: boolean | null = null; private readonly wearer: Wearer = { x: 0, y: 0, z: 0, chest: 1.3, yaw: 0, lamp: new THREE.Vector3(), local: new THREE.Vector3(), dist: 3, own: false, dead: false, hidden: false, ads: false, flow: false };
  private readonly _wrist = new THREE.Vector3(); readonly toWrist = () => this.wrist(this._wrist);
  private frame = (Math.random() * 8) | 0; private pending = 0; private dead = false; private fresh = true; private rested = false; private gunFar = false;

  constructor(skin: number, private readonly q: Quality) {
    this.mesh = new THREE.SkinnedMesh(undefined, charMaterial(q));
    this.mesh.bindMode = THREE.DetachedBindMode; this.mesh.bind(this.skel, _m.identity());
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.25);
    this.mesh.castShadow = q.shadows; this.mesh.receiveShadow = q.shadows; this.mesh.raycast = () => {};
    this.anim = new Animator(this.skel.boneMatrices as Float32Array);
    this.canopy = new Canopy(skin); this.clock = new LifeClock(this.skel.boneMatrices as Float32Array, PARAMS * 16);
    this.root.add(this.inner); this.inner.add(this.mesh, this.canopy.mesh);
    this.setSkin(skin);
  }
  setSkin(skin: number) {
    const s = ((Math.floor(skin) % SKIN_COUNT) + SKIN_COUNT) % SKIN_COUNT; if (s === this.skin) return;
    this.skin = s; this.outfit = charData().outfits[s]; this.anim.rig = this.outfit.rig; this.anim.cloth.tail = this.outfit.tail; this.fresh = true; this.look();
  }
  private look() { this.mesh.geometry = charGeometry(this.skin, this.vest, this.helmet, this.far); }
  setArmor(vest: number, helmet: boolean) { const v = Math.max(0, Math.min(3, vest | 0)); if (v === this.vest && helmet === this.helmet) return; this.vest = v; this.helmet = helmet; this.look(); }
  setWeapon(w: WeaponId) {
    if (w === this.gunId && (this.gun || !w)) return;
    this.gun?.removeFromParent(); this.gun = w ? createWeapon(w) : null; this.gunId = w;
    if (this.gun) { this.gun.userData.setFar?.(this.gunFar); this.inner.add(this.gun); }
    this.anim.setGun(w, this.gun ? (this.gun.userData as unknown as GunAnchors) : null);
  }
  setBack(w: WeaponId) {
    if (w === this.backId) return;
    this.back?.removeFromParent(); this.back = w ? createWeapon(w) : null; this.backId = w;
    if (this.back) { this.back.userData.setFar?.(true); this.inner.add(this.back); }
  }
  setTime(seconds: number) { this.clock.setTime(seconds); }
  gain(seconds: number, quiet?: boolean) { this.clock.gain(seconds, quiet); }
  lose(seconds: number) { this.clock.lose(seconds); }
  setOwn(v: boolean) { this.own = v; }
  follow(seconds: number) { this.clock.follow(seconds); }
  fire() { this.anim.fire(); }
  throwNade() { this.anim.throwNade(); }
  hurt() { this.anim.hurt(); }

  update(dt: number, p: CharPose) {
    const a = this.anim, d = p.dist, q = this.q, skel = this.skel;
    a.step(dt, p, this.root.position.x, this.root.position.z);
    if (!p.dead) this.inner.rotation.y = p.yaw;
    // level of detail, with a little hysteresis
    const far = d > q.charFull * (this.far ? 0.92 : 1); if (far !== this.far) { this.far = far; this.look(); }
    const gf = d > (this.gunFar ? 20 : 23); if (gf !== this.gunFar) { this.gunFar = gf; this.gun?.userData.setFar?.(gf); }
    this.mesh.castShadow = q.shadows && d < q.shadowRange * 1.15; if (this.gun) this.gun.children[0].castShadow = this.mesh.castShadow && d < 35; if (this.back) { this.back.children[0].castShadow = false; this.back.visible = d < q.charFull * 1.3; }
    this.canopy.update(dt, p.para, a.harness, this.canopy.mesh.quaternion.slerp(_q.setFromEuler(_e.set(-0.06, 0, 0)), 0.1));
    if (p.dead !== this.dead) { this.dead = p.dead; this.fresh = true; this.mesh.boundingSphere!.set(_v.set(0, p.dead ? 0.6 : 0.95, 0), p.dead ? 1.9 : 1.25); }
    // skeleton: every frame up close, half or quarter rate far away, rarely when off screen
    this.pending += dt; this.frame++; skel.unseen++;
    const every = skel.unseen > 4 ? 8 : d > q.charFull * 1.8 ? 4 : d > q.charFull ? 2 : 1;
    if (this.fresh || !(this.rested || this.frame % every)) {
      this.fresh = false; this.rested = a.atRest; // a body that has come to rest keeps its last pose for free
      useRig(this.outfit.rig); a.solve(this.pending); this.pending = 0; skel.dirty = true;
      this.placeGuns();
    }
    this.tell(dt, p);
  }
  /** The life clock: figures on the arm, projection beside the body. */
  private tell(dt: number, p: CharPose) {
    const w = this.wearer, a = this.anim, r = this.root.position, M = this.skel.boneMatrices as Float32Array, h = PARAMS * 16 + P.hurt; if (this.root.parent) this.join();
    w.x = r.x; w.y = r.y; w.z = r.z; w.chest = a.chestP.y; w.yaw = this.inner.rotation.y; w.dist = p.dist; w.own = this.own ?? p.dist === 3; w.dead = p.dead; w.hidden = p.para || !this.root.visible; w.ads = p.ads; w.flow = (p.touch ?? -1) >= 0;
    a.onForearm(w.local, this.outfit.clock); const c = Math.cos(w.yaw), s = Math.sin(w.yaw); w.lamp.set(r.x + w.local.x * c + w.local.z * s, r.y + w.local.y, r.z - w.local.x * s + w.local.z * c);
    if (this.clock.update(dt, w)) this.skel.dirty = true; if (M[h] !== a.flash) { M[h] = a.flash; this.skel.dirty = true; }
    const o = PARAMS * 16; if (w.own && this.gun) lightGun(this.gun, w.local, M[o + P.rgb], M[o + P.rgb + 1], M[o + P.rgb + 2], M[o + P.light] * 1.3);
  }
  /** The one mesh that draws all projections lives in the scene of the characters. */
  private join() { const m = clocks().mesh; if (m.parent) return; let o: THREE.Object3D = this.root; while (o.parent) o = o.parent; o.add(m); }
  private placeGuns() {
    const a = this.anim, g = this.gun, s = a.dead ? 0 : a.stow * a.stow * (3 - 2 * a.stow);
    if (g) {
      if (s > 0) { this.sling(this.gunId, this.back ? 1 : 0, _p, _q); const k = Math.sin(s * Math.PI); g.position.copy(a.gunP).lerp(_p, s); g.position.x += k * 0.24; g.position.z += k * 0.12; g.quaternion.copy(a.gunQ).slerp(_q, s); }
      else { g.position.copy(a.gunP); g.quaternion.copy(a.gunQ); }
    }
    if (this.back) { this.sling(this.backId, 0, _p, _q); this.back.position.copy(_p); this.back.quaternion.copy(_q); }
  }
  /** Transform of a gun lying across the pack, leaning with its outer face. */
  private sling(id: number, slot: number, p: THREE.Vector3, q: THREE.Quaternion) {
    const a = this.anim, b = weaponGeometry(id as WeaponId).boundingBox!, chest = this.outfit.rig.rest[J.Chest], v = VEST[this.vest], hi = this.outfit.back[0] + v, lo = this.outfit.back[1] + v;
    _q2.setFromAxisAngle(_v.set(1, 0, 0), -Math.atan((lo - hi) / 0.2)).multiply(slingQ[slot]);
    _v.set(-(b.min.x + b.max.x) / 2, -(b.min.y + b.max.y) / 2, -(b.min.z + b.max.z) / 2).applyQuaternion(_q2); // geometry centre
    p.set(slot ? -0.03 : 0.03, 1.275 - chest.y, (lo + hi) / 2 - chest.z + (b.max.x - b.min.x) / 2 - knob(id, slot ? 1 : 0) - 0.006 + slot * 0.055).add(_v).applyQuaternion(a.chestQ).add(a.chestP);
    q.copy(a.chestQ).multiply(_q2);
  }
  private world(o: V3): V3 { this.root.updateWorldMatrix(true, false); this.inner.updateMatrix(); return o.applyMatrix4(this.inner.matrix).applyMatrix4(this.root.matrixWorld); }
  muzzle(out: V3) { return this.world(out.copy(this.anim.muzzle)); }
  wrist(out: V3) { return this.world(this.anim.onForearm(out, this.outfit.clock)); }
  setVisible(v: boolean) { if (v && !this.root.visible && !this.clock.mine) this.clock.reset(); this.root.visible = this.clock.on = v; }
  dispose() { this.root.removeFromParent(); this.gun?.removeFromParent(); this.back?.removeFromParent(); this.canopy.dispose(); this.clock.dispose(); this.skel.dispose(); this.gun = this.back = null; }
  /** Foot correction in the last step, metres. Only the dev page reads it. */
  get slip() { return this.anim.groundSlip; }
}
const _e = new THREE.Euler();

export function createCharacter(skin: number, q: Quality): Fighter { return new Body(skin, q); }
