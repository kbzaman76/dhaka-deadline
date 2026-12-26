/** Cloth, skin and faces of the fighters, drawn by the fragment shader so that a check, a print or an eyelash stays sharp close up and needs no texture. Numbers of the patterns: tools/char/kit.mjs. */

/**
 * Every pattern works in metres on the cloth: uv.x along the thread that runs round the body or along a scarf, uv.y the other way. px = size of a screen
 * pixel in metres; finer things fade to their mean colour, so nothing flickers at a distance.
 */
export const DYE_GLSL = /* glsl */ `
float hash(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float line(float x, float period, float width, float px) { // share of thread of a set of lines
  float d = abs(fract(x / period + 0.5) - 0.5) * period, v = clamp((width * 0.5 - d) / px + 0.5, 0.0, 1.0);
  return mix(v, width / period, smoothstep(0.3, 0.9, px / period));
}
float blob(float d, float px) { return clamp(0.5 - d / px, 0.0, 1.0); }
vec3 dyed(vec3 c, float pat, vec2 uv, vec3 alt, float px, float det) {
  vec3 o = c;
  if (pat < 2.5) { // lungi: broad dark bands with two pale threads beside them
    float u = line(uv.x, 0.078, 0.030, px), v = line(uv.y, 0.078, 0.030, px), a = max(line(uv.x - 0.021, 0.078, 0.0034, px), line(uv.x + 0.021, 0.078, 0.0034, px)), b = max(line(uv.y - 0.021, 0.078, 0.0034, px), line(uv.y + 0.021, 0.078, 0.0034, px));
    c *= (1.0 - 0.5 * u) * (1.0 - 0.5 * v); o = mix(c, alt * dot(c, vec3(1.6)) + alt * 0.35, 0.78 * max(max(a, b), 0.55 * max(line(uv.x + 0.039, 0.078, 0.005, px), line(uv.y + 0.039, 0.078, 0.005, px))));
  }
  else if (pat < 3.5) { // gamcha: small open check
    float u = line(uv.x, 0.021, 0.0095, px), v = line(uv.y, 0.021, 0.0095, px); o = mix(c, alt * 0.85, 0.42 * (u + v) + 0.12 * u * v);
  }
  else if (pat > 6.5 && pat < 7.5) { // printed flowers
    float s = 0.062, m = 0.0, n = 0.0; vec2 g = floor(uv / s);
    for (int i = 0; i < 4; i++) { vec2 k = g + vec2(float(i - (i / 2) * 2), float(i / 2)) - step(fract(uv / s), vec2(0.5)), j = vec2(hash(k), hash(k + 7.3)), p = uv - (k + 0.5 + (j - 0.5) * 0.5) * s; float r = length(p), t = atan(p.y, p.x) + j.x * 6.3; m = max(m, blob(r - 0.0185 * (0.62 + 0.38 * cos(t * 5.0)), px) * step(0.12, j.y)); n = max(n, blob(r - 0.0042, px)); vec2 q = p - 0.026 * vec2(cos(j.y * 6.3), sin(j.y * 6.3)); m = max(m, 0.6 * blob(length(q * vec2(1.0, 1.7)) - 0.0062, px)); }
    float f = smoothstep(0.35, 1.0, px / s); m = mix(m, 0.3, f); n = mix(n, 0.02, f); o = mix(mix(c, alt * (0.5 + dot(c, vec3(1.4))), m), c * 0.6, n);
  }
  else if (pat < 8.5) { // jamdani: rows of small woven diamonds
    vec2 s = vec2(0.058, 0.044), q = uv / s; q.x += 0.5 * mod(floor(q.y), 2.0); vec2 p = abs(fract(q) - 0.5) * s; float d = p.x * 0.75 + p.y, m = max(blob(d - 0.0082, px), blob(abs(d - 0.0125) - 0.0012, px)); m = max(m, blob(length(p - vec2(0.0165, 0.0)) - 0.0021, px));
    o = mix(c, alt * (0.35 + dot(c, vec3(0.4))), 0.9 * mix(m, 0.13, smoothstep(0.35, 1.0, px / 0.044)));
  }
  else if (pat < 11.5) { // loom: bands across
    float m = max(line(uv.y, 0.066, 0.012, px), 0.8 * max(line(uv.y - 0.012, 0.066, 0.003, px), line(uv.y + 0.012, 0.066, 0.003, px))); o = mix(c, alt, 0.9 * m);
  }
  else if (pat < 12.5) { // patchwork, stitched
    vec2 s = vec2(0.082, 0.071), q = uv / s; q.x += 0.37 * floor(q.y); vec2 k = floor(q), p = (0.5 - abs(fract(q) - 0.5)) * s; float h = hash(k), e = min(p.x, p.y), l = dot(c, vec3(0.75));
    vec3 a = h < 0.2 ? c : h < 0.38 ? alt : h < 0.54 ? vec3(0.03, 0.07, 0.19) : h < 0.7 ? vec3(0.42, 0.17, 0.02) : h < 0.85 ? vec3(0.03, 0.14, 0.08) : vec3(0.27, 0.035, 0.08);
    float w = fract(h * 7.0) > 0.5 ? line(uv.x + uv.y, 0.013, 0.004, px) : line(uv.x, 0.017, 0.006, px) * line(uv.y, 0.017, 0.006, px); a = mix(a, a * 0.4 + 0.25, 0.5 * w);
    float st = blob(abs(e - 0.006) - 0.0009, px) * step(0.45, fract((p.x < p.y ? uv.y : uv.x) / 0.011)); o = mix(a * (0.45 + l * 1.3), vec3(0.7, 0.62, 0.45), 0.8 * st * (1.0 - smoothstep(0.003, 0.008, px)));
  }
  else if (pat < 13.5) { // block print: staggered leaves
    vec2 s = vec2(0.046, 0.05), q = uv / s; q.x += 0.5 * mod(floor(q.y), 2.0); vec2 p = (fract(q) - 0.5) * s; float t = clamp((p.y + 0.005) / 0.019, 0.0, 1.0); p.x += 0.0065 * t * t; float d = p.y < -0.005 ? length(p + vec2(0.0, 0.005)) - 0.0078 : max(abs(p.x) - 0.0078 * (1.0 - t) * (1.0 + 0.6 * t), p.y - 0.0145);
    float m = blob(d, px) - 0.8 * blob(abs(length(p + vec2(0.0, 0.0045)) - 0.0040) - 0.0008, px); vec2 r = (fract(q + vec2(0.5, 0.5)) - 0.5) * s; m = max(m, blob(length(r) - 0.0022, px)); o = mix(c, alt * (0.4 + dot(c, vec3(0.7))), 0.88 * mix(m, 0.14, smoothstep(0.35, 1.0, px / 0.046)));
  }
  else if (pat < 14.5) { float a = hash(vec2(floor(uv.x / 0.0032), floor(uv.y / 0.08))), b = hash(vec2(floor(uv.y / 0.0032), floor(uv.x / 0.08) + 5.0)), f = 1.0 - smoothstep(0.001, 0.0034, px); o = mix(c * (1.0 + 0.16 * f * (a + b - 1.0)), alt, 0.10 * f * (step(0.9, a) + step(0.93, b))); } // handloom
  else if (pat < 19.5) { // border: gold lines and rows of temple spires
    float h = 0.017, y = fract(uv.y / h) * h, x = abs(fract(uv.x / 0.013) - 0.5) * 0.013, m = max(blob(x * 1.5 - (y - 0.004) * 0.75, px) * step(0.004, y), blob(abs(y - 0.0018) - 0.0011, px)); o = mix(c, alt, 0.88 * mix(m, 0.42, smoothstep(0.3, 0.9, px / h)));
  }
  else if (pat < 20.5) { float v = line(uv.y, 0.0115, 0.0024, px) * line(uv.x + 0.004 * mod(floor(uv.y / 0.0115 + 0.5), 2.0), 0.0105, 0.0062, px); o = mix(c, alt, 0.85 * v); } // running stitch
  return o;
}
/** The face in front view. x from the middle, y height in metres; f = brow, kohl, stubble, teep, years. Returns colour; shine is raised on eyes and lips. */
vec3 faceOn(vec3 c, vec3 r, vec3 n, vec3 lip, float code, float px, inout float rough) {
  float brow = mod(code, 4.0), lash = mod(floor(code / 4.0), 4.0), beard = mod(floor(code / 16.0), 4.0), teep = mod(floor(code / 64.0), 4.0), age = mod(floor(code / 256.0), 4.0), x = abs(r.x), y = r.y; vec3 ink = vec3(0.012, 0.008, 0.006), base = c;
  if (r.z > -0.045) return c;
  float front = smoothstep(-0.055, -0.095, r.z);
  if (beard > 0.5) { float a = smoothstep(1.655, 1.632, y + (x - 0.045) * -0.35) * smoothstep(1.555, 1.578, y) * smoothstep(0.0075, 0.012, length(vec2(max(x - 0.013, 0.0), (y - 1.6205) * 1.05))); a = max(a, smoothstep(0.036, 0.024, x) * smoothstep(1.6275, 1.631, y) * smoothstep(1.6405, 1.637, y)); c = mix(c, c * vec3(0.50, 0.50, 0.56), a * (0.16 + 0.17 * beard)); }
  c = mix(c, c * vec3(1.10, 0.90, 0.86), 0.55 * exp(-dot(vec2(x - 0.043, y - 1.660), vec2(x - 0.043, y - 1.660)) * 3800.0)); // cheeks
  c = mix(c, c * vec3(1.08, 0.88, 0.84), 0.5 * smoothstep(0.016, 0.006, x) * smoothstep(1.638, 1.645, y) * smoothstep(1.662, 1.650, y)); // tip of the nose
  c *= 1.0 - 0.6 * blob(length(vec2((x - 0.0075) * 0.8, (y - 1.6395) * 1.5)) - 0.0028, px + 0.0016) * step(n.y, 0.25); // nostrils
  // lips
  { float w = 0.0245, e = clamp(1.0 - x * x / (w * w), 0.0, 1.0), m = 1.6209 + 0.0016 * smoothstep(0.012, 0.025, x) - 0.0007 * exp(-x * x * 40000.0), t = m + 0.0076 * pow(e, 0.8) * (1.0 - 0.17 * exp(-x * x * 60000.0)), b = m - 0.0094 * pow(e, 0.62), in_ = smoothstep(b - 0.0012, b + 0.0012, y) * smoothstep(t + 0.0010, t - 0.0010, y) * step(x, w);
    c = mix(c, lip * (y > m ? 0.78 : 1.12), 0.78 * in_ * front); rough = mix(rough, 0.42, in_ * front); c *= 1.0 - 0.8 * blob(abs(y - m) - 0.00055, px + 0.0006) * smoothstep(0.0262, 0.022, x) * front; c *= 1.0 - 0.18 * exp(-pow((y - 1.6085) / 0.0026, 2.0)) * smoothstep(0.02, 0.008, x) * front; }
  // years: lines from nose to mouth, on the brow, beside the eyes
  if (age > 0.5) { float l = 1.0 - smoothstep(0.0, 0.0016, abs(x - mix(0.017, 0.031, smoothstep(1.650, 1.612, y)))) ; c *= 1.0 - 0.11 * age * l * smoothstep(1.606, 1.618, y) * smoothstep(1.654, 1.644, y); for (float i = 0.0; i < 2.0; i++) c *= 1.0 - 0.075 * age * (1.0 - smoothstep(0.0, 0.0015, abs(y - 1.7345 - i * 0.0105 - 4.0 * x * x * (i - 0.4)))) * smoothstep(0.046, 0.03, x); }
  // eyes
  { vec2 p = vec2(x - 0.0325, y - 1.6965); p.y -= p.x * 0.07; float big = lash > 0.5 ? 1.27 : 1.12, w = 0.0150 * big, q = p.x / w, e = clamp(1.0 - q * q, 0.0, 1.0), up = 0.0071 * big * pow(e, 0.72) + (lash > 0.5 ? 0.0004 : 0.0), lo = -0.0050 * big * pow(e, 0.85), side = r.x < 0.0 ? -1.0 : 1.0;
    c *= 1.0 - (0.16 + 0.05 * age) * exp(-pow((p.y + 0.0098) / 0.0042, 2.0)) * smoothstep(1.5, 0.6, abs(q)); c *= 1.0 - 0.30 * exp(-pow((p.y - up - 0.0036) / 0.0017, 2.0)) * smoothstep(1.35, 0.9, abs(q)); // hollow below, crease above
    float in_ = smoothstep(lo - 0.0004, lo + 0.0004, p.y) * smoothstep(up + 0.0004, up - 0.0004, p.y) * step(abs(q), 1.0) * front; vec2 i = p - vec2(0.0, 0.0008); float ir = length(i); vec3 eye = vec3(0.60, 0.56, 0.51) * (0.62 + 0.38 * smoothstep(0.0045, -0.001, p.y)) * (1.0 - 0.35 * smoothstep(0.5, 1.0, abs(q)));
    eye = mix(eye, mix(vec3(0.085, 0.035, 0.014), ink, smoothstep(0.0052, 0.0069, ir)), blob(ir - 0.0070, px)); eye = mix(eye, ink, blob(ir - 0.0030, px)); eye = mix(eye, vec3(0.9), blob(length(i - vec2(0.0021 * side, 0.0023)) - 0.0010, px)); c = mix(c, eye, in_); rough = mix(rough, 0.28, in_);
    float th = 0.0010 + 0.00055 * lash; float lid = blob(abs(p.y - up) - th, px) * smoothstep(1.12, 1.0, abs(q)) * smoothstep(-1.02, -0.7, q); lid = max(lid, (lash > 0.5 ? 0.45 + 0.18 * lash : 0.28) * blob(abs(p.y - lo) - (0.0005 + 0.0003 * lash), px) * smoothstep(1.05, 0.95, abs(q))); if (lash > 1.5) lid = max(lid, blob(abs(p.y - 0.0016 - (q - 1.0) * 0.005) - 0.0010 * (1.6 - q), px) * step(0.93, q) * step(q, 1.42)); c = mix(c, ink, 0.93 * lid * front); }
  // brows
  { float t = clamp((x - 0.0125) / 0.040, 0.0, 1.0), yc = 1.7098 + 0.0078 * sin(min(t * 1.25, 1.0) * 2.2) - 0.0028 * t * t, th = (lash > 0.5 ? 0.0017 : 0.0024) + 0.00072 * brow; th *= mix(1.0, 0.36, smoothstep(0.45, 1.0, t)) * smoothstep(-0.02, 0.10, (x - 0.0118) / 0.04); float hair = 0.80 + 0.20 * line(x * 1.4 - (y - yc) * 0.9, 0.0021, 0.0011, px); c = mix(c, vec3(0.017, 0.012, 0.010), hair * 0.9 * smoothstep(th + 0.0009, th - 0.0009, abs(y - yc)) * step(x, 0.0545) * smoothstep(0.0545, 0.050, x) * front); }
  if (teep > 0.5) { float d = length(vec2(r.x, y - 1.7175)); c = mix(c, teep < 1.5 ? vec3(0.42, 0.012, 0.02) : teep < 2.5 ? ink : vec3(0.02, 0.16, 0.10), blob(d - 0.0034, px) * front); }
  return c;
}
`;
