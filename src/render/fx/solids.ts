/** Small solid bits: ejected shells and thrown chips. Two instanced draws, skipped while nothing is in the air. */
import * as THREE from 'three';

class Bit { x = 0; y = 0; z = 0; vx = 0; vy = 0; vz = 0; q = new THREE.Quaternion(); ax = 0; ay = 0; az = 1; w = 0; t = 0; life = 1; s = 1; sl = 1; floor = 0; rest = false }
const Q = new THREE.Quaternion(), A = new THREE.Vector3(), P = new THREE.Vector3(), S = new THREE.Vector3(), M = new THREE.Matrix4(), C = new THREE.Color();

export class Bits {
  readonly mesh: THREE.InstancedMesh;
  private pool: Bit[] = []; private live = 0;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, readonly max: number, private bounce: number, shadow: boolean) {
    for (let i = 0; i < max; i++) this.pool.push(new Bit());
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.visible = false; this.mesh.castShadow = shadow;
  }
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, len: number, floor: number, life: number, r: number, g: number, b: number, spin = 22) {
    if (this.live >= this.max) { // recycle the oldest
      let k = 0; for (let i = 1; i < this.live; i++) if (this.pool[i].t / this.pool[i].life > this.pool[k].t / this.pool[k].life) k = i;
      this.kill(k);
    }
    const i = this.live++, p = this.pool[i];
    p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz; p.s = size; p.sl = len; p.floor = floor; p.life = life; p.t = 0; p.rest = false;
    A.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); p.ax = A.x; p.ay = A.y; p.az = A.z; p.w = spin * (0.6 + Math.random() * 0.8);
    p.q.setFromAxisAngle(A, Math.random() * 6.28);
    this.mesh.setColorAt(i, C.setRGB(r, g, b)); this.mesh.instanceColor!.needsUpdate = true;
  }
  private kill(i: number) {
    const last = --this.live, p = this.pool[i]; if (i === last) return;
    this.pool[i] = this.pool[last]; this.pool[last] = p;
    this.mesh.getColorAt(last, C); this.mesh.setColorAt(i, C); this.mesh.instanceColor!.needsUpdate = true;
  }
  update(dt: number) {
    if (!this.live) { if (this.mesh.visible) { this.mesh.visible = false; this.mesh.count = 0; } return; }
    for (let i = 0; i < this.live; i++) {
      const p = this.pool[i];
      p.t += dt; if (p.t >= p.life) { this.kill(i--); continue; }
      if (!p.rest) {
        p.vy -= 13 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < p.floor + p.s && p.vy < 0) {
          p.y = p.floor + p.s; p.vy *= -this.bounce; p.vx *= 0.55; p.vz *= 0.55; p.w *= 0.5;
          if (p.vy < 0.35) { p.rest = true; p.w = 0; }
        }
        p.q.premultiply(Q.setFromAxisAngle(A.set(p.ax, p.ay, p.az), p.w * dt));
      }
      const k = Math.min(1, (p.life - p.t) * 4);
      this.mesh.setMatrixAt(i, M.compose(P.set(p.x, p.y, p.z), p.q, S.set(p.s * k, p.s * p.sl * k, p.s * k)));
    }
    this.mesh.count = this.live; this.mesh.visible = this.live > 0; this.mesh.instanceMatrix.needsUpdate = true;
  }
}
/** Unit-radius cartridge case standing on Y, 2 long: rim, body, open neck. */
export function shellGeometry() {
  const g = new THREE.LatheGeometry([[0.01, -1], [1, -1], [1, -0.86], [0.8, -0.8], [0.95, -0.72], [0.92, 0.55], [0.72, 0.7], [0.72, 1], [0.5, 1], [0.5, 0.4]].map(([x, y]) => new THREE.Vector2(x, y)), 7);
  return g;
}
export function chipGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, seen = new Map<string, number>();
  for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`; if (!seen.has(k)) seen.set(k, 0.55 + ((seen.size * 37) % 11) / 14); const s = seen.get(k)!; p.setXYZ(i, p.getX(i) * s * 1.2, p.getY(i) * s * 0.6, p.getZ(i) * s); }
  g.computeVertexNormals(); return g;
}
