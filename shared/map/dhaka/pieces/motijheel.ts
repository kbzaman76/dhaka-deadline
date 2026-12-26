import type { Piece } from '../../structures/pieces';
import { THINGS } from './motijheel-things';
import { TOWERS } from './motijheel-towers';
/** Extra props for the motijheel files (same rules as structures/pieces.ts). Prefix every name with 'motijheel-'. */
export const MOTIJHEEL_PIECES: Record<string, Piece> = { ...TOWERS, ...THINGS };
