/** Gallery of the round and arched kit pieces, one row per call: /dev/structures-kit.html?q=mid&cam=x,y,z&at=x,y,z. Read it as sample code. */
import * as THREE from 'three';
import { harness, params } from './harness';
import '../src/ui/ui.css'; // the letters of the game
import { preload } from '../src/assets';
import { Ctx, K, arcade, chhatri, colonnade, dome, drum, pillar, ringWall, tube, vault, type Look } from '../shared/map/structures/kit';
import type { GameMap } from '../shared/map';
import { createStructures, STRUCTURE_ASSETS } from '../src/render/structures';
import { applyLook, createLights } from '../src/render/look';

const { q, renderer, scene, camera, loop } = harness({ lights: false, far: 400 });
await preload(STRUCTURE_ASSETS);
const c = new Ctx({ height: () => 0 } as never), k = new K(c, 'kit', 0, 0, 0), L: Look = { wall: 'plasterCream', trim: 'concrete', wood: 'paintGreen' };
// back row: towers and domes
ringWall(k.at(-24, 0, 0), 3.4, 0, 3, 'DWWWWWWW', L); tube(k, -24, 3, 0, 0, 3.6, 0.2, 'concrete'); ringWall(k.at(-24, 0, 0), 3.4, 3.2, 3, 'WWWWWWWW', L); tube(k, -24, 6.2, 0, 0, 3.7, 0.2, 'concrete'); dome(k, -24, 6.4, 0, 3.2, 3, 'plasterWhite', { kind: 'bulb', finial: 2 });
drum(k, -14, 0, 0, 2.4, 3, 'brick'); dome(k, -14, 3, 0, 2.5, 2.4, 'plasterWhite', { ribs: 16, finial: 1 });
drum(k, -7, 0, 0, 1.8, 3, 'brick'); dome(k, -7, 3, 0, 1.8, 3, 'paintBlue', { kind: 'onion', finial: 1 });
chhatri(k, 0, 0, 0, 3, 2.6, 'brick', { sides: 4, dome: 'onion', roofMat: 'plasterWhite' }); chhatri(k, 6, 0, 0, 3.4, 2.6, 'plasterWhite', { sides: 8, dome: 'hemi' }); chhatri(k, 12, 0, 0, 3.4, 2.6, 'brickDark', { sides: 6, roof: 'pyramid', roofMat: 'tinRust' }); chhatri(k, 18, 0, 0, 3.6, 2.5, 'plasterCream', { roof: 'bangla', roofMat: 'tinRust' });
vault(k, 27, 2.4, 0, 8, 6, 2.2, 'concrete', { ends: true }); for (const s of [-1, 1]) k.box(27, 0, s * 2.9, 8, 2.4, 0.2, 'plasterCream');
// front row: arches and columns
(['round', 'pointed', 'cusped', 'segment', 'flat'] as const).forEach((kind, i) => arcade(k.at(-22 + i * 9, 0, 10), 8, 0, 3.6, 3, i % 2 ? 'brick' : 'plasterCream', { kind, trim: i % 2 ? 'plasterCream' : undefined, sill: i === 3 ? 0.9 : 0 }));
(['plain', 'tuscan', 'lotus', 'square', 'octagon'] as const).forEach((kind, i) => pillar(k, 22 + i * 1.6, 0, 10, 3.6, 0.22, 'plasterWhite', kind)); colonnade(k.at(0, 0, 16), 12, 0, 4.4, 6, 0.3, 'plasterWhite', 'tuscan'); tube(k, 20, 0, 18, 5.6, 6, 1.2, 'brick', { a0: -1.2, a1: 1.2 });
applyLook(renderer, scene, 300);
const { sun, hemi } = createLights(); scene.add(sun, sun.target, hemi);
if (q.shadows) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const s = sun.shadow.camera; s.left = s.bottom = -45; s.right = s.top = 45; s.near = 1; s.far = 260; sun.shadow.normalBias = 0.04; }
{ const g = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ color: 0x8f8468 })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g); }
if (!params.has('cam')) { camera.position.set(-6, 9, 38); camera.lookAt(0, 2, 4); }
const api = createStructures(scene, { parts: c.parts, city: { props: c.props } } as unknown as GameMap, q); let n = 0;
loop(() => { api.update(camera.position); if (++n === 12) (globalThis as Record<string, unknown>).__ready = true; });
