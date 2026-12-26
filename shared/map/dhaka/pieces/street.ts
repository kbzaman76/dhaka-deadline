import type { Piece } from '../../structures/pieces';
import { FURNITURE } from './street-furniture';
import { STALLS } from './street-stalls';
import { VEHICLES } from './street-vehicles';
/** Extra props for the street files (same rules as structures/pieces.ts). Prefix every name with 'street-'. */
export const STREET_PIECES: Record<string, Piece> = { ...VEHICLES, ...STALLS, ...FURNITURE };
