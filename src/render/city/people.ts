/**
 * The people on the footpaths of Dhaka. Scenery: nobody can hurt them, they give nothing and never block anybody. Where each of them is follows
 * from world time alone (shared/map/dhaka/people-path.ts), so all players see the same crowd without network traffic. What is added here is
 * local and passes: they make room for the player, and they duck or run from shots and walk back to where time wants them.
 *
 * One BatchedMesh (a multi-draw, one call) with three levels of detail, bones from a texture; shadows are one more call and use the coarsest level.
 */
import * as THREE from 'three';
import type { GameMap } from '../../../shared/map';
import { Act, along, newPlace, PeoplePaths, placeAt, wayAt, type Person, type Place } from '../../../shared/map/dhaka/people-path';
import type { Quality } from '../../quality';
import { DETAIL_TEX } from '../char/material';
import { castOf, SLOTS, type Cast } from './people-cast';
import { PEOPLE_GLB, peopleData } from './people-data';
import { blobMaterial, peopleDepth, peopleMaterial, type PeopleUniforms } from './people-material';
import { C, type Clip } from './people-pose';
import { type LookId } from './people-rig';

export const PEOPLE_ASSETS = [PEOPLE_GLB, DETAIL_TEX];
/** How many are drawn close up, in the middle and far, and how far away the last ones are. */
const LIMIT = { low: { hero: 3, near: 16, far: 28, range: 62 }, mid: { hero: 6, near: 30, far: 60, range: 95 }, high: { hero: 10, near: 44, far: 84, range: 130 } } as const;
const SCARE_R = 35, RUN = 3.1;

const enum Mood { Calm, Startled, Run, Cower, Return }
class Slot {
  p: Person | null = null; cast!: Cast; geo: number[] = [];
  /** 0-1 faded in; wanted: 0 leaves */ fade = 0; want = 1; d = 0; level = 2;
  a: C = C.Stand; b: C = C.Stand; mix = 0; phase = 0;
  x = 0; y = 0; z = 0; yaw = 0; v = 0; ox = 0; oz = 0; fresh = true;
  mood: Mood = Mood.Calm; wait = 0; calm = 0; /** own place on the way while the mood lasts */ s = 0; dir = 1; side = 0; /** signed speed on the way back */ w = 0; run = false; sx = 0; sz = 0;
  constructor(readonly id: number) {}
}
export interface PeopleStats { active: number; near: number; ready: boolean; /** milliseconds of the last update */ ms: number; load: { mesh: number; bake: number } }
export interface PeopleApi { update(dt: number, worldNow: number, camPos: { x: number; y: number; z: number }, me: { x: number; y: number; z: number }, /** nobody is drawn so close to the camera, metres */ room?: number): void; scare(x: number, y: number, z: number): void; dispose(): void; /** for the viewer and tests */ who(): { id: number; kind: string; role: number; company: number; look: LookId; clip: number; mood: number; fade: number; level: number; d: number; x: number; y: number; z: number; yaw: number }[]; readonly stats: PeopleStats; readonly mesh: THREE.Object3D }

const smooth = (t: number) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, turn = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

