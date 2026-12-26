/** What the street things cost on screen: /dev/street-delta.html?q=mid&cams=name:x,y,z:x,y,z;... Draws only the structures, with and without them, shadows included, and logs triangles and draw calls. */
import { harness, params } from './harness';
import '../src/ui/ui.css';
import { preload } from '../src/assets';
import { getMap, type GameMap } from '../shared/map';
import { createStructures, STRUCTURE_ASSETS } from '../src/render/structures';
import { applyLook, createLights } from '../src/render/look';

const { q, renderer, scene, camera, loop } = harness({ lights: false, far: 900 });
await preload(STRUCTURE_ASSETS); const map = getMap(); applyLook(renderer, scene, q.viewDist);
const { sun, hemi } = createLights(); scene.add(sun, sun.target, hemi); if (q.shadows) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const s = sun.shadow.camera; s.left = s.bottom = -45; s.right = s.top = 45; s.near = 1; s.far = 260; }
const cams = (params.get('cams') ?? '').split(';').filter(Boolean).map((c) => { const [n, a, b] = c.split(':'); return { n, a: a.split(',').map(Number), b: b.split(',').map(Number) }; });
const without = { ...map, city: { ...map.city!, props: map.city!.props.filter((p) => !p.k.startsWith('street-')) } } as unknown as GameMap;
const out: Record<string, number[]> = {}; let phase = 0, i = 0, n = 0, lastT = -1, same = 0, api = createStructures(scene, map, q); renderer.info.autoReset = false;
loop(() => {
  if (phase > 1) { (globalThis as Record<string, unknown>).__ready = true; return; }
  const c = cams[i]; camera.position.set(c.a[0], c.a[1], c.a[2]); camera.lookAt(c.b[0], c.b[1], c.b[2]); const d = Math.hypot(c.b[0] - c.a[0], c.b[2] - c.a[2]); sun.target.position.set(c.a[0] + ((c.b[0] - c.a[0]) / d) * 25, 1, c.a[2] + ((c.b[2] - c.a[2]) / d) * 25); sun.position.copy(sun.target.position).add({ x: 60, y: 70, z: 40 } as never); api.update(camera.position);
  const t = renderer.info.render.triangles, d2 = renderer.info.render.calls; renderer.info.reset(); if (t !== lastT) { lastT = t; same = performance.now(); } // counts once nothing has streamed in for a while
  if (++n > 40 && performance.now() - same > 900) { (out[c.n] ??= []).push(t, d2); n = 0; lastT = -1; if (++i >= cams.length) { i = 0; phase++; if (phase === 1) { api.dispose?.(); api = createStructures(scene, without, q); } else for (const [k, v] of Object.entries(out)) console.log(`city cost ${k}: ${v[0]} triangles with, ${v[2]} without = +${v[0] - v[2]}; draw calls ${v[1]} / ${v[3]}`); } }
});
