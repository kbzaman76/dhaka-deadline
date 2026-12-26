/** Bullet holes and scorch marks: a ring buffer of quads in one draw call. The shader fades them by age. */
import * as THREE from 'three';
import { atlas, type Tile } from './atlas';
import { LIGHT, type LightUniforms } from './light';

export class Decals {
  readonly mesh: THREE.Mesh;
  private head = 0; private n = 0; private a: THREE.InstancedBufferAttribute; private b: THREE.InstancedBufferAttribute; private c: THREE.InstancedBufferAttribute; private d: THREE.InstancedBufferAttribute;
  private geo: THREE.InstancedBufferGeometry; private time = { value: 0 }; private last = -1e9;
  constructor(readonly max: number, light: LightUniforms = LIGHT) {
    const g = (this.geo = new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (k: string) => { const q = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, q); return q; };
    this.a = at('iA'); this.b = at('iB'); this.c = at('iC'); this.d = at('iD'); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({
      uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uMap: { value: null }, uTime: this.time, ...light },
      fog: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      vertexShader: `
attribute vec4 iA, iB, iC, iD; uniform float uTime; varying vec2 vUv; varying vec4 vCol; varying vec3 vN;
#include <fog_pars_vertex>
void main() {
  vec3 n = iB.xyz, r = normalize(cross(abs(n.y) > 0.95 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0), n)), u = cross(n, r);
  float s = sin(iB.w), k = cos(iB.w); vec3 R = r * k + u * s, U = u * k - r * s;
  vec4 mvPosition = viewMatrix * vec4(iA.xyz + (R * position.x + U * position.y) * iA.w, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float pull = min(iA.w * 0.12 + 0.01, 0.5); vec4 b = projectionMatrix * vec4(mvPosition.xyz * (1.0 - pull / max(0.1, length(mvPosition.xyz))), 1.0);
  if (b.w > 0.05) gl_Position.z = b.z / b.w * gl_Position.w;
  vUv = iD.xy + (position.xy + 0.5) * iD.z; vN = n;
  float age = uTime - iD.w, life = iC.w; vCol = vec4(iC.rgb, clamp((life - age) / (life * 0.25), 0.0, 1.0) * clamp(age * 30.0, 0.0, 1.0));
  if (vCol.a <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  #include <fog_vertex>
}`,
      fragmentShader: `
uniform sampler2D uMap; uniform vec3 uSun, uSunCol, uSky, uGnd; varying vec2 vUv; varying vec4 vCol; varying vec3 vN;
#include <common>
#include <fog_pars_fragment>
void main() {
  vec4 t = texture2D(uMap, vUv); float a = t.r * vCol.a; if (a < 0.01) discard;
  vec3 alb = t.g < 0.5 ? mix(vec3(0.006, 0.005, 0.004), vCol.rgb * 0.6, t.g * 2.0) : mix(vCol.rgb * 0.6, vCol.rgb * 1.25, t.g * 2.0 - 1.0);
  vec3 col = alb * (uSunCol * max(0.0, dot(vN, uSun)) + mix(uGnd, uSky, vN.y * 0.5 + 0.5));
  #ifdef USE_FOG
    a *= 1.0 - kaalFog(length(vFogRay));
  #endif
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    m.uniforms.uMap.value = atlas(); m.uniforms.uTime = this.time;
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 3; this.mesh.visible = false; this.mesh.name = 'fx-decals';
  }
  add(p: THREE.Vector3, n: THREE.Vector3, size: number, tile: Tile, r: number, g: number, b: number, life: number) {
    const i = this.head; this.head = (i + 1) % this.max; this.n = Math.max(this.n, i + 1);
    this.a.setXYZW(i, p.x + n.x * 0.006, p.y + n.y * 0.006, p.z + n.z * 0.006, size); this.b.setXYZW(i, n.x, n.y, n.z, Math.random() * 6.283);
    this.c.setXYZW(i, r, g, b, life); this.d.setXYZW(i, tile.u, tile.v, tile.s, this.time.value);
    this.last = Math.max(this.last, this.time.value + life);
    for (const q of [this.a, this.b, this.c, this.d]) { q.addUpdateRange(i * 4, 4); q.needsUpdate = true; }
    this.geo.instanceCount = this.n; this.mesh.visible = true;
  }
  update(dt: number) { this.time.value += dt; if (this.mesh.visible && this.time.value > this.last) { this.mesh.visible = false; this.head = this.n = 0; } }
}
