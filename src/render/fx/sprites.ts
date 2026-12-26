/**
 * Every billboard in the game in one draw call. Premultiplied blending lets additive light and opaque smoke share a
 * buffer; a counting sort by depth keeps them layered correctly. Nothing is allocated after construction.
 */
import * as THREE from 'three';
import { atlas, GLOW, type Tile } from './atlas';
import { LIGHT, type LightUniforms } from './light';

const FLOATS = 20;
export class Particle {
  x = 0; y = 0; z = 0; vx = 0; vy = 0; vz = 0;
  /** Age; negative = still waiting. */
  t = 0; life = 1;
  s0 = 1; s1 = 1; /** 1 linear, higher = quick swell then slow */ swell = 1;
  r0 = 1; g0 = 1; b0 = 1; r1 = 1; g1 = 1; b1 = 1;
  a = 1; fadeIn = 0; /** share of life when the fade-out begins */ hold = 0; fadePow = 1;
  drag = 0; grav = 0; rot = 0; spin = 0;
  tile: Tile = GLOW;
  /** 0 covers what is behind, 1 purely adds light */ add = 0; /** how far the hot core goes to white */ white = 0.85;
  /** 0 = glows by itself; above 0 = shaded by sun and sky, 1 with full relief, 0.4 soft like thick fog */ lit = 0;
  /** > 0: stretched along the velocity by this many seconds of travel (at least minLen) */ stretch = 0; minLen = 0;
  /** lies flat on the plane with this normal */ flat = false; nx = 0; ny = 1; nz = 0;
  /** fades out within `soft` metres above this height, hides the hard line where a puff meets the ground */ ground = -9999; soft = 0.3;
  /** never smaller than this many radians on screen */ minAng = 0;
  bias = 0.2;
  /** glide towards a target instead of flying free */ seek = 0; tx = 0; ty = 0; tz = 0;
  floor = -9999;
  // cached for drawing
  size = 0; alpha = 0; key = 0;
  reset() {
    this.x = this.y = this.z = this.vx = this.vy = this.vz = this.t = 0; this.life = this.s0 = this.s1 = this.swell = this.a = this.fadePow = 1;
    this.r0 = this.g0 = this.b0 = this.r1 = this.g1 = this.b1 = 1; this.fadeIn = this.hold = this.drag = this.grav = this.rot = this.spin = 0;
    this.tile = GLOW; this.white = 0.85; this.add = this.lit = this.stretch = this.minLen = 0; this.flat = false; this.nx = this.nz = 0; this.ny = 1;
    this.ground = this.floor = -9999; this.soft = 0.3; this.minAng = 0; this.bias = 0.2; this.seek = 0;
  }
  at(x: number, y: number, z: number) { this.x = x; this.y = y; this.z = z; return this; }
  vel(x: number, y: number, z: number) { this.vx = x; this.vy = y; this.vz = z; return this; }
  sz(a: number, b: number, swell = 1) { this.s0 = a; this.s1 = b; this.swell = swell; return this; }
  rgb(r: number, g: number, b: number) { this.r0 = this.r1 = r; this.g0 = this.g1 = g; this.b0 = this.b1 = b; return this; }
  to(r: number, g: number, b: number) { this.r1 = r; this.g1 = g; this.b1 = b; return this; }
}

const BUCKETS = 512;
export class Sprites {
  readonly mesh: THREE.Mesh;
  private pool: Particle[] = []; private live = 0; private sink = new Particle();
  private buf: Float32Array; private ib: THREE.InstancedInterleavedBuffer; private geo: THREE.InstancedBufferGeometry;
  private count = new Uint32Array(BUCKETS + 1); private order: Uint16Array;
  /** Extra one-frame sprites (tracers, streaming digits), drawn with the rest. */
  private extra: Particle[] = []; private extras = 0; private range = { start: 0, count: 0 };

