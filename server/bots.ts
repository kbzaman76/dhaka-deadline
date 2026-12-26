import type { GameMap } from '../shared/map';
import type { BrainFactory } from './api';
import { BotBrain } from './ai/brain';
import { navFor } from './ai/nav';

/** Every fighter without a human gets one of these. */
export const createBrain: BrainFactory = (w, f, seed) => new BotBrain(w, f, seed);

/** Build the walkability data ahead of the first bot (about 0.15 s). Safe to call more than once. */
export const warmNav = (map: GameMap) => { navFor(map.col); };
