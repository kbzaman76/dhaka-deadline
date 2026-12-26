/** All street things side by side: /dev/street-kit.html?q=mid&set=bus|cars|stalls|goods|poles|bridge&cam=x,y,z&at=x,y,z */
import * as THREE from 'three';
import { harness, params } from './harness';
import '../src/ui/ui.css';
import { preload } from '../src/assets';
import { Ctx, K } from '../shared/map/structures/kit';
import type { GameMap } from '../shared/map';
import { createStructures, STRUCTURE_ASSETS } from '../src/render/structures';
import { applyLook, createLights } from '../src/render/look';

const { q, renderer, scene, camera, loop } = harness({ lights: false, far: 400 });
await preload(STRUCTURE_ASSETS); await document.fonts.ready;
const c = new Ctx({ height: () => 0 } as never), k = new K(c, 'kit', 0, 0, 0), P = (n: string, x: number, z: number, r: number, a: number[], t?: string) => k.prop('street-' + n, x, 0, z, r, 1, { a, t }), set = params.get('set') ?? 'bus';
if (set === 'bus') { P('bus', -9, 0, 0.5, [1, 0, 3.1, 0], 'কাশফুল পরিবহন|শাহবাগ • পল্টন • মতিঝিল'); P('bus', -3.5, 0, 0.5, [0, 1, 5.3, 0], 'মাছরাঙা সার্ভিস|ফকিরাপুল • কাকরাইল'); P('bus', 2, 0, 0.5, [1, 2, 7.7, 1], 'শঙ্খচিল পরিবহন|প্রেস ক্লাব • গুলিস্তান'); P('decker', 8, 0, 0.5, [2.2], 'নগর দোতলা|মতিঝিল'); P('bus', -8, -13, 2.6, [1, 4, 1.4, 0], 'নীলকণ্ঠ পরিবহন|শাহবাগ'); P('bus', 0, -13, 2.6, [0, 5, 2.4, 0], 'টুনটুনি এক্সপ্রেস|পল্টন'); }
if (set === 'cars') { P('car', -8, 0, 0.6, [0, 0xe8e6df, 0.3]); P('car', -5, 0, 0.6, [1, 0xdedcd2, 0.9]); P('car', -2, 0, 0.6, [2, 0x2a3038, 0.4]); P('pickup', 1, 0, 0.6, [0, 0x2f5f96, 0x2a66a8, 0.3]); P('pickup', 4, 0, 0.6, [0, 0xc9a23a, 0xd8d2c2, 0.1]); P('pickup', 7, 0, 0.6, [1, 0xe3e0d4, 0xe3e0d4, 0.3], '{x,2f5f96}হাওর ডেলিভারি'); P('cng', -8, 5, 0.6, [0, 0, 0.2]); P('cng', -6, 5, 0.6, [1, 1, 0.5]); P('rickshaw', -4, 5, 0.6, [1, 0, 0.1]); P('rickshaw', -2.2, 5, 0.6, [1, 1, 0.4]); P('rickshaw', -0.4, 5, 0.6, [0, 2, 0.8]); P('rickshaw', 2, 5, 3.6, [1, 3, 0.2]); P('rickshaw', 3.8, 5, 3.6, [1, 4, 0.5]); P('moto', 6.5, 5, 0.6, [3, 0.4]); P('cycles', 9, 5, 0.6, [4, 0.7]); [0, 1, 2, 3, 4, 5, 6].forEach((v, i) => P('van', -8 + i * 2.6, 9, 0.6, [v, 0.2 + i * 0.11])); }
if (set === 'stalls') { P('tong', -7, 0, 0.2, [0, 0, 0.3], '{2f5f7a,fff3cf}চা • বিস্কুট • পান'); P('bench', -7, 1.5, 0.2, [1.6, 0, 0.5]); P('tong', -3.5, 0, 0.2, [1, 1, 0.7], '{8f3d2c,fff3cf}মামার চা'); P('fuchka', 0, 0, 0.2, [0, 0.4], '{b32a2a,ffe9a8}চটপটি • ফুচকা'); P('stools', 0, 1.3, 0.2, [3, 0.1, 0.4]); P('cane', 3.2, 0, 0.2, [0.4], '{2c7a4e,ffe9a8}আখের রস'); P('jhalmuri', 5.6, 0, 0.2, [0.3], '{b23a2c,ffe9a8}ঝালমুড়ি'); P('pitha', 7.6, 0, 0.2, [0.3], '{3a5f7a,fff3cf}ভাপা পিঠা'); P('news', -7, 5, 0.2, [1.8, 0.3]); P('clothes', -4, 5, 0.2, [2.4, 0.3, 1], '{e0b72a,8f2419}যা নেবেন ১৫০ টাকা'); P('flowers', -1, 5, 0.2, [1.8, 0.3]); P('cobbler', 1.2, 5, 0.2, [0.3]); P('keys', 3, 5, 0.2, [0.3], '{1f3f5c,ffe9a8}তালা চাবি'); P('jars', 4.8, 5, 0.2, [4, 3, 0.3]); }
if (set === 'goods') { [0, 1, 2, 3, 4, 5].forEach((v, i) => P('goods', -7 + i * 2.8, 0, 0.2, [v, 2, 0.2 + i * 0.13])); P('blocks', -6, 4, 0.2, [3, 0, 0.3]); P('barrier', -2, 4, 0.2, [2, 0.3], '!কাজ চলিতেছে'); P('heap', 1, 4, 0, [1.3, 0.95, 0, 0.3]); P('heap', 4.2, 4, 0, [1.1, 0.8, 1, 0.6]); P('bricks', 7, 4, 0.2, [1.4, 1, 0.8, 0.4]); P('bins', -6, 7, 0.2, [0.3]); P('rubbish', -3.5, 7, 0, [0.9, 0.4]); P('slabs', 0, 7, 0.2, [5, 0.4]); P('policebox', 4, 8, 0.2, [0], '{27508a,ffffff}ট্রাফিক পুলিশ'); }
if (set === 'poles') { P('pole', -8, 0, 0, [8.4, 0, 0.3]); P('pole', 8, 0, 0, [8.4, 2, 0.7]); k.prop('street-cables', -8, 5.9, 0.2, 0, 1, { a: [16, -0.6, 0, 0.4, 12] }); k.prop('street-cables', -8, 6.9, 0.2, 0, 1, { a: [16, 0, 0, 0.8, 4] }); k.prop('street-cables', 8, 5.1, 0.2, 0, 1, { a: [3, 0.6, -7, 0.8, 7] }); P('lamp', -3, 0, 0, [8, 1.6, 0]); P('signal', 2, 3, 0, [2.6]); P('shelter', -4, 4, 0, [3.6, 0.3], '{1f4f7a,ffffff}যাত্রী ছাউনি'); k.prop('street-banner', 0, 5.4, -4, 0, 1, { a: [5, 0.9, 2, 0], t: '{a8322a,ffe9a8}পৌষ মেলা ও পিঠা উৎসব' }); k.prop('street-flags', -8, 6, -5, 0, 1, { a: [16, 0, 0, 0.3] }); P('scaffold', 13, -2, 0, [4.5, 8, 0.3]); }
if (set === 'bridge') P('bridge', 0, 0, 0, [16, 5.6, 1.4, 1, -1, 7.4], '{2b6a4c,ffffff}ফুটওভার ব্রিজ ব্যবহার করুন');
applyLook(renderer, scene, 300);
const { sun, hemi } = createLights(); scene.add(sun, sun.target, hemi);
if (q.shadows) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const s = sun.shadow.camera; s.left = s.bottom = -25; s.right = s.top = 25; s.near = 1; s.far = 260; sun.shadow.normalBias = 0.04; }
{ const g = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshLambertMaterial({ color: 0x77736a })); g.rotation.x = -Math.PI / 2; g.receiveShadow = true; scene.add(g); }
if (!params.has('cam')) { camera.position.set(0, 3.4, 15); camera.lookAt(0, 1.1, 0); }
const api = createStructures(scene, { parts: c.parts, city: { props: c.props } } as unknown as GameMap, q); let n = 0;
loop(() => { api.update(camera.position); if (++n === 12) (globalThis as Record<string, unknown>).__ready = true; });
