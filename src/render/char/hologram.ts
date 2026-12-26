/**
 * Everything the life clocks throw into the air, in one instanced draw call: the time of a person floating beside him on a dark
 * glass with a cone of light from the bracer, the numbers that break off when seconds are lost or won, and the point of light that
 * is left of a clock far away. Offsets are in view space, so a projection always faces the lens and never lags behind a turn.
 */
import * as THREE from 'three';
import { texture } from '../../assets';
import { DIGIT_TEX, GLYPH_GLSL } from './digits';

/** The camera of the last picture. */
export const eye = { x: 0, y: 1e6, z: 0, fx: 0, fz: -1, fy: 0, rx: 1, rz: 0, /** tan of half the vertical angle */ tan: 0.6, seen: false };

export const enum Kind { number, panel, dot, /** added: mine, seen over my own shoulder. Sizes and offsets are then parts of the screen height, and it stays in its corner of the picture */ own = 4 }
/** Whatever wants to be drawn; called once for every picture. */
export interface Source { draw(f: Field): void }

const FLOATS = 20, MAX = 128;
class FieldMesh extends THREE.Mesh {
  constructor(g: THREE.BufferGeometry, m: THREE.Material, private readonly pack: () => void) { super(g, m); }
  /** The renderer calls this just before it collects what to upload: the one moment when all positions of the frame are final. */
  override updateMatrixWorld() { this.pack(); }
}
export class Field {
  readonly mesh: THREE.Mesh;
  private readonly sources: Source[] = [];
  private readonly buf = new Float32Array(MAX * FLOATS); private n = 0; private was = -1;
  private readonly ib = new THREE.InstancedInterleavedBuffer(this.buf, FLOATS, 1); private readonly geo = new THREE.InstancedBufferGeometry(); private readonly range = { start: 0, count: 0 };
  private readonly time = { value: 0 };
  constructor() {
    // a glass bent over 8 columns, then the light cone
    const pos: number[] = [], ix: number[] = [], C = 8; for (let i = 0; i <= C; i++) pos.push(i / C - 0.5, 0, 0, i / C - 0.5, 1, 0); for (let i = 0; i < C; i++) { const a = i * 2; ix.push(a, a + 2, a + 3, a, a + 3, a + 1); }
    const b = pos.length / 3; pos.push(-0.5, 0, 1, 0.5, 0, 1, -0.5, 1, 1, 0.5, 1, 1); ix.unshift(b, b + 1, b + 3, b, b + 3, b + 2);
    const g = this.geo; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); this.ib.setUsage(THREE.DynamicDrawUsage);
    ['iA', 'iB', 'iC', 'iD', 'iE'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(this.ib, 4, i * 4))); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({
      uniforms: { tDigits: { value: texture(DIGIT_TEX) }, uTime: this.time }, transparent: true, depthWrite: true, side: THREE.DoubleSide,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, premultipliedAlpha: true, vertexShader: VERT, fragmentShader: FRAG,
    });
    this.mesh = new FieldMesh(g, m, () => this.pack());
    // just before the effects: smoke in front of a clock hides it, and the depth it writes keeps smoke behind it off the glass
    this.mesh.renderOrder = 29; this.mesh.frustumCulled = false; this.mesh.name = 'life-clocks'; this.mesh.matrixAutoUpdate = false; this.mesh.raycast = () => {};
    this.mesh.onBeforeRender = (_r, _s, cam) => { const e = cam.matrixWorld.elements, l = Math.hypot(e[8], e[10]) || 1; eye.x = e[12]; eye.y = e[13]; eye.z = e[14]; eye.fx = -e[8]; eye.fy = -e[9]; eye.fz = -e[10]; eye.rx = e[10] / l; eye.rz = -e[8] / l; eye.tan = 1 / cam.projectionMatrix.elements[5]; eye.seen = true; };
  }
  add(s: Source) { this.sources.push(s); }
  remove(s: Source) { const i = this.sources.indexOf(s); if (i >= 0) this.sources.splice(i, 1); }
  private pack() {
    this.n = 0; for (const s of this.sources) s.draw(this);
    this.geo.instanceCount = this.n; if (!this.n) return;
    this.time.value = (performance.now() / 1000) % 64; this.range.count = this.n * FLOATS; this.ib.updateRanges[0] = this.range; this.ib.needsUpdate = true;
  }
  /**
   * bx..bz base point (world), ox..oz where the middle stands from it (view space), h height of the figures in metres, code and width
   * from packTime, ax..az the lamp on the arm (world) or, for a number, how far it has moved from the middle in figure heights,
   * life 0..1 for the line under the figures, glitch 0..1.
   */
  put(kind: number, bx: number, by: number, bz: number, ox: number, oy: number, oz: number, h: number, code: number, width: number, ax: number, ay: number, az: number, life: number, glitch: number, alpha: number, r: number, g: number, b: number, tilt: number) {
    if (this.n >= MAX || alpha < 0.01) return; const B = this.buf; let o = this.n++ * FLOATS;
    B[o++] = bx; B[o++] = by; B[o++] = bz; B[o++] = h; B[o++] = ox; B[o++] = oy; B[o++] = oz; B[o++] = width; B[o++] = ax; B[o++] = ay; B[o++] = az; B[o++] = life;
    B[o++] = code; B[o++] = glitch; B[o++] = alpha; B[o++] = kind; B[o++] = r; B[o++] = g; B[o++] = b; B[o] = tilt;
  }
}

