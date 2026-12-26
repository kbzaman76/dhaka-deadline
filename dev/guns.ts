/**
 * ?view=big&id=4      one gun, three angles, anchors marked
 * ?view=sheet         all guns side on
 * ?view=hand          at the game camera's distance (3.5 m, over the shoulder)
 * ?view=icons         HUD icons on a dark panel
 */
import * as THREE from 'three';
import { harness, params, num } from './harness';
import { preload } from '../src/assets';
import { GUN_ASSETS, createWeapon, weaponIcon } from '../src/render/weapons';
import { applyLook, createLights } from '../src/render/look';
import { WEAPONS, type LootKind, type WeaponId } from '../shared/items';

await preload(GUN_ASSETS);
const view = params.get('view') ?? 'big';
if (view === 'icons') {
  document.body.style.cssText = 'margin:0;background:linear-gradient(#1c262b,#0f1619);font:12px sans-serif;color:#9fb0b6;display:flex;flex-wrap:wrap;gap:10px;padding:14px;align-content:flex-start';
  const add = (k: string, w: number, h: number) => { const d = document.createElement('div'); d.style.cssText = 'background:#0006;border:1px solid #fff2;border-radius:6px;padding:8px;text-align:center'; const i = new Image(w, h); i.src = weaponIcon((/^\d$/.test(k) ? +k : k) as LootKind, w, h); d.append(i, document.createElement('br'), k); document.body.append(d); };
  for (const id of [1, 2, 3, 4, 5, 6, 7]) add('w' + id, 220, 84);
  for (const k of ['ammo', 'med', 'vest1', 'vest2', 'vest3', 'helmet', 'frag', 'smoke', 'adren', 'time', 'pulse']) add(k, 84, 84);
  for (const id of [1, 2, 3, 4, 5, 6, 7]) add('w' + id, 72, 26);
  for (const k of ['ammo', 'med', 'vest2', 'helmet', 'frag', 'smoke', 'adren', 'time', 'pulse']) add(k, 28, 28);
} else {
  const { renderer, scene, camera, loop, q } = harness({ lights: false }); applyLook(renderer, scene, 900); { const L = createLights(); L.sun.castShadow = true; L.sun.shadow.mapSize.set(2048, 2048); L.sun.position.multiplyScalar(0.15); scene.add(L.sun, L.hemi); }
  const far = params.has('lod');
  const make = (id: number, x = 0, y = 0, z = 0, ry = 0) => { const g = createWeapon(id as WeaponId); g.userData.setFar(far); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); return g; };
  const mark = (g: THREE.Group) => { for (const [k, c] of [['muzzle', 0xff3030], ['fore', 0x30a0ff], ['eject', 0xffd030], ['sight', 0xff30ff]] as const) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.006), new THREE.MeshBasicMaterial({ color: c, depthTest: false })); s.position.copy(g.userData[k]); s.renderOrder = 9; g.add(s); } const o = new THREE.AxesHelper(0.05); (o.material as THREE.Material).depthTest = false; g.add(o); };
  if (view === 'big') {
    const g = make(num('id', 4)); if (!params.has('nomark')) mark(g);
    const box = new THREE.Box3().setFromObject(g), c = box.getCenter(new THREE.Vector3()), L = Math.max(box.max.z - box.min.z, 0.3);
    renderer.setScissorTest(true); renderer.autoClear = false;
    const cams = [[1, 0.12, 0.02], [0.75, 0.5, 0.75], [-0.8, 0.35, -0.7]].map((d) => { const k = new THREE.PerspectiveCamera(28, 1, 0.01, 50); k.position.copy(c).addScaledVector(new THREE.Vector3(...(d as [number, number, number])).normalize(), L * 1.75); k.lookAt(c); return k; });
    const draw = () => {
      const W = innerWidth, H = innerHeight, r = [[0, H * 0.5, W, H * 0.5], [0, 0, W / 2, H * 0.5], [W / 2, 0, W / 2, H * 0.5]];
      cams.forEach((k, i) => { const [x, y, w, h] = r[i]; k.aspect = w / h; k.updateProjectionMatrix(); renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.clear(); renderer.render(scene, k); });
    };
    renderer.setAnimationLoop(draw);
    const t = document.createElement('div'); t.textContent = WEAPONS[num('id', 4)].name; t.style.cssText = 'position:absolute;left:12px;top:8px;font:bold 20px sans-serif'; document.body.append(t);
  } else {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x6d7a45 })); ground.receiveShadow = q.shadows; scene.add(ground);
    if (view === 'sheet') {
      ground.position.y = -2;
      [1, 2, 3, 4, 5, 6, 7].forEach((id, i) => make(id, 0, 1.15 - (i % 4) * 0.42, i < 4 ? 0.75 : -0.45, 0).position.x = 0);
      camera.position.set(3, 0.6, 0); camera.lookAt(0, 0.55, 0); camera.fov = 32; camera.updateProjectionMatrix();
    } else { // hand: capsule dummies hold the guns, camera behind the shoulder at 3.5 m
      // one split-screen cell per gun, camera over the right shoulder at 3.5 m
      const ids = [1, 2, 3, 4, 5, 6, 7], D = 12;
      const cams = ids.map((id, i) => {
        const x = i * D, y = num('ry', 0.12), d = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 1.3, 6, 14), new THREE.MeshLambertMaterial({ color: 0x74604c })); d.position.set(x, 0.86, 0); d.castShadow = true; scene.add(d);
        make(id, x + 0.22, 1.3, -0.3, y);
        const c = new THREE.PerspectiveCamera(num('fov', 55), 1, 0.05, 200), a = num('orbit', 0.0); const r = 3.5;
        c.position.set(x + 0.55 + Math.sin(a) * r, 1.75, Math.cos(a) * r); c.lookAt(x + 0.55 * Math.cos(a), 1.4, -0.3); return c;
      });
      ground.scale.setScalar(6);
      renderer.setScissorTest(true);
      renderer.setAnimationLoop(() => cams.forEach((c, i) => { const w = innerWidth / 4, h = innerHeight / 2, x = (i % 4) * w, yy = i < 4 ? h : 0; c.aspect = w / h; c.updateProjectionMatrix(); renderer.setViewport(x, yy, w, h); renderer.setScissor(x, yy, w, h); renderer.render(scene, c); }));
    }
    if (view === 'sheet') loop(() => {});
  }
}
