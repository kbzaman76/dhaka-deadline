/**
 * Shaders are compiled by the graphics driver on the side, as long as nobody asks for the result. The first draw asks, and stands still
 * until it is there. So everything that will be drawn is announced here first, and drawn once it is ready.
 */
import * as THREE from 'three';
import { send } from './send';

/** What will be drawn, by which camera, into what, and lit by the lights of which scene (its own when left out). */
export type Shot = [what: THREE.Object3D, cam: THREE.Camera, into?: THREE.WebGLRenderTarget | null, lit?: THREE.Scene];
export function warm(r: THREE.WebGLRenderer, [what, cam, into = null, lit]: Shot): Promise<unknown> {
  const was = r.getRenderTarget(); r.setRenderTarget(into); const p = r.compileAsync(what, cam, lit); r.setRenderTarget(was); return p.catch(() => {}); // compiled on demand instead
}
/** Lets the graphics card work off what it has been given. Asking it for anything before that would hold up the page for as long. */
export async function settled(r: THREE.WebGLRenderer): Promise<void> {
  const gl = r.getContext() as WebGL2RenderingContext, f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); if (!f) return; gl.flush();
  for (const t = performance.now(); gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED && performance.now() - t < 5000;) await new Promise((k) => setTimeout(k, 4));
  gl.deleteSync(f);
}
/** A bake announces its pictures before it draws them. */
export type Bake<T> = Generator<Shot[], T>;
/** Runs a bake without ever waiting for a shader. */
export async function bakeWarm<T>(r: THREE.WebGLRenderer, b: Bake<T>): Promise<T> { for (;;) { const s = b.next(); if (s.done) return s.value; await Promise.all(s.value.map((x) => warm(r, x))); await settled(r); } }
/** Runs it at once. */
export function bakeNow<T>(b: Bake<T>): T { for (;;) { const s = b.next(); if (s.done) return s.value; } }

/** The reflections of a scene. The generator keeps its shaders to itself: a first run, of nothing, only collects them. */
export function* reflections(r: THREE.WebGLRenderer, scene: THREE.Scene, sigma: number, near: number, far: number, early?: (t: THREE.Texture) => void): Bake<THREE.WebGLRenderTarget> {
  const pm = new THREE.PMREMGenerator(r), inner = (pm as unknown as { _cubeMapGenerator?: { render?(t: THREE.WebGLRenderTarget, lod: number, m: THREE.Material): void } })._cubeMapGenerator, eye = new THREE.PerspectiveCamera(90, 1, near, far);
  let stand: THREE.WebGLRenderTarget | null = null;
  if (inner?.render) {
    const probe = new THREE.WebGLCubeRenderTarget(16, { type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace }), box = new THREE.BoxGeometry(5, 5, 5), what = new THREE.Group(), seen = new Set<THREE.Material>();
    inner.render = (_t, _l, m) => { if (!seen.has(m)) { seen.add(m); what.add(new THREE.Mesh(box, m)); } }; stand = pm.fromScene(new THREE.Scene(), sigma, near, far); delete inner.render; // the method of the class again
    early?.(stand.texture); yield [[scene, eye, probe], [what, eye, probe]]; probe.dispose(); box.dispose();
  }
  const out = pm.fromScene(scene, sigma, near, far); early?.(out.texture); stand?.dispose(); pm.dispose(); return out;
}

const SHADE: Record<number, THREE.Side> = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
/** Announces the shadows of everything in a scene, in the state the shadow pass of three r188 draws them (getDepthMaterial in WebGLShadowMap). */
export function warmShadows(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera, into: THREE.WebGLRenderTarget): Promise<unknown> {
  const back: [THREE.Mesh, THREE.Material | THREE.Material[]][] = [], only = new THREE.Group(), plain = new Map<string, THREE.MeshDepthMaterial>();
  scene.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || !m.castShadow) return; const of = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial;
    const side = of.shadowSide ?? SHADE[of.side], cut = of.alphaTest > 0 && (of.map || of.alphaMap) ? of.uuid : ''; let d = m.customDepthMaterial as THREE.MeshDepthMaterial | undefined;
    if (!d) { const k = side + cut + (of.map ? 'm' : '') + (of.alphaMap ? 'a' : '') + (of.alphaTest > 0 ? 't' : ''); d = plain.get(k); if (!d) plain.set(k, (d = new THREE.MeshDepthMaterial())); }
    d.side = side; d.alphaTest = of.alphaTest; d.map = of.map ?? null; d.alphaMap = of.alphaMap ?? null; back.push([m, m.material]); m.material = d;
  });
  only.traverse = (f) => { for (const [m] of back) f(m); }; // nothing but what casts
  const p = warm(r, [only, cam, into, scene]); for (const [m, was] of back) m.material = was; return p;
}
/** Sends the textures of a scene to the graphics card one after another, with room for the page to breathe in between. To be called when its shaders have been announced. */
export async function upload(r: THREE.WebGLRenderer, scene: THREE.Scene, breathe: () => Promise<void>): Promise<void> {
  const all = new Set<THREE.Texture>(), of = r.properties as { get(m: THREE.Material): { uniforms?: Record<string, { value: unknown } | undefined> } };
  scene.traverse((o) => { const m = (o as THREE.Mesh).material; if (m) for (const k of Array.isArray(m) ? m : [m]) for (const u of Object.values(of.get(k).uniforms ?? {})) { const t = u?.value as THREE.Texture | null; if (t?.isTexture && !t.isRenderTargetTexture && t.version > 0) all.add(t); } });
  let t0 = performance.now(); for (const t of all) { await send(t); if (performance.now() - t0 > 6) { await breathe(); t0 = performance.now(); } }
}
/** Reads what the finished shaders ask for, which the first draw with each would do otherwise. */
export async function meet(r: THREE.WebGLRenderer, breathe: () => Promise<void>): Promise<void> {
  await settled(r); let t0 = performance.now();
  for (const p of [...(r.info.programs ?? [])] as unknown as { getUniforms(): unknown; getAttributes(): unknown }[]) { p.getUniforms(); p.getAttributes(); if (performance.now() - t0 > 6) { await breathe(); t0 = performance.now(); } }
}
