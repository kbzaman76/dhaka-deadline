/** Names and order of the facade tiles. Shared by the painter (tools/build-facades.ts) and the renderer; no three.js here. */

/** Upper floors ('blank' in the pick table means bare wall and has no tile), then rooms seen through openings, then things, then cut-outs (their mask is coverage). */
export const UP = [
  'win2', 'win3', 'shut', 'bath', 'bdoor', 'loggia', 'logwall', 'cage', 'ribbon', 'curtb', 'curtg', 'egg', 'fins', 'offwin', 'offac', 'jali',
  'veranda', 'louvre', 'glassv', 'constr', 'winraw', 'poster', 'show',
  'ioff', 'icorr', 'iroom', 'ishopa', 'ishopb', 'ishopc', 'ishopd', 'ishope', 'ibare',
  'ac',
  'cbars', 'cgrill', 'cwash', 'cwire', 'cplant', 'clat', 'crebar',
] as const;
/** Ground floors. */
export const GND = ['shgrey', 'shblue', 'shhalf', 'shopen', 'gate', 'gwall', 'steel', 'glassd', 'gwin', 'gver', 'shgrill', 'shpaper', 'shfood', 'shbill', 'gbill'] as const;
/** Tiling surfaces of our own sheet. */
export const MAT = ['grime', 'roof', 'mosaic', 'facing', 'plaster', 'concrete', 'brick', 'tin'] as const;
export type UpTile = (typeof UP)[number];
export type GndTile = (typeof GND)[number];
export const up = (n: UpTile) => UP.indexOf(n);
export const gnd = (n: GndTile) => GND.indexOf(n);
/** Columns of each sheet. */
export const SHEET = { up: 8, gnd: 5, mat: 4 } as const;