  constructor(readonly max: number, readonly maxExtra: number, light: LightUniforms = LIGHT) {
    for (let i = 0; i < max; i++) this.pool.push(new Particle());
    for (let i = 0; i < maxExtra; i++) this.extra.push(new Particle());
    const n = max + maxExtra;
    this.order = new Uint16Array(n);
    this.buf = new Float32Array(n * FLOATS);
    const g = (this.geo = new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.ib = new THREE.InstancedInterleavedBuffer(this.buf, FLOATS, 1); this.ib.setUsage(THREE.DynamicDrawUsage);
    ['iA', 'iB', 'iC', 'iD', 'iE'].forEach((k, i) => g.setAttribute(k, new THREE.InterleavedBufferAttribute(this.ib, 4, i * 4)));
    g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uMap: { value: atlas() }, ...light },
      fog: true, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
      blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, premultipliedAlpha: true,
      vertexShader: `
attribute vec4 iA, iB, iC, iD, iE;
varying vec2 vUv, vUv0; varying vec4 vCol; varying vec4 vMode; varying float vSoft; varying vec3 vR, vU;
#include <fog_pars_vertex>
void main() {
  vec3 c = iA.xyz, R, U, V = cameraPosition - c; float dist = length(V);
  vec3 cr = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), cu = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float sx = iA.w, sy = iA.w;
  if (iB.w > 0.0) { U = normalize(iB.xyz); vec3 k = cross(U, V); R = length(k) > 1e-4 ? normalize(k) : cr; sy = iB.w; }
  else {
    if (iB.w < -0.5) { vec3 n = iB.xyz; cr = normalize(cross(abs(n.y) > 0.95 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0), n)); cu = cross(n, cr); }
    float s = sin(iD.w), k = cos(iD.w); R = cr * k + cu * s; U = cu * k - cr * s;
  }
  vec3 w = c + R * position.x * sx + U * position.y * sy;
  vec4 mvPosition = viewMatrix * vec4(w, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float pull = min(iE.w, dist * 0.4);
  vec4 b = projectionMatrix * vec4(mvPosition.xyz * (1.0 - pull / max(0.001, length(mvPosition.xyz))), 1.0);
  if (b.w > 0.05) gl_Position.z = b.z / b.w * gl_Position.w;
  vUv0 = position.xy + 0.5; vUv = iD.xy + vUv0 * iD.z;
  vCol = iC; vMode = iE; vSoft = w.y; vR = (viewMatrix * vec4(R, 0.0)).xyz; vU = (viewMatrix * vec4(U, 0.0)).xyz;
  #include <fog_vertex>
}`,
      fragmentShader: `
uniform sampler2D uMap; uniform vec3 uSun, uSunCol, uSky, uGnd;
varying vec2 vUv, vUv0; varying vec4 vCol; varying vec4 vMode; varying float vSoft; varying vec3 vR, vU;
#include <common>
#include <fog_pars_fragment>
void main() {
  vec4 t = texture2D(uMap, vUv);
  float lit = vMode.x < 0.0 ? 1.0 : 0.0, add = floor(vMode.x) * 0.01, white = fract(vMode.x);
  float a = t.r * vCol.a;
  // vMode.y = ground height, z = 1 / softness
  a *= clamp((vSoft - vMode.y) * vMode.z, 0.0, 1.0);
  if (a < 0.003) discard;
  vec3 col;
  float fogK = 0.0; vec3 haze = vec3(0.0);
  #ifdef USE_FOG
    float fd = length(vFogRay); fogK = kaalFog(fd); haze = kaalHaze(fogColor, vFogRay / max(fd, 1e-3));
  #endif
  if (lit > 0.5) {
    vec3 s = (viewMatrix * vec4(uSun, 0.0)).xyz, up = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
    vec2 q = t.gb * 2.0 - 1.0; vec3 n = vR * q.x + vU * q.y + vec3(0.0, 0.0, sqrt(max(0.05, 1.0 - dot(q, q))));
    n = normalize(mix(normalize(s + up * 0.6 + vec3(0.0, 0.0, 0.8)), n, -vMode.x));
    float d = dot(n, s), wrap = clamp(d * 0.55 + 0.45, 0.0, 1.0);
    float through = pow(clamp(-s.z * 0.5 + 0.5, 0.0, 1.0), 3.0) * (1.0 - t.r) * 0.7; // rim of light through thin edges
    vec3 light = uSunCol * (wrap * wrap * 0.85 + through) + mix(uGnd, uSky, dot(n, up) * 0.5 + 0.5) * (0.82 + 0.25 * t.r);
    col = vCol.rgb * light;
    #ifdef TONE_MAPPING
      col = toneMapping(col);
    #endif
    gl_FragColor = linearToOutputTexel(vec4(col, 1.0));
    gl_FragColor = vec4(mix(gl_FragColor.rgb, haze, fogK) * a, a);
  } else {
    float core = t.g * min(1.0, vCol.a * 1.3);
    col = mix(vCol.rgb, vec3(1.0), core * white);
    a *= 1.0 - fogK * 0.75;
    gl_FragColor = vec4(col * a, a * (1.0 - add));
  }
}`,
    });
    m.uniforms.uMap.value = atlas();
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 30; this.mesh.name = 'fx-sprites'; this.mesh.visible = false;
  }
  get alive() { return this.live; }
  /** A reset particle to fill in; a dummy when the pool is full. */
  spawn(): Particle {
    if (this.live >= this.max) { this.sink.reset(); return this.sink; }
    const p = this.pool[this.live++]; p.reset(); return p;
  }
  /** A sprite for this frame only. x..z, size, colour, alpha are used as they are; call after step(). */
  now(): Particle {
    if (this.extras >= this.maxExtra) { this.sink.reset(); return this.sink; }
    const p = this.extra[this.extras++]; p.reset(); return p;
  }
  step(dt: number) {
    this.extras = 0;
    for (let i = 0; i < this.live; i++) {
      const p = this.pool[i];
      p.t += dt;
      if (p.t >= p.life) { this.pool[i] = this.pool[--this.live]; this.pool[this.live] = p; i--; continue; }
      if (p.t < 0) { p.alpha = 0; continue; }
      const k = p.t / p.life;
      if (p.seek > 0) { const q = 1 - Math.exp(-p.seek * dt); p.x += (p.tx - p.x) * q; p.y += (p.ty - p.y) * q; p.z += (p.tz - p.z) * q; p.tx += p.vx * dt; p.ty += p.vy * dt; p.tz += p.vz * dt; }
      else {
        if (p.drag) { const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy *= d; p.vz *= d; }
        p.vy -= p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        if (p.y < p.floor && p.vy < 0) { p.y = p.floor; p.vy *= -0.35; p.vx *= 0.6; p.vz *= 0.6; }
      }
      p.rot += p.spin * dt;
      const g = p.swell === 1 ? k : 1 - Math.pow(1 - k, p.swell);
      p.size = p.s0 + (p.s1 - p.s0) * g;
      const out = k <= p.hold ? 1 : 1 - (k - p.hold) / (1 - p.hold);
      p.alpha = p.a * (p.fadeIn > 0 && p.t < p.fadeIn ? p.t / p.fadeIn : 1) * (p.fadePow === 1 ? out : Math.pow(out, p.fadePow));
    }
  }
  /** Sort by depth and fill the instance buffer. */
  draw(camera: THREE.Camera) {
    const e = camera.matrixWorld.elements, cx = e[12], cy = e[13], cz = e[14], fx = -e[8], fy = -e[9], fz = -e[10];
    const cnt = this.count.fill(0), n = this.live + this.extras;
    let used = 0;
    for (let i = 0; i < n; i++) {
      const p = i < this.live ? this.pool[i] : this.extra[i - this.live];
      p.key = -1;
      if (p.alpha <= 0.002) continue;
      const d = (p.x - cx) * fx + (p.y - cy) * fy + (p.z - cz) * fz;
      if (d < -Math.max(p.size, 1) * (p.stretch > 0 ? 6 : 1) - (p.stretch > 0 ? 12 : 0)) continue; // behind
      p.key = Math.min(BUCKETS - 1, Math.max(0, Math.floor(Math.log2(1 + Math.max(0, d)) * 56)));
      cnt[p.key]++; used++;
    }
    let sum = 0; for (let b = BUCKETS - 1; b >= 0; b--) { const c = cnt[b]; cnt[b] = sum; sum += c; } // far first
    for (let i = 0; i < n; i++) { const p = i < this.live ? this.pool[i] : this.extra[i - this.live]; if (p.key >= 0) this.order[cnt[p.key]++] = i; }
    const B = this.buf;
    for (let j = 0; j < used; j++) {
      const i = this.order[j], p = i < this.live ? this.pool[i] : this.extra[i - this.live], o = j * FLOATS, k = i < this.live ? p.t / p.life : 0;
      const dist = Math.hypot(p.x - cx, p.y - cy, p.z - cz), size = p.minAng > 0 ? Math.max(p.size, dist * p.minAng) : p.size;
      // big soft puffs melt away right in front of the lens instead of popping
      const near = p.lit ? Math.min(1, Math.max(0, (dist - 0.25) / Math.min(1.1, size * 0.5))) : 1;
      B[o] = p.x; B[o + 1] = p.y; B[o + 2] = p.z; B[o + 3] = size;
      if (p.stretch > 0) {
        const v = Math.hypot(p.vx, p.vy, p.vz) || 1, len = Math.max(p.minLen, v * p.stretch, size);
        B[o + 4] = p.vx / v; B[o + 5] = p.vy / v; B[o + 6] = p.vz / v; B[o + 7] = len;
      } else if (p.flat) { B[o + 4] = p.nx; B[o + 5] = p.ny; B[o + 6] = p.nz; B[o + 7] = -1; } else { B[o + 4] = B[o + 5] = B[o + 6] = B[o + 7] = 0; }
      B[o + 8] = p.r0 + (p.r1 - p.r0) * k; B[o + 9] = p.g0 + (p.g1 - p.g0) * k; B[o + 10] = p.b0 + (p.b1 - p.b0) * k; B[o + 11] = p.alpha * near;
      B[o + 12] = p.tile.u; B[o + 13] = p.tile.v; B[o + 14] = p.tile.s; B[o + 15] = p.rot;
      B[o + 16] = p.lit ? -p.lit : Math.floor(p.add * 100) + p.white * 0.99; B[o + 17] = p.ground; B[o + 18] = 1 / p.soft; B[o + 19] = p.bias;
    }
    this.geo.instanceCount = used; this.mesh.visible = used > 0;
    if (used) { this.range.count = used * FLOATS; this.ib.updateRanges[0] = this.range; this.ib.needsUpdate = true; }
  }
}
