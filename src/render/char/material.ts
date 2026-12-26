/**
 * One material for every fighter. Vertex colours carry the outfit; per-character state (clock digits, clock colour, its light,
 * hit flash) travels in a spare matrix of the bone texture, so nothing is re-uploaded per draw and all fighters share a program.
 */
import * as THREE from 'three';
import { texture } from '../../assets';
import type { Quality } from '../../quality';
import { DIGIT_TEX, GLYPH_GLSL } from './digits';
import { DYE_GLSL } from './dyes';
import { charData, PARAMS } from './rig';

export const DETAIL_TEX = 'tex/char-detail.webp';
/** Slots of the parameter matrix, 16 floats: see lifeclock.ts, which fills them. */
export const P = { code: 0, width: 1, bright: 2, colon: 3, rgb: 4, glitch: 7, hurt: 8, light: 9, lx: 12 };

const VERT_PARS = /* glsl */ `
attribute vec4 aCol; attribute vec4 aMat; attribute float aU; attribute float aV; uniform vec3 uAlt[32];
varying vec3 vCol; varying vec4 vMat; varying vec3 vRest; varying vec3 vRestN; varying float vGlow; varying vec2 vCloth;
flat varying vec3 vKind; flat varying vec3 vAlt; flat varying vec4 vDigits; flat varying vec4 vClock; flat varying float vHurt; flat varying float vAway;
`;
/** vKind: pattern, whether the cloth has no thread of its own (then the place on the body serves), and the code of a face. */
const VERT_MAIN = /* glsl */ `#include <begin_vertex>
vCol = aCol.rgb; vRest = position * 2.048; vRestN = normal; float kP0 = floor(aMat.y * 25.5 + 0.5), kV = floor(aV * 127.0 + 0.5);
vMat = vec4(aMat.x, 0.0, kP0 > 24.5 ? 1.0 : kP0 > 23.5 ? 0.5 : 0.0, aMat.w); vKind = vec3(kP0, step(126.5, kV), floor(aU * 32767.0 + 0.5)); vAlt = uAlt[int(aMat.z * 31.875 + 0.5)];
vCloth = vec2(aU * 2.048, kV < -126.5 ? vRest.y : kV < -125.5 ? abs(vRest.x) : kV * 0.0016667);
mat4 kP = getBoneMatrix(${PARAMS}.0); vDigits = kP[0]; vClock = kP[1]; vHurt = kP[2].x;
vAway = smoothstep(9.0, 38.0, length(modelViewMatrix[3].xyz));
if (vMat.z > 0.25) transformed += normal * vAway * (vMat.z > 0.75 ? 0.012 : 0.02); // the clock's light swells a little far away
`;
/** The bracer lights the wearer: a small lamp at the ridge, per vertex. */
const VERT_GLOW = /* glsl */ `#include <skinning_vertex>
vGlow = 0.0;
if (kP[2].y > 0.0 && vMat.z < 0.25) { vec3 l = kP[3].xyz - transformed; float d2 = dot(l, l); vGlow = kP[2].y * max(0.0, dot(normalize(objectNormal), l) / sqrt(d2 + 1e-5) * 0.75 + 0.25) / (0.25 + d2 * 34.0) * (1.0 - smoothstep(0.16, 0.64, d2)); }
`;
const FRAG_PARS = /* glsl */ `
uniform sampler2D tDetail; uniform sampler2D tDigits;
varying vec3 vCol; varying vec4 vMat; varying vec3 vRest; varying vec3 vRestN; varying float vGlow; varying vec2 vCloth;
flat varying vec3 vKind; flat varying vec3 vAlt; flat varying vec4 vDigits; flat varying vec4 vClock; flat varying float vHurt; flat varying float vAway;
vec4 kDet; float kPat; float kWrinkle; float kRough;
${GLYPH_GLSL}
${DYE_GLSL}
vec3 clockFace(vec2 uv) {
  // the screen is 172 x 92 mm: figures 66 mm tall, squeezed a little when they would not fit
  vec2 p = vec2(uv.x * 2.6, (uv.y - 0.15) / 0.72);
  float w = vDigits.y, k = min(1.0, 2.5 / (w - 0.08)); p.x = (p.x - 1.3) / k + w * 0.5;
  float row = floor(p.y * 7.0), g = vClock.a; if (g > 0.0) p.x += (fract(sin(row * 78.2 + floor(g * 37.0) * 12.9) * 43758.5) - 0.5) * g * 0.9;
  float d = kText(tDigits, vDigits.x, p), a = clamp(fwidth(d) * 0.8, 0.02, 0.45), on = smoothstep(0.5 - a, 0.5 + a, d), halo = smoothstep(0.12, 0.5, d);
  float x = p.x - w + ${(0.74 * 2 + 0.36 / 2).toFixed(2)}; if (abs(x) < 0.17) { on *= vDigits.w; halo *= vDigits.w; }
  float line = 0.88 + 0.12 * step(0.4, fract(uv.y * 30.0)), edge = min(min(uv.x * 2.0, (1.0 - uv.x) * 2.0), min(uv.y, 1.0 - uv.y)), frame = smoothstep(0.075, 0.05, edge) * smoothstep(0.02, 0.035, edge);
  return (vClock.rgb * (0.02 + halo * halo * 0.16 + frame * 0.35) * line + vClock.rgb * on * 1.05) * vDigits.z;
}
`;
const FRAG_COLOR = /* glsl */ `#include <color_fragment>
{
  vec3 c = vCol * vCol; // stored as a square root for precision in the darks
  kPat = vKind.x; kWrinkle = 0.5; kDet = vec4(0.5); kRough = vMat.x; vec3 an = abs(vRestN);
  #ifdef CHAR_DETAIL
  float wz = an.z * an.z / (an.z * an.z + an.x * an.x + 0.02);
  vec2 u1 = vRest.xy + vRest.zz * vec2(0.31, 0.73), u2 = vRest.zy + vRest.xx * vec2(0.29, 0.71);
  kDet = mix(texture2D(tDetail, u2 * 2.6), texture2D(tDetail, u1 * 2.6), wz); kWrinkle = kDet.r;
  #endif
  vec2 uv = vKind.y < 0.5 ? vCloth : an.y > 0.72 && abs(vRest.x) > 0.13 ? vRest.xz : an.z > an.x ? vRest.xy : vRest.zy, fu = fwidth(vRest.xy) + fwidth(vRest.zz); float px = max(max(fu.x, fu.y), 1e-5), amt = vMat.w;
  if (kPat > 14.5 && kPat < 15.5) c = faceOn(c, vRest, vRestN, vAlt, vKind.z, px, kRough);
  else if (kPat > 1.5 && kPat < 3.5 || kPat > 6.5 && kPat < 14.5 || kPat > 18.5 && kPat < 20.5) c = dyed(c, kPat, uv, vAlt, px, kDet.r);
  else if (kPat > 5.5 && kPat < 6.5) { // cricket shirt: red flanks and cuffs, faint tiger stripes, 12 on the back for the twelfth man
    float x = abs(vRest.x), y = vRest.y, body = step(x, 0.215), l = clamp(c.g / 0.125, 0.25, 1.25), w = y + 0.05 * sin(x * 26.0) + 0.012 * sin(x * 71.0 + y * 40.0), tiger = smoothstep(0.30, 0.62, sin(w * 95.0) - 3.0 * abs(x - 0.13)) * body * smoothstep(1.40, 1.30, y);
    c *= 1.0 - 0.34 * tiger; float side = max(body * smoothstep(0.012 + px, 0.012 - px, abs(vRest.z + 0.050) - 0.020 * smoothstep(1.36, 0.95, y)) * step(0.3, an.x) * step(y, 1.37), smoothstep(-px, px, x - 0.293)), edge = smoothstep(px, -px, abs(x - 0.289) - 0.004); c = mix(c, vAlt * l, side); c = mix(c, vec3(0.75, 0.73, 0.66) * l, edge);
    float back = step(-0.02, vRest.z), h = back > 0.5 ? 0.185 : 0.052; vec2 p = back > 0.5 ? vec2(vRest.x + 0.111, y - 1.125) / h : vec2(-vRest.x - 0.085, y - 1.33) / h;
    float d = 0.0; vec2 dx = dFdx(p) * vec2(0.2578, 0.18333), dy = dFdy(p) * vec2(0.2578, 0.18333); if (an.z > 0.35 && body > 0.5 && p.y > -0.17 && p.y < 1.17) for (float i = 0.0; i < 2.0; i++) { float k = p.x - 0.29 - i * 0.62; if (abs(k) < 0.46) d = max(d, textureGrad(tDigits, vec2(((1.0 + i) * 64.0 + 32.0 + k * 66.0) / 256.0, 1.0 - (270.0 + clamp(12.0 + (1.0 - p.y) * 66.0, 1.0, 89.0)) / 360.0), dx, dy).r); }
    float a = clamp(fwidth(d) * 0.8, 0.03, 0.45); c = mix(c, vAlt * l * 0.8, smoothstep(0.34 - a, 0.34 + a, d)); c = mix(c, vec3(0.80, 0.78, 0.70) * l, smoothstep(0.5 - a, 0.5 + a, d));
  }
  else if (kPat > 20.5 && kPat < 21.5) { float d = abs(vRest.z + 0.062) - 0.011; c = mix(c, vAlt * (0.4 + 2.0 * c.g), 0.9 * smoothstep(px, -px, d) * step(0.4, an.x) * step(0.10, abs(vRest.x))); } // striped trouser seam
  else if (kPat > 17.5 && kPat < 18.5) { float r = length(vRest.xz - vec2(0.0, -0.052)), k = floor(r / 0.017), t = atan(vRest.x, vRest.z + 0.052) * floor(r / 0.017 + 1.0) * 3.0, f = 1.0 - smoothstep(0.004, 0.012, px); c *= 1.0 + f * (0.26 * sin(t + k * 3.14159) + 0.16 * (smoothstep(0.0, 0.22, fract(r / 0.017)) - 0.8)); c *= 0.9 + 0.2 * smoothstep(0.02, 0.0, abs(r - 0.225) - 0.012); } // bamboo
  #ifdef CHAR_DETAIL
  else if (kPat > 15.5 && kPat < 16.5) { float s = texture2D(tDetail, vec2(vCloth.x * 5.0, uv.y * 0.35 + uv.x * 0.1)).r; c *= 0.62 + 0.9 * smoothstep(0.25, 0.85, s) * amt; float gz = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))); kRough = mix(kRough, 1.0, smoothstep(0.3, 0.9, gz)); } // no white halo on black hair
  if (abs(kPat - 15.0) > 0.5 && abs(kPat - 16.0) > 0.5) c *= mix(1.0, 0.78 + 0.44 * kDet.r, amt);
  if (kPat > 0.5 && kPat < 3.5 || kPat > 4.5 && kPat < 14.5 || kPat > 18.5) c *= 1.0 + (kDet.b - 0.5) * 0.16 * amt * clamp(1.4 - px / 0.0016, 0.0, 1.0);
  if (kPat > 4.5 && kPat < 5.5) c = mix(c, c * 1.55 + 0.012, smoothstep(0.52, 0.8, kDet.r) * 0.6 * amt); // washed denim
  if (kPat > 3.5 && kPat < 4.5) c += c * smoothstep(0.55, 0.95, kDet.r) * 0.4 * amt; // scuffed leather
  #endif
  diffuseColor.rgb = c;
}
`;
const FRAG_NORMAL = /* glsl */ `#include <normal_fragment_maps>
#if defined( CHAR_DETAIL )
if (vMat.w > 0.3 && kPat > 0.5 && abs(kPat - 15.5) > 0.75) { // cloth folds from the wrinkle field, as a derivative bump
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
  float det = dot(sx, r1), px = length(sx) + length(sy), h = kWrinkle * 0.0075 * vMat.w * clamp(1.4 - px / 0.02, 0.0, 1.0) * smoothstep(0.0002, 0.0026, px);
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); normal = normalize(abs(det) * normal - g);
}
#endif
`;
const FRAG_EMIT = /* glsl */ `#include <emissivemap_fragment>
{
  if (vMat.z > 0.75) { diffuseColor.rgb = vec3(0.0); totalEmissiveRadiance = mix(clockFace(vCol.xy), vClock.rgb * vDigits.z * 1.1, vAway * 0.85); }
  else if (vMat.z > 0.25) { float e = 1.0 - abs(vCol.x * 2.0 - 1.0); diffuseColor.rgb = vec3(0.01); totalEmissiveRadiance = vClock.rgb * vDigits.z * (0.4 + 0.75 * e) * (1.0 - 0.4 * vAway); }
  else {
    // sky rim: keeps silhouettes readable against dark ground, warm flash when hit
    float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0), up = 0.5 + 0.5 * (normal.y * viewMatrix[1][1] + normal.z * viewMatrix[1][2]);
    totalEmissiveRadiance = (diffuseColor.rgb * 0.55 + 0.02) * vec3(0.72, 0.86, 1.0) * rim * up * 0.55;
    totalEmissiveRadiance += (diffuseColor.rgb + 0.03) * vClock.rgb * vGlow;
    totalEmissiveRadiance += vec3(1.0, 0.12, 0.05) * vHurt * (0.035 + 0.55 * rim);
  }
}
`;

