export type QualityName = 'low' | 'mid' | 'high';
export interface Quality {
  name: QualityName;
  maxDpr: number;
  shadows: boolean;
  shadowMap: number;
  shadowRange: number; // metres around the player
  grass: number; // 0..1 density
  grassRange: number;
  viewDist: number; // camera far / fog end
  vegRange: number; // full-detail vegetation distance
  fx: number; // particle count multiplier
  water: 'flat' | 'waves';
  charFull: number; // distance at which characters drop to cheap animation
}
export const QUALITY: Record<QualityName, Quality> = {
  low: { name: 'low', maxDpr: 1.25, shadows: false, shadowMap: 0, shadowRange: 0, grass: 0, grassRange: 0, viewDist: 230, vegRange: 45, fx: 0.5, water: 'flat', charFull: 30 },
  mid: { name: 'mid', maxDpr: 1.5, shadows: true, shadowMap: 1024, shadowRange: 45, grass: 0.45, grassRange: 38, viewDist: 320, vegRange: 80, fx: 0.8, water: 'waves', charFull: 60 },
  high: { name: 'high', maxDpr: 2, shadows: true, shadowMap: 2048, shadowRange: 75, grass: 1, grassRange: 60, viewDist: 460, vegRange: 130, fx: 1, water: 'waves', charFull: 100 },
};
export function guessQuality(): QualityName {
  const touch = matchMedia('(pointer: coarse)').matches;
  const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 4;
  if (touch) return mem <= 3 ? 'low' : 'mid';
  return (navigator.hardwareConcurrency ?? 4) >= 8 ? 'high' : 'mid';
}
