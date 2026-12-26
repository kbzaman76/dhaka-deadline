/** The city's trees for render/env/vegetation.ts: which models, how far each is drawn. */
import type { City } from '../../../shared/map/dhaka/city';
import { cityVariant } from '../../../shared/map/dhaka/trees';
import type { Quality } from '../../quality';
import type { VegSpec } from '../env/vegetation';

export const CITY_VEG_FILES = ['tex/env-veg0.webp', 'tex/env-veg1.webp', 'tex/env-veg2.webp', 'tex/env-veg3.webp', 'tex/city-leaf.webp'];
export const CITY_VEG_MODEL = 'models/city-trees.glb';
const on = (...n: string[]) => Object.fromEntries(n.map((k) => [k, 1])) as Record<string, 1>;

export function citySpec(city: City, q: Quality): VegSpec {
  const low = q.name === 'low', high = q.name === 'high', near = low ? 55 : high ? 150 : 100;
  return {
    file: CITY_VEG_MODEL, city: true,
    names: ['rainA', ...(high ? ['rainB', 'mangoB'] : []), 'krishna', 'debdaru', 'mahogany', 'mangoA', 'banyan', 'palmA', 'bush', 'hedge', 'bougain', 'flower', 'rail'],
    items: city.veg.filter((v) => v.k !== 'median').map((v) => { const n = cityVariant(v); return { n: high ? n : n === 'rainB' ? 'rainA' : n === 'mangoB' ? 'mangoA' : n, v }; }), // one shape of each on phones: fewer draws
    shade: on('bush', 'hedge', 'bougain', 'flower', 'rail'),
    reach: { bush: near * 1.3, hedge: near * 1.3, bougain: near * 1.1, flower: near * 0.7, rail: near },
    k0: { hedge: 0.45, bougain: 0.6, flower: 0.5, rail: 0.45, bush: 0.6, debdaru: 0.9, rainA: 0.62, rainB: 0.62, banyan: low ? 0.8 : 1.5, palmA: 0.8 }, // only a few banyans, and people meet under them
    k1: { rainA: 0.62, rainB: 0.62, banyan: 1.1, krishna: 0.8, mahogany: 0.85, mangoA: 0.8, mangoB: 0.8, debdaru: 0.9, palmA: 0.85, hedge: 2, bougain: 2, flower: 2, rail: 2, bush: 1 },
    single: high ? {} : on('bush', 'hedge', 'bougain', 'flower', 'rail'),
    noCast: high ? on('flower') : on('flower', 'bougain', 'bush', 'rail', 'hedge'),
    flat: on('hedge', 'bougain', 'flower', 'rail'),
    R0: low ? 12 : high ? 55 : 24, R1: low ? 45 : high ? 150 : 78, cell: low ? 128 : 192,
  };
}
