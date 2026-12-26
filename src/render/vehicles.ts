/**
 * Draws every three-wheeler of the match: bodies in three levels of detail, turning wheels and handlebars, the computer
 * drivers, contact shadows, smoke and flames. Everything solid is one batched draw, everything with holes a second one.
 */
import * as THREE from 'three';
import { CUSHION, HANDLE, VEH, WHEEL_R, seatPos, type VehKind } from '../../shared/vehicle';
import type { Quality } from '../quality';
import { cellUv, vehicleArt } from './vehicle-art';
import { CIV, PAINTS, bodyGeometry, brakeGeometry, civGeometry, frontGeometry, steerAxis, wheelGeometry } from './vehicle-geo';

/** What the drawing needs to know about one vehicle in this frame. */
export interface VehView {
  id: number; k: VehKind;
  x: number; y: number; z: number; yaw: number;
  /** rise per metre toward the nose; roll in radians, + leans left; bob: metres the body sits higher */
  slope: number; roll: number; bob: number;
  steer: number; spin: number;
  brake: boolean; burn: boolean; wreck: boolean; hp: number;
  /** a computer driver sits at the handlebar */
  civ: boolean;
}
/** A driver who got off and runs. */
export interface Runner { x: number; y: number; z: number; yaw: number; phase: number; tint: number }

export interface VehiclesApi {
  update(dt: number, cam: THREE.Vector3, list: VehView[], runners: Runner[]): void;
  readonly stats: { near: number; mid: number; far: number; parts: number };
  dispose(): void;
}

/** How a body leans in the world: slope and roll, without its heading. Riders lean with it. */
export function vehTilt(v: { yaw: number; slope: number; roll: number }, o: THREE.Quaternion): THREE.Quaternion {
  return o.setFromEuler(E0.set(Math.atan(v.slope), v.yaw, v.roll, 'YXZ')).multiply(Q0.setFromAxisAngle(UP, -v.yaw));
}
const E0 = new THREE.Euler(), Q0 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), V3 = new THREE.Vector3(), V4 = new THREE.Vector3();
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/** A batch that is filled anew every frame. */
class Batch {
  readonly mesh: THREE.BatchedMesh;
  private n = 0; private was = 0; private geo: Int32Array; private tint: Float32Array;
  constructor(max: number, geos: THREE.BufferGeometry[], mat: THREE.Material, private ids: number[] = []) {
    let v = 0, i = 0; for (const g of geos) { v += g.attributes.position.count; i += g.index!.count; }
    this.mesh = new THREE.BatchedMesh(max, v, i, mat);
    for (const g of geos) this.ids.push(this.mesh.addGeometry(g));
    this.geo = new Int32Array(max).fill(-1); this.tint = new Float32Array(max * 3).fill(-1);
    for (let q = 0; q < max; q++) { this.mesh.addInstance(this.ids[0]); this.mesh.setVisibleAt(q, false); }
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1)); // the shader is another one with tints: have it from the start, not when the first one drives up
    this.mesh.sortObjects = false; this.mesh.frustumCulled = false; this.mesh.perObjectFrustumCulled = true; this.mesh.raycast = () => {};
    this.max = max;
  }
  private max: number;
  put(g: number, m: THREE.Matrix4, c: THREE.Color) {
    const i = this.n; if (i >= this.max) return; this.n++;
    if (this.geo[i] !== g) { this.geo[i] = g; this.mesh.setGeometryIdAt(i, this.ids[g]); }
    this.mesh.setMatrixAt(i, m); if (i >= this.was) this.mesh.setVisibleAt(i, true);
    const t = this.tint, o = i * 3; if (t[o] !== c.r || t[o + 1] !== c.g || t[o + 2] !== c.b) { t[o] = c.r; t[o + 1] = c.g; t[o + 2] = c.b; this.mesh.setColorAt(i, c); }
  }
  end() { for (let i = this.n; i < this.was; i++) this.mesh.setVisibleAt(i, false); this.was = this.n; this.mesh.visible = this.n > 0; this.n = 0; }
  get count() { return this.was; }
}

function paintMaterial(map: THREE.Texture, cut: boolean): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, metalness: 1, roughness: 1, side: THREE.DoubleSide, alphaTest: cut ? 0.42 : 0 });
  m.name = cut ? 'vehicle-wire' : 'vehicle';
  m.customProgramCacheKey = () => 'vehicle-' + cut;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 _mat; varying vec3 vPart;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPart = _mat.xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPart;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPart.y;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vPart.x;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vPart.z * 2.2;');
    if (!cut) s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '#ifdef USE_MAP\ndiffuseColor.rgb *= texture2D( map, vMapUv ).rgb;\n#endif'); // holes in the sheet do not matter here
  };
  return m;
}