const VERT = /* glsl */ `
attribute vec4 iA, iB, iC, iD, iE;
varying vec2 vP; varying vec2 vHalf; varying float vCone; varying float vPx;
flat varying vec4 vI; flat varying vec3 vRgb; flat varying float vW; flat varying float vLife;
void main() {
  float kind = mod(iD.w, 4.0), own = step(3.5, iD.w), H = iA.w;
  vec3 c = (viewMatrix * vec4(iA.xyz, 1.0)).xyz; c.z = min(c.z + iB.z, -0.25);
  float tall = own > 0.5 ? 2.0 * -c.z / projectionMatrix[1][1] : 1.0; c.xy += iB.xy * tall; H *= tall;
  // half size: figures plus a margin; a bare number and a dot carry only their glow
  vec2 hs = kind > 1.5 ? vec2(H) : kind > 0.5 ? vec2(iB.w * 0.5 + 0.17, 0.74) * H : vec2(iB.w * 0.5 + 0.12, 0.68) * H;
  if (own > 0.5) { // a corner of the picture that is free on a phone: right of the map and the stick, left of the crosshair, above the slots
    vec2 v = -c.z / vec2(projectionMatrix[0][0], projectionMatrix[1][1]), e = vec2(1.65, 0.74) * iA.w * tall; c.xy = clamp(c.xy, vec2(-0.66, -0.3) * v + e * vec2(1.0, 0.0), vec2(-0.1, 0.42) * v - e * vec2(1.0, 0.0));
  }
  if (kind < 0.5) c.xy += iC.xy * iA.w * tall;
  vec3 mv; vCone = position.z; vHalf = hs / H;
  if (position.z > 0.5) { // the cone of light from the bracer to the lower edge of the glass
    vec3 a = (viewMatrix * vec4(iC.xyz, 1.0)).xyz, b = c - vec3(0.0, hs.y * 0.96, 0.0), d = b - a; vec2 s = normalize(vec2(1.0, 0.0) + 1e-4);
    float on = kind > 0.5 && kind < 1.5 ? 1.0 : 0.0; mv = mix(a, b, position.y); mv.xy += s * position.x * 2.0 * mix(0.012, hs.x * 0.62, position.y) * on; if (on < 0.5) mv = vec3(0.0, 0.0, 1.0);
    vP = vec2(position.x * 2.0, position.y);
  } else {
    float x = position.x * 2.0 * hs.x, cs = cos(iE.w), sn = sin(iE.w);
    mv = c + vec3(x * cs, (position.y * 2.0 - 1.0) * hs.y, x * sn + (kind < 1.5 && kind > 0.5 ? 0.55 * x * x / max(hs.x, 0.01) * 0.4 : 0.0));
    vP = vec2(position.x * 2.0 * hs.x, (position.y * 2.0 - 1.0) * hs.y) / H;
  }
  gl_Position = projectionMatrix * vec4(mv, 1.0);
  // drawn a hand's breadth nearer than it is, so an elbow or a gun does not cut into it; never more than a body is thick
  vec4 q = projectionMatrix * vec4(mv * (1.0 - (own > 0.5 ? 0.55 * length(mv) : min(0.3, length(mv) * 0.4)) / max(0.001, length(mv))), 1.0); if (q.w > 0.05) gl_Position.z = q.z / q.w * gl_Position.w;
  vI = iD; vRgb = iE.rgb; vW = iB.w; vLife = iC.w; vPx = H;
}`;
const FRAG = /* glsl */ `
uniform sampler2D tDigits; uniform float uTime;
varying vec2 vP; varying vec2 vHalf; varying float vCone; varying float vPx;
flat varying vec4 vI; flat varying vec3 vRgb; flat varying float vW; flat varying float vLife;
${GLYPH_GLSL}
float kHash(float x) { return fract(sin(x * 78.233) * 43758.5453); }
void main() {
  float kind = mod(vI.w, 4.0), al = vI.z, gl = vI.y; vec4 o = vec4(0.0);
  if (vCone > 0.5) {
    float e = 1.0 - abs(vP.x), core = smoothstep(0.86, 1.0, e), ray = 0.7 + 0.3 * sin(vP.x * 23.0 + uTime * 3.0), a = (smoothstep(0.0, 0.5, e) * 0.34 * ray * (1.0 - vP.y * 0.7) + core * 0.55 * (1.0 - vP.y * 0.75)) * al;
    if (a < 0.012) discard; o = vec4(vRgb * a, a * 0.25);
  } else if (kind > 1.5) {
    float r = length(vP), a = (exp(-r * r * 9.0) * 0.55 + smoothstep(0.32, 0.2, r)) * al * smoothstep(1.0, 0.7, r); if (a < 0.03) discard; o = vec4(mix(vRgb, vec3(1.0), smoothstep(0.3, 0.0, r) * 0.5) * a, a * 0.6);
  } else {
    vec2 p = vP; float slice = floor(p.y * 6.5 + 40.0), tick = floor(uTime * 24.0);
    if (gl > 0.0) p.x += (kHash(slice + tick * 7.0) - 0.5) * gl * gl * 1.5 * step(0.35, kHash(slice * 3.1 + tick));
    float d = kText(tDigits, vI.x, p + vec2(vW * 0.5, 0.5 - (kind > 0.5 ? 0.06 : 0.0))), w = clamp(fwidth(d) * 0.75, 0.015, 0.42);
    float on = smoothstep(0.5 - w, 0.5 + w, d), px = fwidth(vP.y);
    if (kind > 0.5) {
      // no sign board: a haze of dark glass that thins out towards its rim, held by two bright brackets
      vec2 q = vHalf - abs(vP); float edge = min(q.x, q.y), glass = smoothstep(0.0, 0.3, q.x) * smoothstep(0.0, 0.2, q.y), halo = smoothstep(0.02, 0.5, d);
      float br = (1.0 - smoothstep(0.035, 0.035 + px, q.x)) * smoothstep(0.0, px, edge) + (1.0 - smoothstep(0.035, 0.035 + px, q.y)) * smoothstep(0.0, px, edge) * smoothstep(0.24, 0.2, q.x);
      float scan = 1.0 - 0.25 * smoothstep(0.05, 0.02, px) * step(0.5, fract(vP.y * 13.0 - uTime * 0.6));
      // the line under the figures is the life he has left, full at five minutes
      float ly = smoothstep(0.045 + px * 0.6, 0.045 - px * 0.2, abs(vP.y + vHalf.y - 0.115)), lx = (vP.x + vHalf.x - 0.17) / (2.0 * vHalf.x - 0.34), bar = ly * step(0.0, lx) * step(lx, 1.0), full = step(lx, vLife);
      vec3 col = vRgb * (0.05 + halo * halo * 0.26) * scan; float a = 0.76 * max(glass, halo * 0.85);
      vec3 lit = mix(vRgb, vec3(1.0), 0.14 + 0.32 * smoothstep(0.75, 1.0, d)) * (0.93 + 0.07 * scan);
      br = min(1.0, br) * 0.85; col = mix(col, vRgb, br); a = max(a, br);
      col = mix(col, vRgb * mix(0.2, 0.95, full), bar); a = max(a, bar * mix(0.6, 1.0, full)); col = mix(col, lit, on); a = max(a, on);
      o = vec4(col * a, a) * al; if (gl > 0.0) o.rgb *= 1.0 - 0.35 * gl * step(0.7, kHash(slice + tick));
    } else { // a bare number on its own shadow
      float dark = smoothstep(0.16, 0.42, d); o = vec4(mix(vRgb * 0.05, mix(vRgb, vec3(1.0), 0.12), on) * max(on, dark * 0.72), max(on, dark * 0.72)) * al;
    }
    if (o.a < 0.02) discard;
  }
  gl_FragColor = o;
}`;

let field: Field | null = null;
export function clocks(): Field { return (field ??= new Field()); }
