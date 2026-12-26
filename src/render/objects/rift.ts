/**
 * The time rift: a clock face of light laid over the terrain, a low curtain on its rim and a thin column that can be seen
 * across the island. One mesh, one draw call.
 */
import * as THREE from 'three';
import { atlas } from '../fx/atlas';
import '../look';

const DISC_R = 12, DISC_A = 72, CURTAIN = 3.6, HEIGHT = 150;
export class Rift {
  readonly mesh: THREE.Mesh;
  private pos: THREE.BufferAttribute; private x = NaN; private z = NaN; private y = NaN; private on = 0;
  readonly u = { uMap: { value: null as THREE.Texture | null }, uC: { value: new THREE.Vector3() }, uR: { value: 16 }, uT: { value: 0 }, uOn: { value: 0 }, uShow: { value: 0 } };
  constructor(private ground: (x: number, z: number, top: number) => number) {
    const kind: number[] = [], uv: number[] = [], ix: number[] = [], n0 = (DISC_R + 1) * (DISC_A + 1), n1 = (DISC_A + 1) * 2;
    for (let r = 0; r <= DISC_R; r++) for (let a = 0; a <= DISC_A; a++) { kind.push(0); uv.push(a / DISC_A, r / DISC_R); if (r < DISC_R && a < DISC_A) { const i = r * (DISC_A + 1) + a, j = i + DISC_A + 1; ix.push(i, j, i + 1, i + 1, j, j + 1); } }
    for (let a = 0; a <= DISC_A; a++) for (let h = 0; h < 2; h++) { kind.push(1); uv.push(a / DISC_A, h); if (h === 0 && a < DISC_A) { const i = n0 + a * 2; ix.push(i, i + 1, i + 2, i + 2, i + 1, i + 3); } }
    for (const [x, y] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) { kind.push(2); uv.push(x, y); } { const i = n0 + n1; ix.push(i, i + 1, i + 2, i, i + 2, i + 3); }
    const g = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(kind.length * 3), 3);
    g.setAttribute('position', this.pos); g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const m = new THREE.ShaderMaterial({
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...this.u }, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true,
      vertexShader: `
attribute float aKind; uniform vec3 uC; uniform float uOn, uShow; varying vec3 vP; varying vec2 vUv; varying float vK;
#include <fog_pars_vertex>
void main() {
  vK = aKind; vUv = uv; vec3 w = uC + position; float pull = 0.45;
  if (aKind > 1.5) { vec3 V = cameraPosition - uC; float d = length(V.xz); vec3 r = normalize(vec3(V.z, 0.0, -V.x) + vec3(1e-4, 0.0, 0.0)); w = uC + r * uv.x * max(2.6, d * 0.026) * mix(0.6, 1.0, uOn) + vec3(0.0, uv.y * ${HEIGHT.toFixed(1)} * uShow - 1.0, 0.0); pull = 0.0; }
  vP = w - uC; vec4 mvPosition = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * mvPosition;
  vec4 b = projectionMatrix * vec4(mvPosition.xyz * (1.0 - pull / max(1.0, length(mvPosition.xyz))), 1.0); if (b.w > 0.1) gl_Position.z = b.z / b.w * gl_Position.w;
  #include <fog_vertex>
}`,
      fragmentShader: `
uniform sampler2D uMap; uniform float uR, uT, uOn, uShow; varying vec3 vP; varying vec2 vUv; varying float vK;
#include <common>
#include <fog_pars_fragment>
float ln(float d, float w, float px) { float e = max(w, px * 0.6); return (1.0 - smoothstep(e, e + px * 1.2, abs(d))) * min(1.0, w / e + 0.15); }
float glyph(float n, vec2 p, float lod) { // seven-segment digit from the effects atlas, p in -0.5..0.5
  if (max(abs(p.x), abs(p.y)) > 0.46) return 0.0;
  vec2 c = vec2(mod(n, 8.0), 4.0 + floor(n / 8.0)); vec4 t = textureLod(uMap, vec2((c.x + p.x + 0.5) * 0.125, 1.0 - (c.y + 0.5 - p.y) * 0.125), lod); return t.r;
}
void main() {
  float a = 0.0, under = 0.0, white = 0.0;
  if (vK < 0.5) {
    vec2 p = vP.xz; float r = length(p), R = uR * uShow, px = max(length(fwidth(p)) * 0.7, 0.004), th = atan(p.x, -p.y);
    float ring = ln(r - R + 0.12, 0.13, px), dash = smoothstep(0.35, 0.45, abs(fract(th * 24.0 / PI2 - uT * 0.05) - 0.5) * 2.0 * 0.75);
    a = ring * mix(0.55 * dash, 1.0, uOn); white = ring * uOn * 0.5;
    a += ln(r - R * 0.925, 0.035, px) * mix(0.25, 0.7, uOn);
    // ticks
    float k = th * 60.0 / PI2, i5 = step(abs(floor(k + 0.5) / 5.0 - floor(floor(k + 0.5) / 5.0 + 0.5)), 0.01), td = (fract(k + 0.5) - 0.5) * PI2 / 60.0 * r;
    a += ln(td, mix(0.03, 0.08, i5), px) * step(mix(0.955, 0.93, i5) * R, r) * step(r, R - 0.15) * mix(0.25, 0.85, uOn);
    // numerals on a slowly turning dial
    float da = mod(th + uT * 0.06, PI2), sec = floor(da * 12.0 / PI2 + 0.5), la = da - sec * PI2 / 12.0; sec = mod(sec, 12.0); if (sec < 0.5) sec = 12.0;
    float S = R * 0.155, lod = clamp(log2(px / S * 128.0) , 0.0, 5.0); vec2 q = vec2(la * r, r - R * 0.81) / S;
    float gl = sec < 9.5 ? glyph(sec, q, lod) : max(glyph(1.0, q + vec2(0.24, 0.0), lod), glyph(sec - 10.0, q - vec2(0.28, 0.0), lod));
    a += gl * mix(0.3, 0.95, uOn);
    a += ln(r - R * 0.69, 0.03, px) * mix(0.12, 0.5, uOn);
    // hands and sweep
    float hm = uT * 0.4; vec2 dm = vec2(sin(hm), -cos(hm)), dh = vec2(sin(hm / 12.0 + 1.9), -cos(hm / 12.0 + 1.9));
    float am = dot(p, dm), pm = p.x * dm.y - p.y * dm.x, ah = dot(p, dh), ph = p.x * dh.y - p.y * dh.x;
    float hand = ln(pm, mix(0.2, 0.05, clamp(am / (R * 0.66), 0.0, 1.0)), px) * step(-1.6, am) * step(am, R * 0.66) + ln(ph, mix(0.3, 0.1, clamp(ah / (R * 0.42), 0.0, 1.0)), px) * step(-1.6, ah) * step(ah, R * 0.42);
    float hub = ln(r - 0.55, 0.1, px); a += (hand + hub) * 0.95 * uOn; white = max(white, hand * uOn * 0.55);
    float back = mod(hm - th, PI2); a += exp(-back * 1.5) * 0.26 * smoothstep(0.4, 2.0, r) * step(r, R * 0.69) * uOn;
    float pr = fract(uT * 0.22); a += exp(-pow((r - pr * R) / 0.5, 2.0)) * 0.3 * (1.0 - pr) * uOn;
    a += smoothstep(R * 0.45, R, r) * step(r, R) * mix(0.015, 0.1, uOn);
    a *= step(r, R + 0.1); under = step(r, R) * mix(0.0, 0.3, uOn) * smoothstep(0.0, 2.0, R - r);
  } else if (vK < 1.5) {
    float y = vUv.y, th = vUv.x, col = floor(th * 180.0), h = fract(sin(col * 91.7) * 4375.5), s = fract(uT * (0.16 + 0.2 * h) + h * 7.0);
    float o = clamp(1.0 - y, 0.0, 1.0); a = pow(o, 2.6) * mix(0.1, 0.42, uOn) + exp(-pow((y - s) * 9.0, 2.0)) * (1.0 - s) * 0.5 * uOn * step(0.62, h) * smoothstep(0.5, 0.2, abs(fract(th * 180.0) - 0.5)) * smoothstep(0.0, 0.2, o);
    white = 0.0;
  } else {
    float x = abs(vUv.x) * 2.0, y = vUv.y, f = smoothstep(1.0, 0.25, y) * smoothstep(0.0, 0.006, y);
    float pulse = 0.75 + 0.25 * sin(y * 60.0 - uT * 5.0);
    a = (exp(-x * x * 60.0) * 0.9 + exp(-x * x * 7.0) * smoothstep(1.0, 0.7, x) * 0.32 * pulse) * f * mix(0.28, 1.0, uOn); white = exp(-x * x * 90.0) * 0.6 * uOn;
  }
  a = min(a, 1.0); vec3 g = mix(vec3(0.224, 1.0, 0.533), vec3(0.85, 1.0, 0.93), white);
  #ifdef USE_FOG
    float k2 = kaalFog(length(vFogRay)); a *= 1.0 - k2 * (vK > 1.5 ? 0.45 : 0.85); under *= 1.0 - k2;
  #endif
  a *= uShow;
  if (a + under < 0.004) discard;
  gl_FragColor = vec4(g * a, a * 0.6 + under * (1.0 - a) * uShow);
}`,
    });
    m.uniforms.uMap = this.u.uMap; this.u.uMap.value = atlas(); for (const k of ['uC', 'uR', 'uT', 'uOn', 'uShow'] as const) m.uniforms[k] = this.u[k];
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 24; this.mesh.visible = false; this.mesh.name = 'rift';
  }
  get strength() { return this.on * this.u.uShow.value; }
  set(r: { x: number; y: number; z: number; radius: number } | null) {
    if (!r) return;
    if (r.x === this.x && r.z === this.z && r.y === this.y && this.u.uR.value === r.radius) return;
    this.x = r.x; this.y = r.y; this.z = r.z; this.u.uC.value.set(r.x, r.y, r.z); this.u.uR.value = r.radius; this.u.uShow.value = 0; this.on = 0;
    const P = this.pos; let i = 0; const h = (x: number, z: number) => { const v = this.ground(r.x + x, r.z + z, r.y + 2.2) - r.y; return Math.max(-9, Math.min(9, v)); };
    for (let k = 0; k <= DISC_R; k++) for (let a = 0; a <= DISC_A; a++) { const q = (a / DISC_A) * Math.PI * 2, d = (k / DISC_R) * r.radius * 1.01, x = Math.sin(q) * d, z = -Math.cos(q) * d; P.setXYZ(i++, x, h(x, z) + 0.07, z); }
    for (let a = 0; a <= DISC_A; a++) { const q = (a / DISC_A) * Math.PI * 2, x = Math.sin(q) * (r.radius - 0.05), z = -Math.cos(q) * (r.radius - 0.05), y = h(x, z); P.setXYZ(i++, x, y - 0.3, z); P.setXYZ(i++, x, y + CURTAIN, z); }
    P.needsUpdate = true;
  }
  update(dt: number, shown: boolean, active: boolean) {
    const s = this.u.uShow; s.value += ((shown ? 1 : 0) - s.value) * Math.min(1, dt * 3.2); this.on += ((active ? 1 : 0) - this.on) * Math.min(1, dt * 2.4);
    this.u.uOn.value = this.on; this.u.uT.value = (this.u.uT.value + dt) % 7200; this.mesh.visible = s.value > 0.01;
    if (!shown && s.value < 0.01) this.x = NaN;
  }
}
