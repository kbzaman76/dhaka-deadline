/** Ram-air parachute: a striped eleven-cell wing with its lines, one mesh and one draw call. Opens, breathes and collapses. */
import * as THREE from 'three';

const PALETTES = [
  ['#c8322b', '#efe6d2', '#1d5c46'], ['#1f5f8b', '#f0e7d3', '#e08a2c'], ['#d98b1f', '#f2ead6', '#8f2a24'], ['#2e6b4d', '#f0e6cf', '#c23a2a'],
];
const geos: THREE.BufferGeometry[] = [];
const CELLS = 11, SPAN = 50 * (Math.PI / 180), RAD = 4.5, TOP = 5.4, CHORD = 2.7;

function build(p: number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [], [c0, c1, c2] = PALETTES[p].map((h) => new THREE.Color(h)), rope = new THREE.Color('#d9d2c0'), dark = new THREE.Color('#201c1c');
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, k: THREE.Color, s = 1) => { for (const v of [a, b, c]) { pos.push(v.x, v.y, v.z); col.push(k.r * s, k.g * s, k.b * s); } };
  const quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, k: THREE.Color, s = 1) => { tri(a, b, c, k, s); tri(a, c, d, k, s); };
  // u -1..1 along the span, t 0..1 leading to trailing edge, h 0 bottom 1 top
  const prof = [[0, 0.1, 0.02], [0.05, 0.22, -0.02], [0.28, 0.33, -0.05], [0.6, 0.22, -0.03], [1, 0.02, 0]];
  const pt = (u: number, i: number, top: boolean, bulge: number) => {
    const a = u * SPAN, taper = 1 - 0.28 * u * u, [t, hi, lo] = prof[i], r = RAD + (top ? hi + bulge * 0.075 * (1 - t * 0.7) : lo) * taper;
    return new THREE.Vector3(Math.sin(a) * r, TOP - RAD + Math.cos(a) * r, (t - 0.36) * CHORD * taper);
  };
  for (let c = 0; c < CELLS; c++) for (let h = 0; h < 2; h++) {
    const u0 = -1 + (2 * (c + h / 2)) / CELLS, u1 = u0 + 1 / CELLS, b0 = h ? 1 : 0, b1 = h ? 0 : 1, m = Math.abs(c - (CELLS - 1) / 2);
    const k = m === 5 ? c2 : m % 2 ? c1 : m === 0 ? c2 : c0;
    for (let i = 0; i < prof.length - 1; i++) {
      const band = i === prof.length - 2 && m % 2 === 1 ? c0 : k, sh = (h ? 0.94 : 1) * (1 - i * 0.03);
      quad(pt(u0, i, true, b0), pt(u0, i + 1, true, b0), pt(u1, i + 1, true, b1), pt(u1, i, true, b1), band, sh);
      quad(pt(u0, i, false, 0), pt(u1, i, false, 0), pt(u1, i + 1, false, 0), pt(u0, i + 1, false, 0), band, 0.72);
    }
    quad(pt(u0, 0, false, 0), pt(u0, 0, true, b0), pt(u1, 0, true, b1), pt(u1, 0, false, 0), dark); // open cell mouths
  }
  for (const s of [-1, 1]) for (let i = 0; i < prof.length - 1; i++) quad(pt(s, i, true, 0), pt(s, i, false, 0), pt(s, i + 1, false, 0), pt(s, i + 1, true, 0), c2, 0.8);
  const line = (a: THREE.Vector3, b: THREE.Vector3, w: number, k: THREE.Color) => {
    const d = b.clone().sub(a).normalize(), x = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 0, 1)).normalize().multiplyScalar(w), z = new THREE.Vector3().crossVectors(d, x).normalize().multiplyScalar(w);
    const q = [x, z.clone().addScaledVector(x, -0.5), z.clone().negate().addScaledVector(x, -0.5)];
    for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; quad(a.clone().add(q[i]), a.clone().add(q[j]), b.clone().add(q[j]), b.clone().add(q[i]), k); }
  };
  for (const s of [-1, 1]) {
    const riser = new THREE.Vector3(s * 0.21, 0.5, 0); line(new THREE.Vector3(s * 0.15, 0.02, 0.02), riser, 0.018, dark);
    for (const r of [0.09, 0.36, 0.64, 0.91]) { const u = s * (Math.round(((r + 1) * CELLS) / 2) * 2 / CELLS - 1); for (const i of [1, 2, 3]) line(riser, pt(u, i, false, 0), 0.0055, rope); }
    line(new THREE.Vector3(s * 0.24, 0.36, 0.05), pt(s * 0.73, 4, false, 0), 0.0055, rope);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3.4, 0), 4.6);
  return g;
}
let mat: THREE.MeshLambertMaterial | null = null;
const shaderTime = { value: 0 };
function material() {
  if (mat) return mat;
  mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0xffffff, emissiveIntensity: 1 });
  mat.customProgramCacheKey = () => 'kaal-canopy';
  mat.onBeforeCompile = (s) => { // cloth breathes in the wind and lets the low sun glow through
    s.uniforms.uT = shaderTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
{ float k = smoothstep(2.0, 4.0, position.y); transformed.y += k * (sin(uT * 7.0 + position.x * 2.1 + position.z * 3.0) * 0.025 + sin(uT * 3.1 + position.z * 2.0) * 0.03); transformed.z += k * sin(uT * 2.3 + position.x) * 0.03; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb * 0.16;');
  };
  return mat;
}

export class Canopy {
  readonly mesh: THREE.Mesh;
  private open = 0; private vel = 0;
  constructor(palette: number) { const i = palette % PALETTES.length; this.mesh = new THREE.Mesh((geos[i] ??= build(i)), material()); this.mesh.visible = false; this.mesh.castShadow = true; }
  /** on: under canopy. Springs open, drops behind and folds up when released. */
  update(dt: number, on: boolean, at: THREE.Vector3, q: THREE.Quaternion) {
    shaderTime.value = (shaderTime.value + dt * 0.5) % 1000;
    if (on) { this.vel += ((1 - this.open) * 46 - this.vel * 8.5) * dt; this.open += this.vel * dt; } else { this.vel = 0; this.open = Math.max(0, this.open - dt * 1.7); }
    const o = this.open, m = this.mesh; m.visible = o > 0.02; if (!m.visible) return;
    m.position.copy(at); m.quaternion.copy(q);
    if (on) m.scale.set(0.12 + 0.88 * o, 0.45 + 0.55 * Math.min(1.06, o * 1.25), 0.3 + 0.7 * o);
    else { const k = 1 - o; m.position.y -= k * k * 2.6; m.position.z += k * 1.6; m.scale.set(0.25 + 0.75 * o * o, 0.25 + 0.75 * o, 0.4 + 0.6 * o); m.rotateX(k * 1.1); }
  }
  dispose() { this.mesh.removeFromParent(); }
}
