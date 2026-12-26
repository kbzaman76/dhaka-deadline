/** One thread of structures-bake.ts: lights whole tiles. Started with the tsx loader. */
import { parentPort, workerData } from 'node:worker_threads';
import { LightField } from '../shared/map/structures/light.ts';
const F = new LightField(workerData);
parentPort.on('message', (j) => {
  const a = F.tile(j.ri, j.geom, j.ri.length / 4, j.W, j.rows, j.RAYS, j.DEEP, j.SUNS), rgb = new Uint8Array(j.W * j.rows * 3);
  // unused texels stay 0 in the first plane; used ones are at least 1 there
  for (let i = 0; i < j.W * j.rows; i++) if (a[i * 4 + 3]) { rgb[i * 3] = Math.max(1, a[i * 4]); rgb[i * 3 + 1] = a[i * 4 + 1]; rgb[i * 3 + 2] = a[i * 4 + 2]; }
  parentPort.postMessage({ key: j.key, rgb }, [rgb.buffer]);
});