const mats = new Map<string, THREE.Material>();
export function charMaterial(q: Quality): THREE.Material {
  const lite = q.name === 'low', key = lite ? 'low' : 'std';
  let m = mats.get(key);
  if (m) return m;
  const digits = texture(DIGIT_TEX), detail = texture(DETAIL_TEX);
  detail.wrapS = detail.wrapT = THREE.RepeatWrapping; detail.anisotropy = 2; detail.colorSpace = THREE.NoColorSpace; digits.colorSpace = THREE.NoColorSpace; digits.anisotropy = 4;
  m = lite ? new THREE.MeshLambertMaterial() : new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.side = THREE.DoubleSide; m.shadowSide = THREE.BackSide; // hems of a lungi or sari are open: one looks into them
  const alt = Array.from({ length: 32 }, (_, i) => charData().palette[i] ?? new THREE.Vector3());
  m.name = 'fighter'; m.defines = { ...(m.defines ?? {}), ...(lite ? {} : { CHAR_DETAIL: '' }) };
  m.customProgramCacheKey = () => 'kaal-char-' + key;
  m.onBeforeCompile = (s) => {
    s.uniforms.tDetail = { value: detail }; s.uniforms.tDigits = { value: digits }; s.uniforms.uAlt = { value: alt };
    s.vertexShader = s.vertexShader.replace('#include <skinning_pars_vertex>', '#include <skinning_pars_vertex>' + VERT_PARS).replace('#include <begin_vertex>', VERT_MAIN).replace('#include <skinning_vertex>', VERT_GLOW);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + FRAG_PARS).replace('#include <color_fragment>', FRAG_COLOR)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat.z > 0.75 ? 1.0 : clamp(kRough * (0.86 + 0.28 * kDet.r), 0.05, 1.0);')
      .replace('#include <normal_fragment_maps>', FRAG_NORMAL).replace('#include <emissivemap_fragment>', FRAG_EMIT);
  };
  mats.set(key, m);
  return m;
}

/** Skeleton whose matrices are written directly by the animator. */
export class FlatSkeleton extends THREE.Skeleton {
  dirty = true;
  /** Counts up while the character is not being drawn; the renderer resets it. */
  unseen = 0;
  constructor(count: number) {
    super([], []);
    const size = Math.max(4, Math.ceil(Math.sqrt(count * 4) / 4) * 4), buf = new Float32Array(size * size * 4);
    this.boneMatrices = buf;
    this.boneTexture = new THREE.DataTexture(buf, size, size, THREE.RGBAFormat, THREE.FloatType);
    this.boneTexture.needsUpdate = true;
  }
  override update(): void {
    this.unseen = 0;
    if (this.dirty) { this.dirty = false; this.boneTexture!.needsUpdate = true; }
  }
}
