/** What the buildings of a map are lit by: used by the renderer and by the offline light bake, so both see the same. */
import type { GameMap } from '../index';
import { LAND_Y, blockHeight } from '../dhaka/city-base';
import { STREET_Y } from '../dhaka/frame';
import { getProps } from '../structures';
import { buildField, type Closed, type FieldData, type Ground } from './light';
import { lampsOf } from './mesh';
import type { PropPlacement } from './kit';

const FLAT = (y: number): Ground => ({ x0: 0, z0: 0, cell: 1, nx: 1, nz: 1, h: Float32Array.of(y) });
function hills(height: (x: number, z: number) => number, half: number, cell: number): Ground {
  const n = Math.floor((half * 2) / cell) + 1, h = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) h[j * n + i] = height(-half + i * cell, -half + j * cell);
  return { x0: -half, z0: -half, cell, nx: n, nz: n, h };
}
export const propsOf = (map: GameMap): PropPlacement[] => map.city?.props ?? getProps();
export function fieldOf(map: GameMap, sun: [number, number, number]): FieldData {
  const closed: Closed[] = (map.city?.blocks ?? []).map((b) => { const h = blockHeight(b); return { x: b.x, y: LAND_Y + h / 2 - 0.5, z: b.z, hx: b.hx, hy: h / 2 + 0.5, hz: b.hz, rot: b.rot }; });
  const ground = map.city ? FLAT(map.city.blocks ? STREET_Y : 0) : map.terrain ? hills((x, z) => map.terrain.height(x, z), 260, 4) : FLAT(0);
  return buildField(map.parts, closed, lampsOf(propsOf(map)), ground, sun);
}
