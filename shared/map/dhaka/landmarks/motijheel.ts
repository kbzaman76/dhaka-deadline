import type { LandmarkDef } from '../types';
import { NORTH } from './motijheel-north';
import { OFFICES } from './motijheel-office';
import { SHAPLA } from './motijheel-shapla';
/** The east side: Shapla Chattar, the Motijheel and Dilkusha offices, Fakirapool, Arambagh, the Bangabhaban wall. */
export const motijheel: LandmarkDef[] = [...SHAPLA, ...OFFICES, ...NORTH];
