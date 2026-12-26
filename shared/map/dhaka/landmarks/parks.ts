import type { LandmarkDef } from '../types';
import { ramnaPlaces } from './parks-ramna';
import { shishuPlaces } from './parks-shishu';
import { udyanPlaces } from './parks-udyan';
/** Suhrawardy Udyan, Ramna Park, Shishu Park, the tennis complex and Dhaka Club. */
export const parks: LandmarkDef[] = [...udyanPlaces, ...ramnaPlaces, ...shishuPlaces];
