import type { LandmarkDef } from '../types';
import { artsGroup } from './campus-arts';
import { curzonGroup } from './campus-curzon';
import { hallsGroup } from './campus-halls';
import { kalaGroup } from './campus-kala';
import { minarGroup } from './campus-minar';
import { shahbaghGroup } from './campus-shahbagh';
import { tscGroup } from './campus-tsc';
/** West side: Dhaka University, Shahbagh and the Medical College. */
export const campus: LandmarkDef[] = [...tscGroup, ...curzonGroup, ...minarGroup, ...kalaGroup, ...artsGroup, ...shahbaghGroup, ...hallsGroup];
