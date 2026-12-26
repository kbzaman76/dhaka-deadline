/**
 * The time booths of the city (map.city.booths): a dark steel kiosk with a lit palm plate at hand height, a small screen above it and the
 * name on all four sides of the head, and a mast with a lit cube that shows the sign above cars and people. Three draw calls for
 * all of them: bodies, lit faces, and the light column over the nearest ones: faint as long as there is time, bright when it runs out.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BOOTH, BOOTH_BELOW, BOOTH_CALL, BOOTH_GIVES, type Booth } from '../../shared/booths';
import type { V3 } from '../contracts';
import type { Quality } from '../quality';
import './look';

export interface BoothsApi {
  /** clock = seconds left (Infinity while not playing), got = seconds a booth has given in this life, hand = the booth he touches, k = 0..1 how far it is. */
  update(dt: number, cam: V3, clock: number, got: ReadonlyMap<number, number>, hand: number, k: number): void;
  dispose(): void;
}
const S = 512, GREEN = '#39ff88';
/** Atlas rectangles in pixels: x, y, w, h. */
const R = { name: [0, 0, 512, 128], screen: [0, 128, 336, 190], plate: [336, 128, 176, 190], icon: [0, 318, 128, 128], strip: [140, 330, 16, 16] } as const;

function hand(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
  g.lineCap = 'round'; g.lineJoin = 'round';
  const l = (ax: number, ay: number, bx: number, by: number, w: number) => { g.lineWidth = w * s; g.beginPath(); g.moveTo(x + ax * s, y + ay * s); g.lineTo(x + bx * s, y + by * s); g.stroke(); };
  l(-0.2, 0.0, -0.27, -0.33, 0.115); l(-0.06, -0.06, -0.09, -0.46, 0.12); l(0.08, -0.05, 0.1, -0.44, 0.12); l(0.21, 0.02, 0.27, -0.29, 0.105); // fingers
  l(-0.2, 0.22, -0.41, 0.0, 0.125); // thumb
  g.beginPath(); g.roundRect(x - 0.265 * s, y - 0.06 * s, 0.54 * s, 0.5 * s, 0.17 * s); g.fill();
}
function paint(c: HTMLCanvasElement) {
  const g = c.getContext('2d')!, bn = (px: number, w = 700) => `${w} ${px}px "Deadline Bangla", "Hind Siliguri", "Nirmala UI", "Noto Sans Bengali", sans-serif`;
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.textAlign = 'center'; g.textBaseline = 'middle';
  const clock = (x: number, y: number, r: number, w: number) => { g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, r, 0, 7); g.moveTo(x, y - r * 0.55); g.lineTo(x, y); g.lineTo(x + r * 0.42, y + r * 0.26); g.stroke(); };
  { const [x, y, w, h] = R.name; g.fillStyle = '#04150d'; g.fillRect(x, y, w, h); g.fillStyle = g.strokeStyle = GREEN; g.fillRect(x, y + h - 9, w, 9); clock(x + 74, y + 60, 33, 9); g.font = bn(74); g.fillText('টাইম বুথ', x + 306, y + 68); }
  { const [x, y, w, h] = R.screen; const a = g.createLinearGradient(0, y, 0, y + h); a.addColorStop(0, '#052417'); a.addColorStop(1, '#020c08'); g.fillStyle = a; g.fillRect(x, y, w, h);
    g.fillStyle = GREEN; g.font = '800 92px "Saira Variable", "Nirmala UI", sans-serif'; g.fillText(`+${Math.floor(BOOTH_GIVES / 60)}:${String(BOOTH_GIVES % 60).padStart(2, '0')}`, x + w / 2, y + 68);
    g.fillStyle = '#c9ffe0'; g.font = bn(29, 600); g.fillText('সময় ১ মিনিটের কম হলে', x + w / 2, y + 134); g.fillStyle = '#0f5a38'; g.fillRect(x + 28, y + 162, w - 56, 10); }
  { const [x, y, w, h] = R.plate; g.fillStyle = '#04170f'; g.fillRect(x, y, w, h); const a = g.createRadialGradient(x + w / 2, y + h / 2, 10, x + w / 2, y + h / 2, 110); a.addColorStop(0, '#0f7a49'); a.addColorStop(1, '#04170f'); g.fillStyle = a; g.fillRect(x, y, w, h);
    g.strokeStyle = GREEN; g.lineWidth = 6; g.beginPath(); g.roundRect(x + 8, y + 8, w - 16, h - 16, 16); g.stroke(); g.fillStyle = g.strokeStyle = '#b6ffd6'; hand(g, x + w / 2, y + h / 2 + 4, 150); }
  { const [x, y, w, h] = R.icon; g.fillStyle = '#04150d'; g.fillRect(x, y, w, h); g.strokeStyle = GREEN; clock(x + 56, y + 70, 36, 10); g.lineWidth = 10; g.beginPath(); g.moveTo(x + 102, y + 14); g.lineTo(x + 102, y + 50); g.moveTo(x + 84, y + 32); g.lineTo(x + 120, y + 32); g.stroke(); }
  { const [x, y, w, h] = R.strip; g.fillStyle = GREEN; g.fillRect(x - 6, y - 6, w + 12, h + 12); }
}

