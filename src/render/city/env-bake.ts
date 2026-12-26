/**
 * One-off bake of the light on the ground of the whole city: sun shadows (R) and contact shade (G). The ground is flat, so a shadow is
 * simply the caster pushed along the sun's direction onto it: no shadow map, exact edges, a few milliseconds. Buildings and hand-made
 * places are taken from the colliders, trees from their light models.
 */
import * as THREE from 'three';
import type { City } from '../../../shared/map/dhaka/city';
import { KERB, STREET_Y } from '../../../shared/map/dhaka/frame';
import { SUN_DIR } from '../look';
import type { VegView } from '../env/vegetation';
import type { Bake } from '../warm';
import { HALF } from './env-grids';

const Y = STREET_Y + KERB, f = (v: number) => v.toFixed(5);
/** Clip position of a world point's shadow; row 0 of the texture is z = -HALF.z. */
const CAST = /* glsl */ `vec4 kCast( vec3 w ) { vec2 p = w.xz - vec2( ${f(SUN_DIR.x / SUN_DIR.y)}, ${f(SUN_DIR.z / SUN_DIR.y)} ) * max( w.y - ${f(Y)}, 0.0 ); return vec4( p / vec2( ${f(HALF.x)}, ${f(HALF.z)} ), 0.0, 1.0 ); }`;
const BLEND = { depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendEquation: THREE.AddEquation } as const;
/** Reach of the contact shade under each kind of plant: core radius, softness, strength. */
const BLOB: Record<string, [number, number, number]> = { palm: [0.1, 1.4, 0.45], mango: [0.9, 3.4, 0.45], banyan: [2.2, 5.2, 0.6], rain: [0.8, 6.0, 0.42], krishna: [0.4, 3.4, 0.38], mahogany: [0.4, 2.6, 0.45], debdaru: [0.3, 1.2, 0.55], bush: [0.35, 1.1, 0.6], bougain: [0.4, 1.0, 0.6] };