/** For the viewer in dev/people.ts: other people, other clothes. */
export interface Stage { paths: Pick<PeoplePaths, 'prepare' | 'around' | 'clear'>; cast(p: Person): Cast }
export function createPeople(scene: THREE.Scene, map: GameMap | null, q: Quality, stage?: Stage): PeopleApi {
  const L = LIMIT[q.name], N = L.near + L.far, D = peopleData(), paths = stage?.paths ?? new PeoplePaths(map!.city!), dress = stage?.cast ?? castOf, stats: PeopleStats = { active: 0, near: 0, ready: false, ms: 0, load: D.ms };
  const state = new Float32Array(N * 3 * 4), wear = new Float32Array(N * SLOTS * 4), tex = (a: Float32Array, w: number) => { const t = new THREE.DataTexture(a as never, w, N, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }, tState = tex(state, 3), tWear = tex(wear, SLOTS), uni: PeopleUniforms = { tPose: { value: D.pose }, tState: { value: tState }, tWear: { value: tWear } };
  const mat = peopleMaterial(q, uni), depth = peopleDepth(uni), mesh = new THREE.BatchedMesh(N, D.verts, D.indices, mat), ids = new Map<LookId, number[]>(), group = new THREE.Group(); group.name = 'people'; group.matrixAutoUpdate = false;
  for (const [look, lods] of D.geo) ids.set(look, lods.map((g) => mesh.addGeometry(g))); const none = ids.values().next().value![2];
  mesh.name = 'people'; mesh.sortObjects = false; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.castShadow = mesh.receiveShadow = q.shadows; mesh.customDepthMaterial = depth; mesh.raycast = () => {};
  const slots = Array.from({ length: N }, (_, i) => { const id = mesh.addInstance(none); mesh.setVisibleAt(id, false); return new Slot(i); }), order = slots.slice(), M = new THREE.Matrix4(); group.add(mesh);
  let blob: THREE.InstancedMesh | null = null; if (!q.shadows) { blob = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), blobMaterial(), N); blob.name = 'people-blobs'; blob.frustumCulled = false; blob.matrixAutoUpdate = false; blob.raycast = () => {}; blob.count = 0; blob.renderOrder = 1; group.add(blob); }
  scene.add(group);

  // shadows: only near ones throw them, always with the coarsest body
  const reach = Math.min(q.shadowRange, 45), cast0 = THREE.BatchedMesh.prototype.onBeforeShadow, casts = (s: Slot) => s.p !== null && s.fade > 0.5 && s.d < reach;
  mesh.onBeforeShadow = function (...a) { for (const s of slots) if (s.p) { if (casts(s)) mesh.setGeometryIdAt(s.id, s.geo[2]); else mesh.setVisibleAt(s.id, false); } cast0.apply(mesh, a); };
  mesh.onAfterShadow = function () { for (const s of slots) if (s.p) { mesh.setGeometryIdAt(s.id, s.geo[s.level]); mesh.setVisibleAt(s.id, true); } };

  // ------------------------------------------------------------------ who is near
  let pool: Person[] = [], filling: Person[] = [], poolX = 1e9, poolZ = 1e9, poolAge = 9, fx = 0, fz = 0, full = false, scan = 0, px = 1e9, pz = 1e9, pt = NaN; const active = new Map<number, Slot>(), P: Place = newPlace(), Q: Place = newPlace(), R: Place = newPlace();
  /** How much somebody is wanted: metres away, and more for those far behind the back of the camera. */
  const rank = (x: number, z: number, cam: { x: number; z: number }) => { const dx = x - cam.x, dz = z - cam.z, d = Math.hypot(dx, dz); return d < 22 || dx * fx + dz * fz > -0.1 * d ? d : d + (d - 22) * 0.75; };
  const add = (p: Person) => { filling.push(p); };
  const clipOf = (s: Slot, c: C): Clip => (D.clips.clip[s.cast.rig][c] ?? D.clips.clip[s.cast.rig][C.Stand])!;
  const take = (p: Person, s: Slot, now: boolean) => {
    s.p = p; s.cast = dress(p); s.geo = ids.get(s.cast.look)!; s.fade = now ? 1 : 0; s.want = 1; s.mood = Mood.Calm; s.mix = 0; s.ox = s.oz = 0; s.phase = (p.seed % 997) / 997; s.fresh = true; s.level = 2; active.set(p.id, s); wear.set(s.cast.col, s.id * SLOTS * 4); tWear.needsUpdate = true; mesh.setVisibleAt(s.id, true); mesh.setGeometryIdAt(s.id, s.geo[2]);
  };
  const drop = (s: Slot) => { if (s.p) active.delete(s.p.id); s.p = null; mesh.setVisibleAt(s.id, false); };

  // ------------------------------------------------------------------ what somebody does
  const actClip = (s: Slot, act: Act): C => {
    const c = s.cast, boy = c.rig === 3; switch (act) {
      case Act.Walk: return c.walk; case Act.Phone: return c.free ? C.Phone : c.stand; case Act.Call: return c.free ? C.Call : c.stand; case Act.Clasp: return c.free ? C.Clasp : c.stand;
      case Act.Talk: return c.free && !boy ? C.Talk : c.stand; case Act.Listen: return c.free && !boy ? C.Listen : c.stand; case Act.Sit: return C.Sit; case Act.SitPhone: return C.SitPhone; case Act.SitTalk: return C.SitTalk; default: return c.stand;
    }
  };
  const phoneClip = (c: C) => c === C.WalkPhone || c === C.WalkCall || c === C.Phone || c === C.Call || c === C.SitPhone;
  const play = (s: Slot, c: C, fast = false) => { if (c === s.b || (s.mix > 0.45 && !fast)) return; s.a = s.b; s.b = c; s.mix = 1; };

  const scareOne = (s: Slot, x: number, z: number, d: number) => {
    const p = s.p!, h = ((p.company * 0.7548777) % 1 + 1) % 1; s.calm = 5 + h * 5 + (SCARE_R - d) * 0.08; if (s.mood === Mood.Run || s.mood === Mood.Cower || s.mood === Mood.Startled) return;
    s.sx = x; s.sz = z; s.wait = 0.1 + d / 340 + h * 0.4; s.run = p.period > 0 && (d < 16 ? h < 0.72 : h < 0.45); s.mood = Mood.Startled;
  };
  const way = { s: 0, back: 0 };
  const onWay = (p: Person, s: number, side: number, o: Place) => { along(p, s, false, o); const x = o.x, y = o.y, z = o.z; along(p, s, true, R); o.x = x + (R.x - x) * side; o.y = y + (R.y - y) * side; o.z = z + (R.z - z) * side; };

  /** Moves one person on by dt: sets where he wants to be, his heading and his clip. */
  const live = (s: Slot, t: number, dt: number) => {
    const p = s.p!, len = p.gap * (p.n - 1); let yaw: number, clip: C;
    if (s.mood === Mood.Calm) { placeAt(p, t, P); yaw = P.yaw; clip = actClip(s, P.act === Act.Walk && P.v < 0.3 ? Act.Stand : P.act); s.v = P.v; }
    else {
      if (s.wait > 0) s.wait -= dt; else if (s.mood === Mood.Startled) {
        if (p.period) { wayAt(p, t, way); s.s = way.s; s.side = way.back; }
        if (s.run) { along(p, Math.max(0, s.s - 4), false, Q); const da = (Q.x - s.sx) ** 2 + (Q.z - s.sz) ** 2; along(p, Math.min(len, s.s + 4), false, Q); const db = (Q.x - s.sx) ** 2 + (Q.z - s.sz) ** 2; s.dir = db > da ? 1 : -1; if ((s.dir > 0 ? len - s.s : s.s) < 4) s.dir = -s.dir; if ((s.dir > 0 ? len - s.s : s.s) < 4) s.run = false; s.v = 0.5; }
        s.mood = s.run ? Mood.Run : Mood.Cower;
      }
      if (s.mood !== Mood.Startled) s.calm -= dt; yaw = s.yaw; clip = s.b;
      if (s.mood === Mood.Startled) { placeAt(p, t, P); yaw = P.yaw; clip = actClip(s, P.act === Act.Walk && P.v < 0.3 ? Act.Stand : P.act); s.v = P.v; }
      else if (s.mood === Mood.Run) {
        const left = s.dir > 0 ? len - s.s : s.s; s.v = Math.min(RUN * (0.9 + (p.company % 7) * 0.03), s.v + 5 * dt, Math.sqrt(2 * 3.5 * Math.max(0, left)) + 0.05); s.s = Math.min(len, Math.max(0, s.s + s.dir * s.v * dt)); s.side += Math.sign((s.dir > 0 ? 0 : 1) - s.side) * Math.min(dt * 0.8, Math.abs((s.dir > 0 ? 0 : 1) - s.side));
        onWay(p, s.s, s.side, P); yaw = P.yaw + (s.dir > 0 ? 0 : Math.PI); clip = p.company & 1 ? C.Flee : C.Run; if (left < 0.4) { s.mood = Mood.Cower; } else if (s.calm < 1.5) { s.mood = Mood.Return; s.w = s.v * s.dir; }
      } else if (s.mood === Mood.Cower) { if (p.period) onWay(p, s.s, s.side, P); else placeAt(p, t, P); s.v = 0; clip = C.Cower; if (s.calm < 0) { s.mood = p.period ? Mood.Return : Mood.Calm; s.w = 0; } }
      else { // back to where time wants him, on foot: his own pace there plus what closes the gap
        placeAt(p, t, R); wayAt(p, t, way); const gap = way.s - s.s, g = Math.abs(gap), extra = Math.min(g > 9 ? 2.3 : 1.2, 0.15 + g * 0.8) * Math.sign(gap), want = R.v * (way.back ? -1 : 1) + extra, calmYaw = R.yaw; s.w += Math.max(-3.5 * dt, Math.min(3.5 * dt, want - s.w));
        const st = s.w * dt; if (g < 0.04 && s.side === way.back && Math.abs(st - gap) < 0.05) s.mood = Mood.Calm; s.s = Math.min(len, Math.max(0, s.s + st)); s.side += Math.sign(way.back - s.side) * Math.min(dt * 0.5, Math.abs(way.back - s.side)); s.v = Math.abs(s.w);
        onWay(p, s.s, s.side, P); yaw = s.v > 0.3 ? P.yaw + (s.w < 0 ? Math.PI : 0) : calmYaw; clip = s.v > 2.1 ? C.Run : s.v > 0.3 ? s.cast.walk : s.cast.stand; if (s.mood === Mood.Calm) placeAt(p, t, P);
      }
    }
    play(s, clip, clip === C.Cower || clip === C.Run || clip === C.Flee); return yaw;
  };

  /** Room for the player, and a little for each other. */
  const make = (s: Slot, dt: number, me: { x: number; y: number; z: number }) => {
    let tx = 0, tz = 0; const x = P.x + s.ox, z = P.z + s.oz;
    if (s.d < 40) {
      const dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz), fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw), ahead = -(dx * fx + dz * fz), across = dx * -fz + dz * fx; // across > 0: he is on his right of the player
      if (Math.abs(P.y - me.y) < 2 && d < 3.2) { const near = d < 0.95 || (s.v > 0.3 && ahead > 0 && ahead < 2.9 && Math.abs(across) < 0.8); if (near) { const sg = Math.abs(across) > 0.12 ? Math.sign(across) : s.id & 1 ? 1 : -1, need = 0.95 - Math.abs(P.x * -fz + P.z * fx - (me.x * -fz + me.z * fx)) * (Math.sign(P.x * -fz + P.z * fx - (me.x * -fz + me.z * fx)) === sg ? 1 : -1); if (s.v > 0.3) { tx = -fz * sg * Math.min(1.3, Math.max(0, need)); tz = fx * sg * Math.min(1.3, Math.max(0, need)); } else { const bx = P.x - me.x, bz = P.z - me.z, b = Math.hypot(bx, bz), k = Math.max(0, 0.95 - b) / (d || 1); tx = dx * k; tz = dz * k; } } else { tx = s.ox * 0.9; tz = s.oz * 0.9; } }
      if (s.level < 2) for (const o of order) { if (o === s || !o.p || o.d > 30 || o.p.company === s.p!.company) continue; const ex = x - o.x, ez = z - o.z, e2 = ex * ex + ez * ez; if (e2 < 0.3 && e2 > 1e-5) { const e = Math.sqrt(e2), k = (0.55 - e) * 0.9 / e; tx += ex * k * 0.5 - fz * 0.12; tz += ez * k * 0.5 + fx * 0.12; } }
    }
    if (tx || tz || s.ox || s.oz) {
      const k = 1 - Math.exp(-dt * (tx || tz ? 6 : 2.2)); let ax = (tx - s.ox) * k, az = (tz - s.oz) * k; const l = Math.hypot(ax, az), top = 1.5 * dt; if (l > top) { ax *= top / l; az *= top / l; } let nx = s.ox + ax, nz = s.oz + az; if (nx * nx + nz * nz < 1e-5 && !tx && !tz) nx = nz = 0;
      if (nx * nx + nz * nz > s.ox * s.ox + s.oz * s.oz && !paths.clear(P.x + nx, P.z + nz, 0.2)) { nx = s.ox; nz = s.oz; } s.ox = nx; s.oz = nz;
    }
  };

  return {
    stats, mesh: group,
    who: () => slots.filter((s) => s.p).map((s) => ({ id: s.p!.id, kind: s.p!.kind, role: s.p!.role, company: s.p!.company, look: s.cast.look, clip: s.b, mood: s.mood, fade: s.fade, level: s.level, d: s.d, x: s.x, y: s.y, z: s.z, yaw: s.yaw })),
    scare(x, y, z) { for (const s of slots) if (s.p) { const d = Math.hypot(s.x - x, s.z - z); if (d < SCARE_R && Math.abs(s.y - y) < 14) scareOne(s, x, z, d); } },
    update(dt, t, cam, me, room = 1.2) {
      const begin = performance.now(); dt = Math.min(dt, 0.1); if (!paths.prepare(2.5)) return;
      const leap = Math.abs(t - pt) > 1.5, jump = leap || Math.hypot(cam.x - px, cam.z - pz) > 25; pt = t; px = cam.x; pz = cam.z; poolAge += dt;
      if (leap) for (const s of slots) { s.mood = Mood.Calm; s.ox = s.oz = 0; s.fresh = true; } // joined a room, or the page was asleep: everybody is where the new time wants him
      { const dx = me.x - cam.x, dz = me.z - cam.z, d = Math.hypot(dx, dz); if (d > 0.5 && d < 15) { fx = dx / d; fz = dz / d; } else fx = fz = 0; }
      // the neighbourhood, looked at again when the camera has moved or while routes are still being laid
      const moved = jump || Math.hypot(cam.x - poolX, cam.z - poolZ) > 9, laid = full; if (moved) { poolX = cam.x; poolZ = cam.z; full = false; } if (!full) full = paths.around(poolX, poolZ, L.range + 8, jump ? 12 : stats.ready ? 0.7 : 2, null);
      const look = moved || (!full && poolAge > 0.2) || (full && !laid); if (look) { filling.length = 0; paths.around(poolX, poolZ, L.range + 8, 0, add); const o = pool; pool = filling; filling = o; poolAge = 0; } stats.ready ||= full;
      const hurry = look && !stats.ready; let free: Slot | undefined, worst: Slot | null = null, w = 0; for (const s of slots) { if (!s.p) free ??= s; else if (s.want) { const r = rank(s.x, s.z, cam); if (r > w) { w = r; worst = s; } } }
      for (let k = hurry ? pool.length : Math.min(pool.length, Math.ceil(pool.length / 10) + 2); k > 0; k--) {
        const p = pool[scan = (scan + 1) % pool.length]; if (active.has(p.id)) continue; placeAt(p, t, P); const d = Math.hypot(P.x - cam.x, P.z - cam.z); if (d > L.range - 2) continue;
        if (free) { take(p, free, jump || !stats.ready); free.d = d; free = undefined; for (const s of slots) if (!s.p) { free = s; break; } } else if (worst && rank(P.x, P.z, cam) < w - 7) { worst.want = 0; worst = null; w = 0; }
      }
      // from near to far; nearly sorted already
      for (let i = 1; i < order.length; i++) { const s = order[i], d = s.p ? s.d : 1e9; let j = i - 1; while (j >= 0 && (order[j].p ? order[j].d : 1e9) > d) { order[j + 1] = order[j]; j--; } order[j + 1] = s; }
      let n = 0, near = 0, nb = 0; for (let i = 0; i < order.length; i++) {
        const s = order[i]; if (!s.p) continue; const mood = s.mood, yaw = live(s, t, dt); if (s.mood !== mood && !s.fresh) { s.ox = s.x - P.x; s.oz = s.z - P.z; } make(s, dt, me); const ox = s.x, oz = s.z; s.x = P.x + s.ox; s.y = P.y; s.z = P.z + s.oz; s.d = Math.hypot(s.x - cam.x, s.z - cam.z);
        if (s.fresh) { s.yaw = yaw; s.a = s.b; s.mix = 0; s.fresh = false; } else { const a = turn(yaw - s.yaw) * (1 - Math.exp(-dt * 9)), top = dt * 5.5; s.yaw += a > top ? top : a < -top ? -top : a; }
        if (s.d > L.range || (s.want === 0 && s.fade <= 0)) { drop(s); continue; } s.fade = Math.min(1, Math.max(0, s.fade + (s.want ? dt * 2.5 : -dt * 2.5))); const edge = smooth((L.range - s.d) / 12) * smooth((Math.hypot(s.d, Math.max(0, cam.y - s.y - 1.7)) - room) / (0.35 + room * 0.15));
        // clips: gaits turn with the way really walked, everything else with world time
        const B = clipOf(s, s.b), A = clipOf(s, s.a), way_ = Math.hypot(s.x - ox, s.z - oz), gait = B.gait ? B : A.gait ? A : null; if (gait) s.phase = (s.phase + Math.min(way_, 0.6) / (gait.dur * s.cast.scale)) % 1; if (s.mix > 0) s.mix = Math.max(0, s.mix - dt / (B.gait && A.gait ? 0.3 : s.b === C.Cower ? 0.28 : 0.42));
        // hysteresis between the levels
        const h = i < L.hero && s.d < (s.level === 0 ? 11 : 9.5) ? 0 : i < L.near && s.d < (s.level < 2 ? 38 : 34) ? 1 : 2; if (h !== s.level) { s.level = h; mesh.setGeometryIdAt(s.id, s.geo[h]); } if (h < 2) near++; n++;
        const o = s.id * 12, seed = (s.p.seed % 911) / 911, fr = (c: Clip, k: number) => { let u = c.gait ? s.phase : (t / c.dur + seed) % 1; if (u < 0) u += 1; u *= c.n; const f = Math.min(c.n - 1, u | 0); state[k] = c.at + f; state[k + 1] = c.at + ((f + 1) % c.n); state[k + 2] = u - f; };
        fr(A, o); state[o + 3] = smooth(s.mix); fr(B, o + 4); state[o + 7] = smooth(s.fade) * edge; state[o + 8] = s.cast.mask | (phoneClip(s.b) ? (s.mix < 0.55 ? 128 : 0) : phoneClip(s.a) && s.mix > 0.55 ? 128 : 0); state[o + 9] = h < 2 ? 1 : 0; state[o + 10] = seed;
        const k = s.cast.scale, c = Math.cos(s.yaw) * k, q_ = Math.sin(s.yaw) * k; M.set(c, 0, q_, s.x, 0, k, 0, s.y, -q_, 0, c, s.z, 0, 0, 0, 1); mesh.setMatrixAt(s.id, M);
        if (blob && s.d < 45) { const r = (s.b === C.Sit || s.b === C.SitPhone || s.b === C.SitTalk ? 0 : 1) * k * 0.95 * smooth((45 - s.d) / 10) * s.fade * edge; M.set(r, 0, 0, s.x, 0, 1, 0, s.y + 0.012, 0, 0, r, s.z, 0, 0, 0, 1); blob.setMatrixAt(nb++, M); }
      }
      tState.needsUpdate = true; if (blob) { blob.count = nb; blob.instanceMatrix.needsUpdate = true; } stats.active = n; stats.near = near; stats.ms += (performance.now() - begin - stats.ms) * 0.1;
    },
    dispose() { scene.remove(group); mesh.dispose(); mat.dispose(); depth.dispose(); tState.dispose(); tWear.dispose(); if (blob) { blob.geometry.dispose(); (blob.material as THREE.Material).dispose(); blob.dispose(); } },
  };
}