function body(): THREE.BufferGeometry {
  const list: THREE.BufferGeometry[] = [], col = new THREE.Color();
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, hex: number, tilt = 0) => {
    const g = new THREE.BoxGeometry(w, h, d); g.deleteAttribute('uv'); if (tilt) g.rotateX(tilt); g.translate(x, y, z);
    const n = g.attributes.position.count, c = new Float32Array(n * 3); col.setHex(hex);
    for (let i = 0; i < n; i++) { const k = 0.55 + 0.45 * Math.min(1, g.attributes.position.getY(i) / 0.5); c[i * 3] = col.r * k; c[i * 3 + 1] = col.g * k; c[i * 3 + 2] = col.b * k; } // dirt toward the ground
    g.setAttribute('color', new THREE.BufferAttribute(c, 3)); list.push(g);
  };
  const DARK = 0x1d2427, STEEL = 0x5c686c, EDGE = 0x8d999c, BASE = 0x6d6c67;
  box(0, 0.05, 0, 1.08, 0.1, 0.84, BASE);
  box(0, 1.08, 0.21, 0.84, 1.98, 0.34, DARK);
  for (const s of [-1, 1]) { box(s * 0.46, 1.08, 0.12, 0.08, 1.98, 0.54, STEEL); box(s * 0.46, 1.08, -0.16, 0.09, 1.98, 0.025, EDGE); }
  box(0, 0.55, -0.09, 0.58, 0.9, 0.3, STEEL); box(0, 0.6, -0.245, 0.44, 0.62, 0.02, DARK); // console, service door
  box(0, 1.09, -0.17, 0.7, 0.07, 0.42, EDGE, -0.42); box(0, 1.105, -0.175, 0.62, 0.07, 0.36, DARK, -0.42);
  box(0, 1.62, 0.035, 0.74, 0.46, 0.03, EDGE); // frame of the screen
  box(0, 2.24, 0.0, 1.06, 0.33, 0.66, DARK); box(0, 2.42, 0.0, 1.14, 0.05, 0.76, EDGE); box(0, 2.06, 0.0, 1.1, 0.035, 0.7, EDGE);
  box(0, 3.0, 0.24, 0.1, 1.14, 0.1, STEEL); box(0, 3.55, 0.24, 0.8, 0.06, 0.8, EDGE); box(0, 4.27, 0.24, 0.8, 0.06, 0.8, EDGE); box(0, 3.91, 0.24, 0.68, 0.68, 0.68, DARK); // mast and cube
  return mergeGeometries(list)!;
}
/** Lit faces. aFace: 0 names and strips, 1 the screen, 2 the palm plate. */
function lit(): THREE.BufferGeometry {
  const p: number[] = [], uv: number[] = [], f: number[] = [], l: number[] = [], ix: number[] = [];
  const quad = (r: readonly [number, number, number, number], face: number, w: number, h: number, m: THREE.Matrix4) => {
    const i = p.length / 3, v = new THREE.Vector3();
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { v.set((a - 0.5) * w, (b - 0.5) * h, 0).applyMatrix4(m); p.push(v.x, v.y, v.z); uv.push((r[0] + a * r[2]) / S, 1 - (r[1] + (1 - b) * r[3]) / S); f.push(face); l.push(a, b); }
    ix.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  const at = (x: number, y: number, z: number, ry = 0, rx = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y, z);
  quad(R.name, 0, 1.0, 0.25, at(0, 2.24, -0.334, Math.PI)); quad(R.name, 0, 1.0, 0.25, at(0, 2.24, 0.334));
  quad(R.icon, 0, 0.27, 0.27, at(0.534, 2.24, 0, Math.PI / 2)); quad(R.icon, 0, 0.27, 0.27, at(-0.534, 2.24, 0, -Math.PI / 2));
  for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2; quad(R.icon, 0, 0.66, 0.64, at(Math.sin(a) * 0.35, 3.91, 0.24 + Math.cos(a) * 0.35, a)); }
  quad(R.screen, 1, 0.68, 0.4, at(0, 1.62, 0.017, Math.PI));
  quad(R.plate, 2, 0.32, 0.34, at(0, 1.1405, -0.191, Math.PI, -Math.PI / 2 + 0.42));
  for (const s of [-1, 1]) quad(R.strip, 0, 0.022, 1.78, at(s * 0.46, 1.1, -0.175, Math.PI));
  quad(R.strip, 0, 0.7, 0.05, at(0, 2.035, -0.2, Math.PI, Math.PI / 2)); // lamp over the plate
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aFace', new THREE.Float32BufferAttribute(f, 1)); g.setAttribute('aAt', new THREE.Float32BufferAttribute(l, 2)); g.setIndex(ix); return g;
}

