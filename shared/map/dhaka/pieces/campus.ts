import type { Piece } from '../../structures/pieces';
import { FACE_PIECES } from './campus-faces';
import { FIGURE_PIECES } from './campus-figures';
import { THING_PIECES } from './campus-things';
/** Props drawn only at the campus landmarks (landmarks/campus.ts). Every name starts with 'campus-'. */
export const CAMPUS_PIECES: Record<string, Piece> = { ...FIGURE_PIECES, ...FACE_PIECES, ...THING_PIECES };
