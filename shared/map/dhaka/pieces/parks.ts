import type { Piece } from '../../structures/pieces';
import { COMMON_PIECES } from './parks-common';
import { RAMNA_PIECES } from './parks-ramna';
import { UDYAN_PIECES } from './parks-udyan';
/** Extra props for the parks files (same rules as structures/pieces.ts). Every name starts with 'parks-'. */
export const PARKS_PIECES: Record<string, Piece> = { ...COMMON_PIECES, ...UDYAN_PIECES, ...RAMNA_PIECES };