export function* bakeCityMask(renderer: THREE.WebGLRenderer, city: City, veg: VegView, arr: THREE.Texture, width: number): Bake<THREE.WebGLRenderTarget> {
  const W = Math.min(renderer.capabilities.maxTextureSize, width), H = Math.round((W * HALF.z) / HALF.x), scene = new THREE.Scene(), cam = new THREE.Camera(), trash: { dispose(): void }[] = [];
  const ramp = new THREE.BufferGeometry();
  { const a = [-1, -1, -1], b = [1, -1, -1], c = [1, -1, 1], d = [-1, -1, 1], e = [1, 1, 1], g = [-1, 1, 1]; ramp.setAttribute('position', new THREE.Float32BufferAttribute([a, g, e, a, e, b, d, c, e, d, e, g, a, d, g, b, e, c].flat(), 3)); }
  const shapes: Record<string, THREE.BufferGeometry> = { box: new THREE.BoxGeometry(2, 2, 2), cyl: new THREE.CylinderGeometry(1, 1, 2, 12), ramp };
  const solid = new THREE.ShaderMaterial({ ...BLEND, vertexShader: `attribute vec4 iP; attribute vec4 iH;\n${CAST}\nvoid main(){ vec3 p = position * iH.xyz; float c = cos( iH.w ), s = sin( iH.w ); gl_Position = kCast( iP.xyz + vec3( p.x * c + p.z * s, p.y, - p.x * s + p.z * c ) ); }`, fragmentShader: 'void main(){ gl_FragColor = vec4( 0.0, 1.0, 1.0, 1.0 ); }' });
  trash.push(solid);
  const blobs: number[] = [];
  for (const t in shapes) {
    const a: number[] = [];
    for (const k of city.col.list) {
      if (k.t !== t || k.soft || k.y + k.hy < Y + 0.25) continue;
      const hz = t === 'cyl' ? k.hx : k.hz; if (Math.min(k.hx, hz) < 0.04) continue;
      a.push(k.x, k.y, k.z, 0, k.hx, k.hy, hz, k.rot);
      const gap = Math.max(0, k.y - k.hy - Y), h = k.hy * 2; if (gap > 3 || h < 0.35 || Math.min(k.hx, hz) < 0.12) continue;
      blobs.push(k.x, k.z, k.hx, hz, k.rot, Math.min(3.2, 0.5 + h * 0.3) + gap * 0.4, 0.6 * Math.min(1, h / 1.6) * (1 - gap / 3.4));
    }
    const s = shapes[t]; trash.push(s); if (!a.length) continue;
    const g = new THREE.InstancedBufferGeometry(); g.setIndex(s.index); g.setAttribute('position', s.attributes.position);
    const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(a), 8); g.setAttribute('iP', new THREE.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('iH', new THREE.InterleavedBufferAttribute(ib, 4, 4)); g.instanceCount = a.length / 8;
    const m = new THREE.Mesh(g, solid); m.frustumCulled = false; scene.add(m); trash.push(g);
  }
  for (const v of city.veg) { const q = BLOB[v.k]; if (q) blobs.push(v.x, v.z, q[0] * v.s, q[0] * v.s, 0, q[1] * v.s, q[2]); else if (v.k === 'hedge') blobs.push(v.x, v.z, 0.95, 0.3, v.rot, 0.8, 0.6); else if (v.k === 'median') blobs.push(v.x, v.z, v.s, 0.3, v.rot, 0.5, 0.4); }
  { // soft dark skirts round whatever stands on the ground
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(blobs), 7); g.setAttribute('iBox', new THREE.InterleavedBufferAttribute(ib, 4, 0)); g.setAttribute('iSoft', new THREE.InterleavedBufferAttribute(ib, 3, 4)); g.instanceCount = blobs.length / 7;
    const m = new THREE.ShaderMaterial({ ...BLEND, vertexShader: `attribute vec4 iBox; attribute vec3 iSoft; varying vec2 vP; varying vec2 vH; varying vec2 vS;
void main(){ vec2 h = iBox.zw + iSoft.y; vP = position.xz * h; vH = iBox.zw; vS = iSoft.yz; float c = cos( iSoft.x ), s = sin( iSoft.x ); gl_Position = vec4( ( iBox.xy + vec2( vP.x * c + vP.y * s, - vP.x * s + vP.y * c ) ) / vec2( ${f(HALF.x)}, ${f(HALF.z)} ), 0.0, 1.0 ); }`,
    fragmentShader: `varying vec2 vP; varying vec2 vH; varying vec2 vS;
void main(){ vec2 q = abs( vP ) - vH; float d = length( max( q, 0.0 ) ) / vS.x; gl_FragColor = vec4( 1.0, 1.0 - vS.y * pow( clamp( 1.0 - d, 0.0, 1.0 ), 1.7 ), 1.0, 1.0 ); }` });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; scene.add(mesh); trash.push(g, m);
  }
  const leaf = new THREE.ShaderMaterial({ ...BLEND, uniforms: { tVeg: { value: arr } },
    vertexShader: `attribute vec4 iA; attribute vec4 iB; attribute vec4 aCol; varying vec3 vUvl; varying float vL;\n${CAST}\nvoid main(){ vec3 p = position * iA.w; vUvl = vec3( uv, floor( aCol.r * 5.0 + 0.5 ) ); vL = aCol.a; gl_Position = kCast( iA.xyz + vec3( p.x * iB.y + p.z * iB.x, p.y, - p.x * iB.x + p.z * iB.y ) ); }`,
    fragmentShader: 'precision highp sampler2DArray; uniform sampler2DArray tVeg; varying vec3 vUvl; varying float vL; void main(){ if ( vL > 0.12 && texture( tVeg, vUvl ).a < 0.35 ) discard; gl_FragColor = vec4( 0.0, 1.0, 1.0, 1.0 ); }' });
  const trees = veg.bakeCasters(leaf); scene.add(trees); trash.push(leaf);

  const opt = { depthBuffer: false, format: THREE.RGFormat, type: THREE.UnsignedByteType, magFilter: THREE.LinearFilter } as const;
  const hi = new THREE.WebGLRenderTarget(W, H, { ...opt, samples: 4, minFilter: THREE.LinearFilter }), out = new THREE.WebGLRenderTarget(W, H, { ...opt, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: hi.texture }, px: { value: new THREE.Vector2(1 / W, 1 / H) } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: 'uniform sampler2D t; uniform vec2 px; varying vec2 v; void main(){ vec4 s = texture2D( t, v ) * 0.28; for ( int i = 0; i < 4; i ++ ) { float a = float( i ) * 1.5708 + 0.4; s += texture2D( t, v + vec2( cos( a ), sin( a ) ) * px * 0.85 ) * 0.18; } gl_FragColor = s; }' }));
  quad.frustumCulled = false; const qs = new THREE.Scene(); qs.add(quad); yield [[scene, cam, hi], [qs, cam, out]];
  const st = { rt: renderer.getRenderTarget(), sh: renderer.shadowMap.enabled, ac: renderer.autoClear, col: renderer.getClearColor(new THREE.Color()), al: renderer.getClearAlpha() };
  renderer.shadowMap.enabled = false; renderer.autoClear = true; renderer.setClearColor(0xffffff, 1);
  renderer.setRenderTarget(hi); renderer.render(scene, cam); renderer.setRenderTarget(out); renderer.render(qs, cam);
  renderer.setRenderTarget(st.rt); renderer.shadowMap.enabled = st.sh; renderer.autoClear = st.ac; renderer.setClearColor(st.col, st.al);
  hi.dispose(); quad.geometry.dispose(); (quad.material as THREE.Material).dispose(); veg.endBake(trees); for (const t of trash) t.dispose();
  return out;
}
