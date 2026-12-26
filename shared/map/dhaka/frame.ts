/** The frame of the Dhaka map. x runs east, z runs south, metres. The plan is the real one at 0.4 scale; heights are full size. */
export const MAP_HX = 700;
export const MAP_HZ = 354;
export const PLAN_SCALE = 0.4;
/** Carriageway level. Water stands at 0 (WATER_Y), land and footpaths at STREET_Y + KERB. */
export const STREET_Y = 1.2;
export const KERB = 0.15;
/** Real-world metres east/south of 90.3885 E, 23.7425 N at the map centre. */
export const CENTRE_E = 1862;
export const CENTRE_S = 1100;
export const LON = (x: number) => 90.3885 + (x / PLAN_SCALE + CENTRE_E) / 101900;
export const LAT = (z: number) => 23.7425 - (z / PLAN_SCALE + CENTRE_S) / 110900;
