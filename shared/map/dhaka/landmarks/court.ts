import type { LandmarkDef } from '../types';
import { banglaPlaces } from './court-bangla';
import { highPlaces } from './court-high';
import { shilpaPlaces } from './court-shilpa';
/** High Court quarter, Three Leaders and Bangla Academy, Shilpakala, Matsya Bhaban, Kakrail. */
export const court: LandmarkDef[] = [...highPlaces, ...banglaPlaces, ...shilpaPlaces];
