/** The figures of the life clock, shared by the bracer on the arm and the projection above it: one distance field, one packing. */
export const DIGIT_TEX = 'tex/char-digits.webp';

const COLON = 10, PLUS = 11, MINUS = 12, END = 15;
/** Room each glyph takes, in digit heights. Must match kAdv below. */
const DIGIT_W = 0.74, COLON_W = 0.36, SIGN_W = 0.66;
/** Width of the last packed text, in digit heights. */
export let textWidth = 0;
/** m:ss (mm:ss from ten minutes) with an optional sign, packed four bits a glyph into one number a float holds exactly. Sets textWidth. */
export function packTime(seconds: number, sign: -1 | 0 | 1 = 0): number {
  const t = Math.min(5999, Math.max(0, Math.floor(seconds))), m = (t / 60) | 0, s = t % 60;
  let v = 0, k = 1; textWidth = COLON_W + 3 * DIGIT_W;
  if (sign) { v = sign > 0 ? PLUS : MINUS; k = 16; textWidth += SIGN_W; }
  if (m > 9) { v += ((m / 10) | 0) * k; k *= 16; textWidth += DIGIT_W; }
  v += (m % 10) * k + COLON * k * 16 + ((s / 10) | 0) * k * 256 + (s % 10) * k * 4096; k *= 65536;
  for (; k < 16777216; k *= 16) v += END * k;
  return v;
}

/** No figure at all. */
export const BLANK = 16777215;

/** kText: distance field (0.5 on the edge) of a packed text. p: x from its left end, y from the baseline, in digit heights. */
export const GLYPH_GLSL = /* glsl */ `
float kAdv(float g) { return g < 9.5 ? ${DIGIT_W} : g < 10.5 ? ${COLON_W} : ${SIGN_W}; }
float kText(sampler2D tex, float code, vec2 p) {
  p.x -= (p.y - 0.5) * 0.1; // a slight slant
  vec2 dx = dFdx(p) * vec2(0.2578, 0.18333), dy = dFdy(p) * vec2(0.2578, 0.18333); float x = 0.0, best = 0.0;
  if (p.y < -0.18 || p.y > 1.18) return 0.0;
  for (int i = 0; i < 6; i++) {
    float g = mod(floor(code * exp2(-4.0 * float(i)) + 0.0001), 16.0); if (g > 14.5) break;
    float w = kAdv(g), c = p.x - x - w * 0.5; x += w;
    if (abs(c) < 0.47) {
      vec2 px = vec2(32.0 + c * 66.0, clamp(12.0 + (1.0 - p.y) * 66.0, 1.0, 89.0));
      best = max(best, textureGrad(tex, vec2((mod(g, 4.0) * 64.0 + px.x) / 256.0, 1.0 - (floor(g * 0.25) * 90.0 + px.y) / 360.0), dx, dy).r);
    }
  }
  return best;
}
`;