export function createBooths(scene: THREE.Scene, booths: readonly Booth[], q: Quality): BoothsApi {
  const n = Math.max(1, booths.length), group = new THREE.Group(); group.name = 'booths';
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = S; paint(canvas);
  const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  Promise.all([document.fonts.load('700 74px "Deadline Bangla"', 'টাইম বুথ'), document.fonts.load('800 92px "Saira Variable"', '+1:30')]).catch(() => []).then(() => { paint(canvas); map.needsUpdate = true; });

  const steel = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.5 });
  const uT = { value: 0 };
  /** state: x = 0 rests, 1 calls (his clock is under a minute), 2 used up for him; y = progress of the hand on it, else -1 */
  const state = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2);
  const glowMat = new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uMap: { value: map }, uT }, fog: true,
    vertexShader: `
attribute float aFace; attribute vec2 aAt; attribute vec2 aState; varying vec2 vUv, vAt; varying float vF; varying vec2 vS;
#include <common>
#include <fog_pars_vertex>
void main() { vUv = uv; vAt = aAt; vF = aFace; vS = aState; vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
#include <fog_vertex>
}`,
    fragmentShader: `
uniform sampler2D uMap; uniform float uT; varying vec2 vUv, vAt; varying float vF; varying vec2 vS;
#include <common>
#include <fog_pars_fragment>
void main() {
  vec3 c = texture2D(uMap, vUv).rgb; float used = step(1.5, vS.x), call = step(0.5, vS.x) * (1.0 - used), on = step(0.0, vS.y);
  float beat = 0.5 + 0.5 * sin(uT * 5.0);
  if (vF > 1.5) { c *= mix(1.0 + call * beat * 1.1, 1.5, on); c += on * vec3(0.25, 1.0, 0.55) * smoothstep(0.05, 0.0, abs(vAt.y - fract(uT * 0.9))) * 0.9; }
  else if (vF > 0.5) { float bar = step(0.095, vAt.y) * step(vAt.y, 0.148) * step(0.083, vAt.x) * step(vAt.x, 0.917); c = mix(c, vec3(0.5, 1.0, 0.72), bar * on * step(vAt.x, 0.083 + 0.834 * vS.y)); c *= 1.0 + call * 0.35; }
  else c *= 1.0 + call * beat * 0.5;
  float g = dot(c, vec3(0.3, 0.6, 0.1)); c = mix(c, vec3(g * 0.75, g * 0.42, g * 0.36), used); // spent: dull red
  gl_FragColor = vec4(c * 1.25, 1.0);
#include <colorspace_fragment>
#include <fog_fragment>
}` });
  const g1 = body(), g2 = lit(); g2.setAttribute('aState', state);
  const bodies = new THREE.InstancedMesh(g1, steel, n), faces = new THREE.InstancedMesh(g2, glowMat, n);
  bodies.castShadow = q.name === 'high'; bodies.receiveShadow = q.shadows; bodies.frustumCulled = faces.frustumCulled = false;
  // the light column: one upright quad that turns to the camera
  const g3 = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT },
    vertexShader: 'uniform float uT; varying vec2 vUv; varying float vA; void main() { vUv = uv; vec3 c = instanceMatrix[3].xyz; vec3 d = cameraPosition - c; float l = length(d.xz); vec3 r = normalize(vec3(d.z, 0.0, -d.x) + vec3(1e-4, 0.0, 0.0)); vA = instanceMatrix[0][0] * smoothstep(3.0, 14.0, l); gl_Position = projectionMatrix * viewMatrix * vec4(c + r * position.x * max(0.7, l * 0.012) + vec3(0.0, 4.3 + position.y * 46.0, 0.0), 1.0); }',
    fragmentShader: 'uniform float uT; varying vec2 vUv; varying float vA; void main() { float x = 1.0 - abs(vUv.x * 2.0 - 1.0); float a = x * x * pow(1.0 - vUv.y, 1.6) * (0.75 + 0.25 * sin(vUv.y * 30.0 - uT * 7.0)); gl_FragColor = vec4(vec3(0.16, 1.15, 0.56) * a * vA, 1.0); }' });
  const BEAMS = 6, beams = new THREE.InstancedMesh(g3, beamMat, BEAMS); beams.frustumCulled = false; beams.count = 0; beams.renderOrder = 27;
  group.add(bodies, faces, beams); scene.add(group); group.visible = booths.length > 0;

  const mats = booths.map((b) => new THREE.Matrix4().makeRotationY(b.yaw).setPosition(b.x, b.y, b.z)), M = new THREE.Matrix4();
  const far = Math.min(q.viewDist, 260), shown: { i: number; d: number }[] = []; let t = 0, show = 0;
  return {
    update(dt, cam, clock, got, hand, k) {
      uT.value = (uT.value + dt) % 1000; show += ((clock < BOOTH_BELOW ? 1 : clock < BOOTH_CALL ? 0.85 : 0.6) - show) * Math.min(1, dt * 3); t -= dt;
      if (t > 0 && !hand) return;
      t = 0.2; shown.length = 0;
      for (let i = 0; i < booths.length; i++) { const d = Math.hypot(booths[i].x - cam.x, booths[i].z - cam.z); if (d < far) shown.push({ i, d }); }
      shown.sort((a, b) => a.d - b.d); let nb = 0;
      shown.forEach(({ i }, j) => {
        const b = booths[i], used = (got.get(b.id) ?? 0) >= BOOTH_GIVES - 0.5; bodies.setMatrixAt(j, mats[i]); faces.setMatrixAt(j, mats[i]);
        state.setXY(j, used ? 2 : clock < BOOTH_BELOW ? 1 : 0, b.id === hand ? k : -1);
        if (!used && nb < BEAMS && show > 0.02 && b.id !== hand) beams.setMatrixAt(nb++, M.makeScale(show, 1, 1).setPosition(b.x, b.y, b.z));
      });
      bodies.count = faces.count = shown.length; beams.count = nb;
      bodies.instanceMatrix.needsUpdate = faces.instanceMatrix.needsUpdate = beams.instanceMatrix.needsUpdate = state.needsUpdate = true;
    },
    dispose() { scene.remove(group); for (const g of [g1, g2, g3]) g.dispose(); for (const m of [steel, glowMat, beamMat]) m.dispose(); map.dispose(); bodies.dispose(); faces.dispose(); beams.dispose(); },
  };
}
