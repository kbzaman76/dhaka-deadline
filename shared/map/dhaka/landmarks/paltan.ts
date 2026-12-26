import type { LandmarkDef } from '../types';
import { baitul } from './paltan-mosque';
import { offices } from './paltan-offices';
import { town } from './paltan-town';
import { stadium } from './paltan-stadium';
export const paltan: LandmarkDef[] = [...baitul, ...stadium, ...offices, ...town];