const SMOKE = 70;
/** Smoke and flames as soft cards that face the camera. */
class Smoke {
  readonly mesh: THREE.Mesh;
  private p = new Float32Array(SMOKE * 4); private c = new Float32Array(SMOKE * 4); private g = new THREE.InstancedBufferGeometry();
  private v = new Float32Array(SMOKE * 3); private life = new Float32Array(SMOKE); private age = new Float32Array(SMOKE).fill(1); private kind = new Uint8Array(SMOKE); private size = new Float32Array(SMOKE); private next = 0;
  private aP: THREE.InstancedBufferAttribute; private aC: THREE.InstancedBufferAttribute;
  constructor(map: THREE.Texture) {
    const [u0, v0, u1, v1] = cellUv('puff');
    this.g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); this.g.setIndex([0, 1, 2, 0, 2, 3]);
    this.aP = new THREE.InstancedBufferAttribute(this.p, 4); this.aC = new THREE.InstancedBufferAttribute(this.c, 4); this.aP.usage = this.aC.usage = THREE.DynamicDrawUsage;
    this.g.setAttribute('iP', this.aP); this.g.setAttribute('iC', this.aC); this.g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({
      uniforms: { map: { value: map }, cell: { value: new THREE.Vector4(u0, v0, u1 - u0, v1 - v0) } }, transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 iP, iC; varying vec4 vC; varying vec2 vQ; uniform vec4 cell; void main(){ vC = iC; vec4 e = viewMatrix * vec4(iP.xyz, 1.0); float a = iP.w * 7.0; vec2 q = vec2(position.x * cos(a) - position.y * sin(a), position.x * sin(a) + position.y * cos(a)); e.xy += q * iP.w; vC.a = abs(vC.a) * smoothstep(140.0, 90.0, -e.z) * smoothstep(0.4, 1.6, -e.z); vQ = cell.xy + (position.xy * 0.5 + 0.5) * cell.zw; if (iC.a < 0.0) vC.a = -vC.a; gl_Position = projectionMatrix * e; }',
      fragmentShader: 'uniform sampler2D map; varying vec4 vC; varying vec2 vQ; void main(){ float a = texture2D(map, vQ).a * abs(vC.a); gl_FragColor = vec4(vC.rgb * a, vC.a < 0.0 ? a * 0.25 : a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}',
    });
    this.mesh = new THREE.Mesh(this.g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; this.mesh.visible = false; this.mesh.raycast = () => {};
  }
  add(kind: 0 | 1 | 2, x: number, y: number, z: number, size: number) { // 0 pale, 1 black, 2 flame
    const i = this.next; this.next = (i + 1) % SMOKE;
    this.p.set([x, y, z, size], i * 4); this.v.set([(Math.random() - 0.5) * 0.5 + 0.35, (kind === 2 ? 1.5 : 1.1) + Math.random() * 0.6, (Math.random() - 0.5) * 0.5], i * 3);
    this.kind[i] = kind; this.age[i] = 0; this.life[i] = kind === 2 ? 0.5 + Math.random() * 0.25 : 1.7 + Math.random() * 0.8; this.size[i] = size;
  }
  update(dt: number) {
    let any = false;
    for (let i = 0; i < SMOKE; i++) {
      const o = i * 4; if (this.age[i] >= 1) { this.c[o + 3] = 0; this.p[o + 3] = 0; continue; }
      any = true; const a = (this.age[i] += dt / this.life[i]), k = this.kind[i];
      this.p[o] += this.v[i * 3] * dt; this.p[o + 1] += this.v[i * 3 + 1] * dt; this.p[o + 2] += this.v[i * 3 + 2] * dt; this.p[o + 3] = this.size[i] * (k === 2 ? 1 - a * 0.6 : 0.7 + a * 2);
      if (k === 2) { this.c[o] = 5; this.c[o + 1] = 1.9 - a * 1.4; this.c[o + 2] = 0.35 - a * 0.3; this.c[o + 3] = -Math.max(0, 0.85 * (1 - a)); }
      else { const g = k ? 0.03 : 0.2; this.c[o] = g; this.c[o + 1] = g * 0.96; this.c[o + 2] = g * 0.9; this.c[o + 3] = Math.max(0, (k ? 0.8 : 0.42) * Math.min(1, a * 8) * (1 - a)); }
    }
    this.mesh.visible = any; this.g.instanceCount = any ? SMOKE : 0; if (any) this.aP.needsUpdate = this.aC.needsUpdate = true;
  }
  dispose() { this.g.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}

const SHIRT = ['#e8e2d2', '#7fa6c9', '#b8553a', '#6f7f55', '#c9a24a'].map((c) => new THREE.Color(c)), LUNGI = ['#3a4660', '#5a3b34', '#4d5a3c', '#2f3a3d'].map((c) => new THREE.Color(c));
const WHITE = new THREE.Color(1, 1, 1), BURNT = new THREE.Color(0.05, 0.043, 0.038);

export function createVehicles(scene: THREE.Scene, q: Quality, aniso = 4): VehiclesApi {
  const art = vehicleArt(q.name === 'low', aniso), solidM = paintMaterial(art, false), wireM = paintMaterial(art, true);
  if (q.name !== 'low') wireM.alphaToCoverage = true;
  // ---- shapes
  const solid: THREE.BufferGeometry[] = [], wire: THREE.BufferGeometry[] = [], shade: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry) => solid.push(g) - 1;
  const BODY: number[][][] = [], WIRE: number[][][] = [], FRONT: number[] = [], WHEEL: number[] = [], BRAKE: number[] = [], SHADE: number[] = [];
  for (const k of [0, 1] as const) {
    BODY[k] = []; WIRE[k] = [];
    for (let p = 0; p < (k ? PAINTS : 1); p++) {
      BODY[k][p] = []; WIRE[k][p] = [];
      for (const l of [0, 1, 2] as const) {
        const [a, b] = bodyGeometry(k, l, p); BODY[k][p][l] = add(a); WIRE[k][p][l] = b ? wire.push(b) - 1 : -1;
        if (l === 2 && !p) SHADE[k] = shade.push(a) - 1;
      }
    }
    FRONT[k] = add(frontGeometry(k)); WHEEL[k] = add(wheelGeometry(k)); BRAKE[k] = add(brakeGeometry(k));
  }
  const civ = civGeometry(), TRUNK = add(civ.trunk), HEAD = add(civ.head), THIGH = add(civ.thigh), SHIN = add(civ.shin), UPPER = add(civ.upper), FORE = add(civ.fore);
  const body = new Batch(340, solid, solidM), cage = new Batch(24, wire, wireM), group = new THREE.Group(); group.name = 'vehicles';
  body.mesh.receiveShadow = q.shadows; cage.mesh.receiveShadow = q.shadows;
  group.add(body.mesh, cage.mesh);
  let cast: Batch | null = null; const castM = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  if (q.shadows) { cast = new Batch(32, shade, castM); cast.mesh.castShadow = true; cast.mesh.layers.set(1); group.add(cast.mesh); }
  // ---- soft dark patch under each body
  const pg = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), pu = cellUv('soft'), uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) > 0.5 ? pu[2] : pu[0], uv.getY(i) > 0.5 ? pu[3] : pu[1]);
  const patchM = new THREE.MeshBasicMaterial({ map: art, color: 0x000000, transparent: true, opacity: q.shadows ? 0.5 : 0.72, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const patch = new THREE.InstancedMesh(pg, patchM, 32); patch.frustumCulled = false; patch.renderOrder = 1; patch.count = 0; patch.raycast = () => {}; group.add(patch);
  const smoke = new Smoke(art); group.add(smoke.mesh);
  scene.add(group);

  const AXIS = [steerAxis(0), steerAxis(1)], M = new THREE.Matrix4(), MB = new THREE.Matrix4(), MW = new THREE.Matrix4(), T = new THREE.Matrix4(), Q = new THREE.Quaternion(), ONE = v3(1, 1, 1), tint = new THREE.Color();
  const st = { near: 0, mid: 0, far: 0, parts: 0 };
  const R0 = q.name === 'low' ? 14 : q.name === 'mid' ? 20 : 34, R1 = q.name === 'low' ? 45 : q.name === 'mid' ? 62 : 110;
  const lodOf = new Uint8Array(256), acc = new Float32Array(256);

  /** Piece between two joints, in the frame `at`. */
  const bone = (g: number, at: THREE.Matrix4, a: THREE.Vector3, b: THREE.Vector3, face: THREE.Vector3, c: THREE.Color) => {
    V3.subVectors(a, b).normalize(); V4.crossVectors(V3, face).normalize(); // y up the piece, -z toward `face`
    T.makeBasis(V4, V3, V1.crossVectors(V4, V3)); T.setPosition(a); body.put(g, T.premultiply(at), c);
  };
  const knee = v3(), s0 = v3(), s1 = v3(), pole = v3();
  /** Two pieces from joint to target, bending toward the pole. */
  const limb = (A: number, B: number, at: THREE.Matrix4, from: THREE.Vector3, to: THREE.Vector3, bend: THREE.Vector3, la: number, lb: number, ca: THREE.Color, cb: THREE.Color, face: THREE.Vector3) => {
    V1.subVectors(to, from); const d = Math.min(V1.length(), (la + lb) * 0.998); V1.normalize(); const x = (la * la - lb * lb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, la * la - x * x));
    V2.copy(bend).addScaledVector(V1, -bend.dot(V1)).normalize(); knee.copy(from).addScaledVector(V1, x).addScaledVector(V2, h); const end = s1.copy(from).addScaledVector(V1, d), f = pole.copy(face);
    bone(A, at, from, knee, f, ca); bone(B, at, knee, end, f, cb);
  };
  const FWD = v3(0, 0, -1), KNEE = v3(0, 0.25, -1), ELB = v3(0, -1, 0.35), hipJ = v3(), foot = v3(), sh = v3(), hand = v3(), TM = new THREE.Matrix4(), TL = new THREE.Matrix4();
  const man = (at: THREE.Matrix4, hip: THREE.Vector3, lean: number, turn: number, feet: (s: number, o: THREE.Vector3) => void, hands: (s: number, o: THREE.Vector3) => void, id: number, elbow: THREE.Vector3) => {
    const shirt = SHIRT[id % SHIRT.length], legs = LUNGI[(id * 7) % LUNGI.length];
    TL.makeRotationFromEuler(E0.set(-lean, turn, 0, 'YXZ')).setPosition(hip); body.put(TRUNK, TM.multiplyMatrices(at, TL), shirt);
    V1.set(0, 0.6, -0.01).applyMatrix4(TL); TM.makeRotationFromEuler(E0.set(-lean * 0.2, 0, 0, 'YXZ')).setPosition(V1); body.put(HEAD, TM.premultiply(at), WHITE);
    for (const s of [-1, 1]) {
      feet(s, foot); limb(THIGH, SHIN, at, hipJ.set(s * 0.09, -0.02, 0).add(hip), foot, KNEE, CIV.thigh, CIV.shin, legs, legs, FWD);
      hands(s, hand); sh.set(s * CIV.shoulder, 0.44, 0).applyMatrix4(TL); s0.set(s * elbow.x, elbow.y, elbow.z); limb(UPPER, FORE, at, sh, hand, s0, CIV.upper, CIV.fore, shirt, WHITE, FWD);
    }
  };

  return {
    stats: st,
    update(dt, cam, list, runners) {
      st.near = st.mid = st.far = 0;
      let patches = 0;
      for (const v of list) {
        const k = v.k, D = VEH[k], d = Math.hypot(v.x - cam.x, v.y - cam.y, v.z - cam.z), id = v.id & 255, far = q.viewDist * 1.05;
        if (d > far) continue;
        const was = lodOf[id], lod = (lodOf[id] = d < R0 * (was === 0 ? 1.08 : 1) ? 0 : d < R1 * (was <= 1 ? 1.06 : 1) ? 1 : 2) as 0 | 1 | 2;
        st[lod === 0 ? 'near' : lod === 1 ? 'mid' : 'far']++;
        const paint = k ? v.id % PAINTS : 0, dirt = 0.86 + ((v.id * 37) % 15) / 100, c = v.wreck ? BURNT : tint.setRGB(dirt, dirt, dirt);
        // frame of the wheels, then the sprung body on it
        Q.setFromEuler(E0.set(Math.atan(v.slope), v.yaw, 0, 'YXZ')); MW.compose(V1.set(v.x, v.y, v.z), Q, ONE);
        T.makeRotationZ(v.roll); T.setPosition(Math.sin(v.roll) * 0.3, 0.3 - Math.cos(v.roll) * 0.3 + v.bob, 0); MB.multiplyMatrices(MW, T); // rolls about a point at axle height
        body.put(BODY[k][paint][lod], MB, c);
        const w = WIRE[k][paint][lod]; if (w >= 0 && !v.wreck) cage.put(w, MB, c);
        if (lod === 0) {
          const { p, axis } = AXIS[k];
          Q.setFromAxisAngle(axis, -v.steer * 0.62); T.makeRotationFromQuaternion(Q).setPosition(p); M.multiplyMatrices(MW, T); body.put(FRONT[k], M, c);
          T.makeRotationX(-v.spin); M.multiply(T); body.put(WHEEL[k], M, c);
          for (const s of [-1, 1]) { T.makeRotationX(-v.spin).setPosition(s * D.track, WHEEL_R[k], D.axle); body.put(WHEEL[k], M.multiplyMatrices(MW, T), c); }
        }
        if (v.brake && !v.wreck && lod < 2) body.put(BRAKE[k], MB, WHITE);
        if (v.civ && d < 120) {
          const e = D.seats[0], [gx, gy, gz] = HANDLE[k], a = v.steer * 0.62; hipJ.set(0, e.y + CUSHION + 0.07, e.z + 0.1); const hip = hipJ.clone();
          man(MB, hip, 0.1, 0, (s, o) => o.set(s * 0.15, e.y + 0.12, e.z - 0.26), (s, o) => o.set(s * gx * Math.cos(a), gy + 0.02, gz + 0.02 + s * gx * Math.sin(a)), v.id, ELBOW_DRIVE);
        }
        if (cast && d < q.shadowRange * 1.3) cast.put(SHADE[k], MB, WHITE);
        if (d < 80 && patches < 32) { T.makeScale(D.hw * 1.45, 1, D.hl * 1.25).setPosition(0, 0.025, 0.04); patch.setMatrixAt(patches++, M.multiplyMatrices(MW, T)); }
        // smoke first, flames when it is about to go
        const rate = d > 130 ? 0 : v.wreck ? 5 : v.burn ? 26 : v.hp < 0.22 ? 11 : v.hp < 0.45 ? 4.5 : 0;
        if (rate) {
          acc[id] += dt * rate * (0.5 + q.fx * 0.5);
          while (acc[id] > 1) { acc[id]--; seatPos(k, v, 0, V2, v.slope); const back = k ? 0.4 : 1.0, sn = Math.sin(v.yaw), cs = Math.cos(v.yaw), rx = (Math.random() - 0.5) * 0.7, x = v.x + sn * back + cs * rx, z = v.z + cs * back - sn * rx; const fire = (v.burn && Math.random() < 0.62) || (v.wreck && Math.random() < 0.35); smoke.add(fire ? 2 : v.burn || v.wreck || v.hp < 0.22 ? 1 : 0, x, v.y + (fire ? 0.7 : 1.0), z, fire ? 0.42 : 0.4); }
        } else acc[id] = 0;
      }
      for (const r of runners) {
        if (Math.hypot(r.x - cam.x, r.z - cam.z) > 110) continue;
        const f = r.phase; MW.makeRotationY(r.yaw).setPosition(r.x, r.y, r.z);
        man(MW, v3(0, CIV.hip - 0.05 + Math.abs(Math.sin(f)) * 0.05, 0), 0.22, Math.sin(f) * 0.16,
          (s, o) => { const a = f + (s > 0 ? Math.PI : 0), up = Math.max(0, Math.sin(a)); o.set(s * 0.09, 0.1 + up * 0.34, -Math.cos(a) * 0.4 + up * 0.1); },
          (s, o) => { const a = f + (s > 0 ? 0 : Math.PI); o.set(s * 0.2, 1.08 + Math.cos(a) * 0.1, -0.12 - Math.cos(a) * 0.26); }, r.tint, ELBOW_RUN);
      }
      body.end(); cage.end(); cast?.end(); st.parts = body.count;
      patch.count = patches; patch.visible = patches > 0; patch.instanceMatrix.needsUpdate = true;
      smoke.update(dt);
    },
    dispose() { scene.remove(group); body.mesh.dispose(); cage.mesh.dispose(); cast?.mesh.dispose(); smoke.dispose(); pg.dispose(); patchM.dispose(); solidM.dispose(); wireM.dispose(); castM.dispose(); art.dispose(); },
  };
}
const ELBOW_DRIVE = v3(0.6, -1, 0.2), ELBOW_RUN = v3(0.25, -0.5, 1);
