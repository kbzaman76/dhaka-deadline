/** Works out what the ground and the closed buildings are drawn from, while the page shows its menu. Every step is the same function the page would call itself. */
import '../which-map';
import { getMap, setCity } from '../../shared/map';
import { CityGround } from '../../shared/map/dhaka/ground';
import { sendPlan } from '../../shared/map/dhaka/plan';
import { CityFile, decodeCity } from '../../shared/map/snapshot';
import { blocksData } from '../render/city/blocks-data';
import { partBuffers } from '../render/city/blocks-parts';
import { heightMap, sunMap } from '../render/city/blocks-plan';
import { gridData } from '../render/city/env-grids-data';
import { QUALITY, type QualityName } from '../quality';

export type Ask = { t: 'go'; bytes: Uint8Array<ArrayBuffer> | null; sun: { x: number; y: number; z: number }; q: QualityName };
export type Answer = { k: string; v: unknown };

const say = (k: string, v: unknown, give: ArrayBufferLike[] = []) => postMessage({ k, v } satisfies Answer, { transfer: give as Transferable[] });
onmessage = (e: MessageEvent<Ask>) => {
  const j = e.data, f = j.bytes && new CityFile(j.bytes); if (f) sendPlan(() => f.plan());
  const g = new CityGround(); say('ground', { road: g.road, foot: g.foot, walk: g.walk, water: g.water, green: g.green }); // copies: both sides go on using them
  if (f) setCity(decodeCity(f, g)); const city = getMap().city!;
  const d = gridData(city); say('grids', d, [d.a.buffer, d.b.buffer, d.c.buffer, d.dir.buffer]);
  const H = heightMap(city), sun = sunMap(H, j.sun); say('sun', sun, [sun.buffer]);
  const b = blocksData(city, H, QUALITY[j.q]), w = b.walls; say('blocks', b, [w.pos.buffer, w.uv.buffer, w.w.buffer, w.nor.buffer, w.st.buffer, w.mo.buffer, w.ti.buffer, w.ac.buffer, w.idx.buffer, ...partBuffers(b.parts)]);
};
