import { CAMPUS_PIECES } from './campus';
import { COURT_PIECES } from './court';
import { METRO_PIECES } from './metro';
import { MOTIJHEEL_PIECES } from './motijheel';
import { PALTAN_PIECES } from './paltan';
import { PARKS_PIECES } from './parks';
import { STREET_PIECES } from './street';
import type { Piece } from '../../structures/pieces';
export const cityPiece = (k: string): Piece | undefined => CAMPUS_PIECES[k] ?? COURT_PIECES[k] ?? METRO_PIECES[k] ?? MOTIJHEEL_PIECES[k] ?? PALTAN_PIECES[k] ?? PARKS_PIECES[k] ?? STREET_PIECES[k];
