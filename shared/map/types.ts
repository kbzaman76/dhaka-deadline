import type { Surface } from '../colliders';

/** Look of a structure part. The renderer maps each to a texture/colour; the collider surface comes from MAT_SURF. */
export type Mat =
  | 'brick' | 'brickDark' | 'plasterCream' | 'plasterBlue' | 'plasterPink' | 'plasterGreen' | 'plasterWhite'
  | 'concrete' | 'concreteDark' | 'tinRust' | 'tinBlue' | 'tinGrey' | 'tinGreen' | 'wood' | 'woodDark' | 'bamboo'
  | 'metal' | 'metalRust' | 'hullRust' | 'hullRed' | 'hullBlack' | 'paintYellow' | 'paintRed' | 'paintBlue' | 'paintGreen'
  | 'clothRed' | 'clothBlue' | 'clothYellow' | 'clothGreen' | 'thatch' | 'asphalt' | 'glass' | 'tile' | 'sandbag' | 'signage';

export const MAT_SURF: Record<Mat, Surface> = {
  brick: 'brick', brickDark: 'brick', plasterCream: 'concrete', plasterBlue: 'concrete', plasterPink: 'concrete', plasterGreen: 'concrete', plasterWhite: 'concrete',
  concrete: 'concrete', concreteDark: 'concrete', tinRust: 'metal', tinBlue: 'metal', tinGrey: 'metal', tinGreen: 'metal', wood: 'wood', woodDark: 'wood', bamboo: 'wood',
  metal: 'metal', metalRust: 'metal', hullRust: 'metal', hullRed: 'metal', hullBlack: 'metal', paintYellow: 'metal', paintRed: 'metal', paintBlue: 'metal', paintGreen: 'metal',
  clothRed: 'wood', clothBlue: 'wood', clothYellow: 'wood', clothGreen: 'wood', thatch: 'wood', asphalt: 'road', glass: 'metal', tile: 'concrete', sandbag: 'sand', signage: 'metal',
};

/** One primitive of a structure, in world space. Same shape/rotation rules as Collider. */
export interface Part {
  /** box, cyl, ramp: see Collider. prism: gable roof, ridge along local X. cone: upright cone. Prism and cone never collide by themselves. */
  t: 'box' | 'ramp' | 'cyl' | 'prism' | 'cone';
  x: number; y: number; z: number;
  hx: number; hy: number; hz: number;
  rot: number;
  mat: Mat;
  /** false = decoration only. Default true for box/ramp/cyl. */
  solid?: boolean;
  /** Blocks walking, not bullets or sight. */
  soft?: boolean;
  /** Optional tilt around local X and Z (visual only; the collider stays upright, so use it on decoration). */
  tx?: number; tz?: number;
  /** Text painted on a 'signage' part (+Z face). */
  text?: string;
  /** Per-part colour multiplier, 1 = untouched. */
  tint?: number;
}

export type VegKind = 'palm' | 'banyan' | 'mango' | 'bamboo' | 'teaTree' | 'bush' | 'rockS' | 'rockL' | 'betel' | CityVegKind;
/** Only on the city map, see dhaka/trees.ts. */
export type CityVegKind = 'rain' | 'krishna' | 'debdaru' | 'mahogany' | 'hedge' | 'bougain' | 'flower' | 'rail' | 'median';
export interface Veg { k: VegKind; x: number; y: number; z: number; rot: number; s: number }

export interface LootSpot { x: number; y: number; z: number; tier: 1 | 2 | 3; area: string }

export interface StructureData {
  parts: Part[];
  loot: LootSpot[];
  /** Footprints that vegetation must stay out of. */
  keepOut: { x: number; z: number; r: number }[];
}
