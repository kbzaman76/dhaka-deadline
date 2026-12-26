/** Cloth, skin and bones of the people of Dhaka on the graphics card: clips come from a texture of matrices, colours and patterns from a row per person. */
import * as THREE from 'three';
import { texture } from '../../assets';
import type { Quality } from '../../quality';
import { DETAIL_TEX } from '../char/material';
import { ROW } from './people-data';
import { FIXED, NB, SLOT } from './people-rig';

export interface PeopleUniforms { tPose: { value: THREE.Texture }; /** 3 texels a person: old clip, clip, wear */ tState: { value: THREE.Texture }; tWear: { value: THREE.Texture } }
const VERT_PARS = /* glsl */ `
#ifdef USE_BATCHING
uniform highp sampler2D tPose; uniform highp sampler2D tState;
attribute vec4 aC; attribute vec4 aJ; attribute vec4 aW;
vec4 kR0 = vec4(0.0), kR1 = vec4(0.0), kR2 = vec4(0.0); int kId; bool kGone;
void kAdd(float frame, float share) {
  int f = int(frame); ivec2 o = ivec2((f % ${ROW}) * ${NB * 3}, f / ${ROW});
  for (int k = 0; k < 4; k++) { float w = aW[k] * share; if (w > 0.004) { ivec2 p = o + ivec2(int(aJ[k] + 0.5) * 3, 0); kR0 += texelFetch(tPose, p, 0) * w; kR1 += texelFetch(tPose, p + ivec2(1, 0), 0) * w; kR2 += texelFetch(tPose, p + ivec2(2, 0), 0) * w; } }
}
/** state: frame a, frame b, way between them, share. */
void kClip(vec4 s, float share, bool fine) { if (fine) { kAdd(s.x, share * (1.0 - s.z)); kAdd(s.y, share * s.z); } else kAdd(s.z < 0.5 ? s.x : s.y, share); }
#endif
`;
const VERT_BONES = /* glsl */ `#include <batching_vertex>
#ifdef USE_BATCHING
kId = int(getIndirectIndex(gl_DrawID) + 0.5);
vec4 kA = texelFetch(tState, ivec2(0, kId), 0), kB = texelFetch(tState, ivec2(1, kId), 0), kW = texelFetch(tState, ivec2(2, kId), 0);
int kExtra = int(aC.x + 0.5) >> 4; kGone = kExtra > 0 && ((int(kW.x + 0.5) >> kExtra) & 1) == 0;
if (!kGone) { bool fine = kW.y > 0.5; if (kA.w > 0.003) kClip(kA, kA.w, fine); kClip(kB, 1.0 - kA.w, fine); }
#endif
`;
const PLACE = /* glsl */ `#include <begin_vertex>
#ifdef USE_BATCHING
{ vec4 q = vec4(position, 1.0); transformed = kGone ? vec3(0.0, 0.9, 0.0) : vec3(dot(kR0, q), dot(kR1, q), dot(kR2, q)); }
#endif
`;
const VERT_COLOR = /* glsl */ `
#ifdef USE_BATCHING
{
  int slot = int(aC.x + 0.5) & 15; vRest = position; vRestN = normal; vShade = aC.y / 254.0; vSeen = vec2(kB.w, kW.z);
  if (slot < 8) { vec4 c = texelFetch(tWear, ivec2(slot, kId), 0); vCol = c.rgb; float m = floor(c.a + 0.5); vKind = vec3(mod(m, 16.0), slot == ${SLOT.top} ? floor(m / 16.0) : 0.0, float(slot)); }
  else { vCol = uFixed[slot - 8]; vKind = vec3(0.0, 0.0, float(slot)); }
  vAlt = texelFetch(tWear, ivec2(slot == ${SLOT.top} ? 8 : 9, kId), 0).rgb;
}
#endif
#include <begin_vertex>`;
const VARY = /* glsl */ `
flat varying vec3 vCol; flat varying vec3 vAlt; /** pattern, cut, slot */ flat varying vec3 vKind; flat varying vec2 vSeen; varying vec3 vRest; varying vec3 vRestN; varying float vShade;
`;
const FRAG_PARS = VARY + /* glsl */ `
uniform sampler2D tDetail; float kFold = 0.5; float kCloth = 0.0;
float kBand(float x, float half_, float px) { return 1.0 - smoothstep(half_ - px, half_ + px, abs(x)); }
/** Thread patterns fade into their mean where they get finer than a pixel. */
vec3 kPattern(vec3 c, vec3 alt, float kind, vec2 q) {
  if (kind < 0.5) return c;
  if (kind < 1.5) { vec2 u = q / 0.034; float w = fwidth(u.x); return mix(c, alt, 0.75 * mix(kBand(fract(u.x) - 0.5, 0.11, w * 0.5 + 0.01), 0.22, smoothstep(0.4, 1.1, w))); }
  if (kind < 2.5) { vec2 u = q / 0.052, w = fwidth(u), f = abs(fract(u) - 0.5); vec2 b = vec2(kBand(f.x, 0.16, w.x * 0.5 + 0.01), kBand(f.y, 0.16, w.y * 0.5 + 0.01)), t = vec2(kBand(f.x - 0.36, 0.03, w.x * 0.5 + 0.01), kBand(f.y - 0.36, 0.03, w.y * 0.5 + 0.01)); float far = smoothstep(0.4, 1.0, max(w.x, w.y)); c = mix(c, alt, mix((b.x + b.y) * 0.4, 0.26, far)); return mix(c, vec3(0.6), 0.45 * max(t.x, t.y) * (1.0 - far)); }
  if (kind < 3.5) { vec2 u = q / 0.105, w = fwidth(u), f = abs(fract(u) - 0.5); vec2 b = vec2(kBand(f.x, 0.05, w.x * 0.5 + 0.008), kBand(f.y, 0.05, w.y * 0.5 + 0.008)), t = vec2(kBand(f.x - 0.2, 0.022, w.x * 0.5 + 0.008), kBand(f.y - 0.2, 0.022, w.y * 0.5 + 0.008)); float far = smoothstep(0.4, 1.0, max(w.x, w.y)); c *= 0.8 + 0.3 * step(0.25, f.x); return mix(c, alt, mix(clamp((b.x + b.y) * 0.5 + (t.x + t.y) * 0.32, 0.0, 0.8), 0.16, far)); }
  if (kind < 4.5) { vec2 u = q / 0.062, w = fwidth(u), f = abs(fract(u) - 0.5); vec2 b = vec2(kBand(f.x, 0.17, w.x * 0.5 + 0.01), kBand(f.y, 0.17, w.y * 0.5 + 0.01)), t = vec2(kBand(f.x - 0.33, 0.03, w.x * 0.5 + 0.01), kBand(f.y - 0.33, 0.03, w.y * 0.5 + 0.01)); float far = smoothstep(0.4, 1.0, max(w.x, w.y)); c = mix(c, alt, mix((b.x + b.y) * 0.48, 0.33, far)); return mix(c, vec3(0.02, 0.10, 0.045), 0.6 * max(t.x, t.y) * (1.0 - far)); }
  if (kind < 5.5) { vec2 u = q / 0.075; u.x += 0.5 * mod(floor(u.y), 2.0); float w = length(fwidth(u)); vec2 f = fract(u) - 0.5; float a = atan(f.y, f.x), r = length(f), p = 1.0 - smoothstep(-0.03 - w, 0.03 + w, r - 0.23 - 0.07 * cos(a * 5.0)); p -= 0.7 * (1.0 - smoothstep(0.06, 0.09 + w, r)); return mix(c, alt, 0.85 * mix(p, 0.2, smoothstep(0.35, 0.9, w))); }
  if (kind < 6.5) { float u = q.y / 0.013, w = fwidth(u); return c * mix(0.82 + 0.36 * abs(fract(u) - 0.5) * 2.0, 1.0, smoothstep(0.4, 1.0, w)); }
  vec2 u = q / 0.055; u.x += 0.5 * mod(floor(u.y), 2.0); float w = length(fwidth(u)); vec2 f = abs(fract(u) - 0.5); return mix(c, alt, 0.8 * mix(1.0 - smoothstep(0.13 - w * 0.6, 0.15 + w * 0.6, f.x + f.y * 1.4), 0.08, smoothstep(0.4, 1.0, w)));
}
`;
const FRAG_COLOR = /* glsl */ `#include <color_fragment>
{
  if (vSeen.x < 0.996) { float n = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))); if (n >= vSeen.x) discard; }
  vec3 c = vCol; float slot = vKind.z, side = abs(vRest.x); bool cloth = slot > 1.5 && slot < 4.5 || slot > 6.5 && slot < 7.5;
  // cloth metres: round the body for trunk and skirts, along the arm for sleeves
  vec3 an = abs(vRestN); vec2 q = side > 0.2 && vRest.y > 1.2 ? vec2(vRest.z + vRest.y, vRest.x) : vRest.y > 1.04 && slot < 2.5 ? vec2(an.z + an.y * 0.7 > an.x ? vRest.x : vRest.z, vRest.y) : vec2(atan(vRest.x, -vRest.z - 0.05) * 0.165, vRest.y);
  if (cloth) { c = kPattern(c, vAlt, vKind.x, q); kCloth = 1.0; }
  #ifdef PEOPLE_DETAIL
  float wz = an.z * an.z / (an.z * an.z + an.x * an.x + 0.02); vec4 d = mix(texture2D(tDetail, (vRest.zy + vRest.xx * vec2(0.29, 0.71)) * 2.6 + vSeen.y), texture2D(tDetail, (vRest.xy + vRest.zz * vec2(0.31, 0.73)) * 2.6 + vSeen.y), wz);
  if (cloth) { kFold = d.r; c *= 0.88 + 0.24 * d.r; }
  if (vRestN.z < -0.35 && side < 0.2) { // buttons, seam, pocket
    float px = length(fwidth(vRest.xy)), near = 1.0 - smoothstep(0.002, 0.007, px);
    if (vKind.y > 0.5 && vKind.y < 1.5) { c *= 1.0 - near * (0.3 * kBand(vRest.x - 0.014, 0.0012, px) + 0.16 * kBand(vRest.x + 0.014, 0.001, px)); vec2 b = vec2(vRest.x, mod(vRest.y - 0.02, 0.085) - 0.0425); c = mix(c, vec3(0.5, 0.48, 0.42), near * (1.0 - smoothstep(0.0045, 0.0045 + px, length(b))) * step(0.9, vRest.y)); vec2 p = vec2(vRest.x + 0.083, vRest.y - 1.315), h = vec2(0.043, 0.05); vec2 e = abs(p) - h; float o = max(e.x, e.y); c *= 1.0 - near * 0.3 * kBand(o, 0.0014, px) - near * 0.2 * kBand(p.y - 0.036, 0.0012, px) * step(o, 0.0); }
    if (vKind.y > 1.5) { float in_ = kBand(vRest.x, 0.017, px) * step(1.17, vRest.y); c = mix(c, vAlt * (0.85 + 0.3 * step(0.5, fract(vRest.y / 0.018))), near * in_ * 0.75); c *= 1.0 - near * 0.3 * kBand(abs(vRest.x) - 0.018, 0.0012, px) * step(1.17, vRest.y); }
  }
  if (slot < 0.5) c *= 0.94 + 0.12 * d.r;
  #endif
  diffuseColor.rgb = c * (0.42 + 0.58 * vShade);
}
`;
const FRAG_NORMAL = /* glsl */ `#include <normal_fragment_maps>
#ifdef PEOPLE_DETAIL
if (kCloth > 0.5) { // folds, as a bump from derivatives; the same field as on the fighters
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1), px = length(sx) + length(sy), h = kFold * 0.0055 * clamp(1.4 - px / 0.02, 0.0, 1.0);
  vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); normal = normalize(abs(det) * normal - g);
}
#endif
`;
const FRAG_EMIT = /* glsl */ `#include <emissivemap_fragment>
{ float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0), up = 0.5 + 0.5 * (normal.y * viewMatrix[1][1] + normal.z * viewMatrix[1][2]); totalEmissiveRadiance = (diffuseColor.rgb * 0.5 + 0.015) * vec3(0.72, 0.86, 1.0) * rim * up * 0.45 * vShade; }
`;

