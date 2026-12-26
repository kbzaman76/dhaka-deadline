/** Gun models and HUD icons. Origin = pistol grip, barrel along -Z, +Y up, metres. */
import * as THREE from 'three';
import type { LootKind, WeaponId } from '../../shared/items';
import { gltf } from '../assets';
import { FX_ATLAS } from './fx/atlas';
import { bakedGeometry, bakedMaterial } from './objects/mesh';
import { paintIcon, type GunShape } from './icon-paint';

const FILE = 'models/guns.glb';
/** The effects atlas travels with the guns: whoever can shoot needs it. */
export const GUN_ASSETS: string[] = [FILE, FX_ATLAS];

export interface WeaponAnchors { muzzle: THREE.Vector3; fore: THREE.Vector3; eject: THREE.Vector3; sight: THREE.Vector3 }
const anchors = new Map<number, WeaponAnchors>();
export function weaponAnchors(id: WeaponId): WeaponAnchors {
  let a = anchors.get(id);
  if (!a) {
    const u = gltf(FILE).scene.getObjectByName('w' + id)!.userData as Record<string, [number, number, number]>;
    const v = (k: string) => new THREE.Vector3(...u[k]);
    anchors.set(id, (a = { muzzle: v('muzzle'), fore: v('fore'), eject: v('eject'), sight: v('sight') }));
  }
  return a;
}
/** Shared geometry; `far` gives the ~260 triangle version for distance. */
export const weaponGeometry = (id: WeaponId, far = false) => bakedGeometry(FILE, `w${id}${far ? '_lod' : ''}`);
export const weaponMaterial = bakedMaterial;

/**
 * A gun ready to attach to a hand. Geometry and material are shared, so never dispose them.
 * userData: muzzle, fore (left hand), eject, sight (eye line) as Vector3 in the group's space, and setFar(boolean) which
 * swaps to the cheap mesh when the holder is more than ~25 m away.
 */
export function createWeapon(id: WeaponId): THREE.Group {
  const g = new THREE.Group();
  g.name = 'weapon' + id;
  const a = id ? weaponAnchors(id) : null, z = () => new THREE.Vector3();
  g.userData = { id, muzzle: a?.muzzle.clone() ?? z(), fore: a?.fore.clone() ?? z(), eject: a?.eject.clone() ?? z(), sight: a?.sight.clone() ?? z(), setFar: (_: boolean) => {} };
  if (!id) return g;
  const m = new THREE.Mesh(weaponGeometry(id), bakedMaterial());
  m.castShadow = true; m.receiveShadow = true;
  g.add(m);
  g.userData.setFar = (far: boolean) => { const w = weaponGeometry(id, far); if (m.geometry !== w) m.geometry = w; };
  return g;
}

// ---------------------------------------------------------------- icons
const icons = new Map<string, string>();
/** An icon somebody else has drawn. */
export const keepIcon = (k: string, w: number, h: number, url: string) => { icons.set(`${k}|${w}|${h}`, url); };
export function gunShape(id: WeaponId): GunShape {
  const g = weaponGeometry(id), a = (n: string) => g.attributes[n].array, b = g.boundingBox!;
  return { pos: a('position') as Float32Array, nor: a('normal') as Int8Array, col: a('color') as Uint8Array, mat: a('_mat') as Uint8Array, idx: g.index!.array as Uint16Array, min: b.min.toArray(), max: b.max.toArray() };
}
/**
 * Side-view icon, light on transparent, as a PNG data URL. Drawn at twice the given CSS size and cached, so call it once
 * per slot and keep the string. Accepts a weapon id, any LootKind, or 'pulse'.
 */
export function weaponIcon(kind: WeaponId | LootKind | 'pulse', w: number, h: number): string {
  const k = typeof kind === 'number' ? 'w' + kind : kind, key = `${k}|${w}|${h}`;
  let url = icons.get(key);
  if (url === undefined) {
    icons.set(key, (url = (paintIcon({ k, w, h }, gunShape) as HTMLCanvasElement).toDataURL('image/png')));
  }
  return url;
}
