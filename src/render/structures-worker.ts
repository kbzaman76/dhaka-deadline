/**
 * Builds the geometry of the open buildings off the main thread: first everything that is seen from afar, then the close-up version of
 * map tiles, and light for tiles without a fresh bake. It keeps the parts and props of the whole map, so that the page need not.
 */
import '../which-map';
import { getMap, setCity } from '../../shared/map';
import { CityFile, decodeCity } from '../../shared/map/snapshot';
import type { PropPlacement } from '../../shared/map/structures/kit';
import { LightField, type FieldData } from '../../shared/map/structures/light';
import type { PropGeo } from '../../shared/map/structures/mesh';
import { fieldOf, propsOf } from '../../shared/map/structures/scene';
import type { Part } from '../../shared/map/types';
import { lightPixels, picture } from './pixels';
import { Builder, lightPlan, makeBase, makeProps, plainLight, Town, type Base, type Bulk, type Casting, type Done, type Job, type Packed } from './structures-data';

export type Ask = Job
  /** The city of this build: its snapshot, null to work it out here. glb follows in a message of its own. */
  | { t: 'city'; bytes: Uint8Array<ArrayBuffer> | null; sun: [number, number, number]; /** address of the baked light, when it is to be unpacked as well */ light?: string }
  /** The same for a helper, who only makes the plain versions of props. */
  | { t: 'help'; bytes: Uint8Array<ArrayBuffer> | null }
  | { t: 'glb'; glb: Map<string, PropGeo>; /** also make what is seen from afar; the props in it are left to the helper */ base: Casting | null }
  /** Any other map, handed over whole. */
  | { t: 'init'; field: FieldData; glb: Map<string, PropGeo>; parts: Part[]; props: PropPlacement[] };
export type Answer = Done | { t: 'base'; base: Base }
  /** The light atlas; null: the picture could not be read here. */
  | { t: 'baked'; light: { d: Uint8Array; stale: string[] } | null };

const scope = globalThis as unknown as { onmessage: ((e: MessageEvent<Ask>) => void) | null; postMessage(m: Answer, t: Transferable[]): void };
const buffers = (c: Packed | Bulk): Transferable[] => [c.pos.buffer, c.uv.buffer, c.nor.buffer, c.lm.buffer, c.col.buffer, c.dat.buffer, c.idx.buffer] as Transferable[];
let town: Town | null = null, props: PropPlacement[] | null = null, field: LightField | null = null, b: Builder | null = null, baked: Promise<ImageBitmap> | null = null;
async function unpack({ tiles, W, H }: Base) {
  try { const i = await baked!, { todo, stale } = lightPlan(tiles, i.width, i.height), d = plainLight(W, H); lightPixels(i, todo, W, d); i.close(); scope.postMessage({ t: 'baked', light: { d, stale } }, [d.buffer] as Transferable[]); }
  catch { scope.postMessage({ t: 'baked', light: null }, []); }
}
scope.onmessage = (e) => {
  const j = e.data;
  if (j.t === 'init') { b = new Builder(new LightField(j.field), j.glb, new Town(j.parts, j.props)); return; }
  if (j.t === 'city') {
    if (j.light) { baked = picture(j.light); baked.catch(() => {}); }
    // nothing here asks for the height of the ground: its distance fields are left out
    if (j.bytes) setCity(decodeCity(new CityFile(j.bytes), null)); const m = getMap(); town = new Town(m.parts, propsOf(m)); field = new LightField(fieldOf(m, j.sun)); return;
  }
  if (j.t === 'help') { props = j.bytes ? new CityFile(j.bytes).rows<PropPlacement>('props') : propsOf(getMap()); return; }
  if (j.t === 'glb') {
    if (!props) { b = new Builder(field!, j.glb, town!); if (!j.base) return; }
    const base = props ? makeProps(props, j.glb, j.base!) : makeBase(town!, j.glb, field!, j.base!, true); scope.postMessage({ t: 'base', base }, [...base.batches.map((k) => k.b), ...base.signs].flatMap(buffers)); if (baked) void unpack(base); return;
  }
  const d = b!.run(j);
  scope.postMessage(d, d.t === 'light' ? [d.rgba.buffer, ...d.far.map((c) => c.lm.buffer)] as Transferable[] : d.chunks.flatMap(buffers));
};