export function peopleMaterial(q: Quality, u: PeopleUniforms): THREE.Material {
  const lite = q.name === 'low', m = lite ? new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ roughness: 0.86, metalness: 0, side: THREE.DoubleSide }), detail = texture(DETAIL_TEX);
  detail.wrapS = detail.wrapT = THREE.RepeatWrapping; detail.anisotropy = 2; detail.colorSpace = THREE.NoColorSpace; m.name = 'people'; m.defines = { ...(m.defines ?? {}), ...(lite ? {} : { PEOPLE_DETAIL: '' }) }; m.customProgramCacheKey = () => 'dhaka-people-' + (lite ? 'low' : 'std');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, { tDetail: { value: detail }, uFixed: { value: FIXED.map((c) => new THREE.Vector3(...c)) } });
    s.vertexShader = s.vertexShader.replace('#include <batching_pars_vertex>', '#include <batching_pars_vertex>' + VARY + 'uniform highp sampler2D tWear; uniform vec3 uFixed[8];' + VERT_PARS).replace('#include <batching_vertex>', VERT_BONES)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n#ifdef USE_BATCHING\nobjectNormal = kGone ? vec3(0.0, 1.0, 0.0) : vec3(dot(kR0.xyz, objectNormal), dot(kR1.xyz, objectNormal), dot(kR2.xyz, objectNormal));\n#endif\n').replace('#include <begin_vertex>', VERT_COLOR).replace('#include <begin_vertex>', PLACE);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + FRAG_PARS).replace('#include <color_fragment>', FRAG_COLOR).replace('#include <normal_fragment_maps>', FRAG_NORMAL).replace('#include <emissivemap_fragment>', FRAG_EMIT);
  };
  return m;
}
/** The same bones for the shadow map. */
export function peopleDepth(u: PeopleUniforms): THREE.Material {
  const m = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'dhaka-people-depth';
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, { tPose: u.tPose, tState: u.tState }); s.vertexShader = s.vertexShader.replace('#include <batching_pars_vertex>', '#include <batching_pars_vertex>' + VERT_PARS).replace('#include <batching_vertex>', VERT_BONES).replace('#include <begin_vertex>', PLACE); };
  return m;
}
/** Soft dark spot under the feet where there is no real shadow. */
export function blobMaterial(): THREE.Material {
  const m = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.customProgramCacheKey = () => 'dhaka-people-blob';
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = position.xz * 2.0;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a = 0.5 * pow(clamp(1.0 - dot(vQ, vQ), 0.0, 1.0), 1.5);'); };
  return m;
}
