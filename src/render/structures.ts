/**
 * Draws every building and prop. The walls, roofs and plain props of the whole map are a few merged meshes; the full props of a
 * 64 m tile are built in a worker when the camera comes near and dropped when it leaves. One texture-array material, light from an atlas.
 */
import * as THREE from 'three';
import { SUN_DIR } from './look';
import '@fontsource/hind-siliguri/bengali-700.css';
import '@fontsource/hind-siliguri/latin-700.css';
import { propGeometry } from '../../shared/map/structures/glb';
import { LightField } from '../../shared/map/structures/light';
import { LAYERS, TILE as SQUARE, type PropGeo } from '../../shared/map/structures/mesh';
import { fieldOf, propsOf } from '../../shared/map/structures/scene';
import { Builder, casts as throws, lightPlan, makeBase, plainLight, Town, type Base, type Bulk, type Done, type Job, type Packed, type SquareRef, type TileRow } from './structures-data';
import { structuresWorker } from './structures-crew';
import type { Answer, Ask } from './structures-worker';
import { heightPixels, lightPixels, surfacePixels, surfaceSize, type Img } from './pixels';
import { gltf, texture } from '../assets';
import { taken } from '../prep/box';
import { readyBatch } from './batch';
import { uploadOnce } from './free';
import { painted } from './painted';
import { paintSigns, structSheet, type Cell } from './structures-signs';
import type { StructuresApi } from '../contracts';
import type { GameMap } from '../../shared/map';
import type { Quality } from '../quality';

const TEX_COL = 'tex/struct-col.webp', TEX_MSK = 'tex/struct-msk.webp', TEX_LIGHT = 'tex/struct-light.webp', PROPS = 'models/props.glb';
/** The models first: main.ts hands them to the worker. */
export const STRUCTURE_ASSETS: string[] = [PROPS, TEX_COL, TEX_MSK, TEX_LIGHT];

const image = (n: string) => texture(n).image as Img;
// ------------------------------------------------------------------ textures
const layers = (data: Uint8Array, size: number) => new THREE.DataArrayTexture(data, size, size, LAYERS.length);
function finish(t: THREE.DataArrayTexture, aniso: number, srgb: boolean) {
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; t.unpackAlignment = 1;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return uploadOnce(t);
}
/** Light atlas: sky, sun, lamps. */
interface Atlas { tex: THREE.DataTexture; /** tiles without fresh baked light */ stale: Set<string>; /** Unpack baked tiles for about ms milliseconds; true while there is more. */ pour(ms: number): boolean; /** New light for some rows. */ put(row: number, rows: number, rgba: Uint8Array): void }
function lightAtlas(tiles: TileRow[], W: number, H: number): Atlas {
  const ready = taken<{ d: Uint8Array; stale: string[] } | null>('light', () => null), d = ready?.d ?? plainLight(W, H), img = ready ? null : image(TEX_LIGHT), { todo, stale } = ready ? { todo: [], stale: ready.stale } : lightPlan(tiles, img!.width, img!.height);
  const tex = new THREE.DataTexture(d, W, H); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  let n = 0, up = false; tex.onUpdate = () => { up = true; if (!stale.length && n >= todo.length) { tex.onUpdate = null; (tex.image as { data: unknown }).data = null; } }; // on the graphics card now, and nobody will change it
  return {
    tex, stale: new Set(stale),
    pour(ms) {
      if (n >= todo.length) return false;
      n = lightPixels(img!, todo, W, d, n, ms); if (n < todo.length) return true;
      tex.clearUpdateRanges(); tex.needsUpdate = true; return false;
    },
    put(row, rows, rgba) {
      d.set(rgba, row * W * 4); tex.needsUpdate = true;
      if (up) for (let i = 0; i < rows; i++) tex.addUpdateRange((row + i) * W * 4, W * 4); // before the first upload a range would mean: only this part, and leave the rest black
    },
  };
}

// ------------------------------------------------------------------ material
interface Uni { [k: string]: { value: unknown } }
/** Patches the stock Standard/Lambert shader: array texture, vertex paint, baked light. kind: solid, cut (nets), sign. */
function material(q: Quality, uni: Uni, kind: 'solid' | 'cut' | 'sign'): THREE.Material {
  const rich = q.name !== 'low', bump = q.name === 'high' && kind === 'solid';
  const m = rich ? new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1 }) : new THREE.MeshLambertMaterial();
  if (kind !== 'solid') { m.transparent = true; m.alphaTest = kind === 'cut' ? 0.06 : 0.2; m.depthWrite = kind === 'sign'; }
  if (kind === 'cut') m.side = THREE.DoubleSide;
  if (kind === 'sign') { m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2; }
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = flatBatch(s.vertexShader)
      .replace('#include <common>', `#include <common>
        attribute vec2 aUv; attribute vec4 aLm; attribute vec4 aCol; attribute vec4 aDat;
        varying vec2 vUvA; varying vec3 vLmA; varying vec4 vPaint; varying vec4 vEm; varying vec3 vWp;`)
      // walls the sun only skims need a wider step off the surface, or the soft shadow filter hatches them (nothing after this chunk uses worldPosition for the picture itself)
      .replace('#include <shadowmap_vertex>', `
        #ifdef USE_SHADOWMAP
        { float kSkim = dot( normal, vec3( ${SUN_DIR.x.toFixed(4)}, ${SUN_DIR.y.toFixed(4)}, ${SUN_DIR.z.toFixed(4)} ) ); worldPosition.xyz += normal * ${q.shadows ? ((q.shadowRange * 2) / q.shadowMap * 1.6).toFixed(4) : '0.0'} * ( 1.0 - smoothstep( 0.15, 0.75, kSkim ) ); }
        #endif
        #include <shadowmap_vertex>`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vUvA = aUv; vec4 kb = floor( aLm * 255.0 + 0.5 ); vLmA = aDat.w > 0.9 ? aLm.xyz : vec3( kb.x + kb.y * 256.0, kb.z + kb.w * 256.0, 0.0 ) / 65535.0; // light itself, or where it is in the atlas
        vPaint = vec4( pow( aCol.rgb, vec3( 2.2 ) ), aCol.a ); vEm = vec4( aDat.yz, aDat.x * 255.0, aDat.w ); vWp = position;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        precision highp sampler2DArray;
        uniform sampler2DArray uTex; uniform sampler2DArray uHgt; uniform sampler2D uLight; uniform sampler2D uSign; uniform float uShadowR; uniform float uLamp;
        varying vec2 vUvA; varying vec3 vLmA; varying vec4 vPaint; varying vec4 vEm; varying vec3 vWp;
        #define LIT mix( texture( uLight, vLmA.xy ).rgb, vLmA, step( 0.9, vEm.w ) )
        vec3 kLight; float kFace = 1.0; float vLayer; // plain varying, rounded: the flat qualifier makes D3D-backed browsers insert a geometry shader`)
      .replace('#include <map_fragment>', kind === 'sign' ? `
        vec4 tx = texture( uSign, vUvA ); kLight = LIT;
        diffuseColor = vec4( tx.rgb * 0.94, tx.a );` : `
        vLayer = floor( vEm.z + 0.5 );
        vec4 tx = texture( uTex, vec3( vUvA, vLayer ) ); kLight = LIT;
        ${kind === 'cut' ? 'diffuseColor = vec4( tx.rgb * vPaint.rgb, tx.a );' : `diffuseColor.rgb = tx.rgb * mix( vec3( 1.0 ), vPaint.rgb, tx.a );
        ${rich ? 'float mac = texture( uTex, vec3( vWp.xz * 0.037 + vWp.y * vec2( 0.029, -0.041 ), 0.0 ) ).g; diffuseColor.rgb *= 1.0 + ( mac - 0.9 ) * 1.5;' : ''}`}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vPaint.a;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vEm.y;')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += vPaint.rgb * vEm.x * 2.4 + diffuseColor.rgb * vec3( 1.0, 0.63, 0.33 ) * ( kLight.b * kLight.b * uLamp );`)
      .replace('#include <aomap_fragment>', `
        float kFar = ${q.shadows ? 'smoothstep( uShadowR * 0.62, uShadowR * 0.9, length( vViewPosition ) )' : '1.0'};
        float kSun = mix( 1.0, kLight.g, kFar );
        kSun *= kFace * max( max( step( 0.25, vEm.w ), smoothstep( 0.0, 0.05, kLight.g ) ), smoothstep( 0.5, 0.62, kLight.r ) ); // in rooms the bake vetoes shadow-map leaks along wall corners
        reflectedLight.directDiffuse *= kSun; reflectedLight.directSpecular *= kSun;
        reflectedLight.indirectDiffuse *= kLight.r; reflectedLight.indirectSpecular *= kLight.r * kLight.r;`);
    if (bump) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `
        {
          #if NUM_DIR_LIGHTS > 0
          kFace = smoothstep( 0.0, 0.07, dot( normal, directionalLights[ 0 ].direction ) ); // relief must not catch sun on a wall that faces away from it
          #endif
          vec2 tx1 = dFdx( vUvA ), tx2 = dFdy( vUvA );
          float h0 = texture( uHgt, vec3( vUvA, vLayer ) ).r;
          vec2 dH = vec2( texture( uHgt, vec3( vUvA + tx1, vLayer ) ).r - h0, texture( uHgt, vec3( vUvA + tx2, vLayer ) ).r - h0 ) * 0.016;
          vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition ), r1 = cross( sy, normal ), r2 = cross( normal, sx );
          float det = dot( sx, r1 ) * faceDirection;
          vec3 gr = sign( det ) * ( dH.x * r1 + dH.y * r2 );
          normal = normalize( abs( det ) * normal - gr );
        }`);
  };
  m.customProgramCacheKey = () => `kaal-struct-${kind}-${q.name}`;
  return m;
}

function geometry(c: Packed, cells: Cell[] | null, sw: number, sh: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), n = c.nv, uv = c.uv;
  g.setAttribute('position', new THREE.BufferAttribute(c.pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(c.nor, 4, true)); // fourth byte only pads
  if (cells) for (let i = 0; i < n; i++) { const q = cells[c.col[i * 4] | (c.col[i * 4 + 1] << 8)]; uv[i * 2] = (q.x + 1 + uv[i * 2] * (q.w - 2)) / sw; uv[i * 2 + 1] = (q.y + 1 + (1 - uv[i * 2 + 1]) * (q.h - 2)) / sh; }
  g.setAttribute('aUv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('aLm', new THREE.BufferAttribute(c.lm, 4, true));
  g.setAttribute('aCol', new THREE.BufferAttribute(c.col, 4, true));
  g.setAttribute('aDat', new THREE.BufferAttribute(c.dat, 4, true));
  g.setIndex(new THREE.BufferAttribute(c.idx, 1));
  g.boundingBox = new THREE.Box3(new THREE.Vector3(...c.min), new THREE.Vector3(...c.max));
  g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
  return g;
}

/** Metres from the camera to a cell: full props up to near, their plain versions beyond (the small ones up to far), room furniture up to fine, nets up to cut. Tiles are fetched at cut, or a little beyond near. */
const RANGE = { low: { near: 20, fine: 11, cut: 45, far: 85 }, mid: { near: 34, fine: 20, cut: 75, far: 130 }, high: { near: 80, fine: 48, cut: 130, far: 260 } };

/** Every vertex is already in world space: skip the per-draw matrix the stock batching code reads from a texture. */
const flatBatch = (src: string) => src.replace('#include <batching_vertex>', '#ifdef USE_BATCHING\n mat4 batchingMatrix = mat4( 1.0 );\n#endif');

type Ref = [THREE.BatchedMesh, number];
/** What one 16 m cell can show. near and fine are there only while its tile is loaded. */
interface Cell3 { box: number[]; /** one storey of furniture */ low: boolean; main: Ref[]; mid: Ref[]; dist: Ref[]; big: Ref[]; far: Ref[]; near: Ref[] | null; fine: Ref[] | null; state: number }
interface Square { key: string; x: number; z: number; props: boolean; /** 0 absent, 1 asked for, 2 here */ is: 0 | 1 | 2; meshes: THREE.Mesh[]; cells: Cell3[] }

const bulkBatch = (b: Bulk, mat: THREE.Material) => readyBatch([['position', b.pos, 3], ['normal', b.nor, 4, true], ['aUv', b.uv, 2], ['aLm', b.lm, 4, true, true], ['aCol', b.col, 4, true], ['aDat', b.dat, 4, true]], b.idx, b.list, mat); // light bytes still change

/** What the crew has ready (src/prep/start.ts): the arrays, and the worker that made them and goes on to build close-ups. */
export interface Made { base: Base; w: Worker; city: Uint8Array<ArrayBuffer> | null; glb: Map<string, PropGeo> }
/** Looks of the open buildings, which do not depend on them: made while their walls are still being built, so that the shaders get compiled meanwhile. */
export interface Paintwork { uni: Uni; tex: THREE.Texture; hgt: THREE.Texture | null; mats: { solid: THREE.Material; cut: THREE.Material; sign: THREE.Material }; depth: THREE.MeshDepthMaterial; /** never drawn: with these in the scene every shader is known */ stand: THREE.Mesh[] }
export function structuresPaint(q: Quality): Paintwork {
  const aniso = q.name === 'high' ? 8 : q.name === 'mid' ? 4 : 1, size = surfaceSize(q.name);
  const tex = finish(layers(taken('surface', () => surfacePixels(image(TEX_COL), image(TEX_MSK), size)), size), aniso, true), hgt = q.name === 'high' ? layers(taken('relief', () => heightPixels(image(TEX_MSK), 256)), 256) : null;
  if (hgt) { hgt.format = THREE.RedFormat; finish(hgt, aniso, false); }
  const uni: Uni = { uTex: { value: tex }, uHgt: { value: hgt }, uLight: { value: null }, uSign: { value: null }, uShadowR: { value: q.shadowRange }, uLamp: { value: 5.5 } };
  const mats = { solid: material(q, uni, 'solid'), cut: material(q, uni, 'cut'), sign: material(q, uni, 'sign') };
  const depth = new THREE.MeshDepthMaterial(); depth.onBeforeCompile = (sh) => { sh.vertexShader = flatBatch(sh.vertexShader); }; depth.customProgramCacheKey = () => 'kaal-struct-depth';
  const dot = () => { const g = new THREE.BufferGeometry(); for (const n of ['position', 'normal']) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(9), 3)); return g; }, B = new THREE.BatchedMesh(1, 3, 3, mats.solid); B.addGeometry(dot()); B.castShadow = q.shadows; B.customDepthMaterial = depth;
  const stand = [B, new THREE.Mesh(dot(), mats.cut), new THREE.Mesh(dot(), mats.sign)]; for (const m of stand) { m.visible = false; m.receiveShadow = q.shadows; }
  return { uni, tex, hgt, mats, depth, stand };
}

export function createStructures(scene: THREE.Scene, map: GameMap, q: Quality, paint = structuresPaint(q)): StructuresApi {
  const casting = { shadows: q.shadows, high: q.name === 'high' }, sunDir = SUN_DIR.toArray() as [number, number, number], made = taken<Made | null>('structures', () => null);
  const glb = made?.glb ?? propGeometry(gltf(PROPS).scene); let own: Builder | null = null; const builder = () => (own ??= new Builder(new LightField(fieldOf(map, sunDir)), glb, new Town(map.parts, propsOf(map))));
  const base = made?.base ?? makeBase(builder().town, glb, builder().field, casting);
  const aniso = q.name === 'high' ? 8 : q.name === 'mid' ? 4 : 1, light = lightAtlas(base.tiles, base.W, base.H);
  const signs = base.defs, L = structSheet(signs, q.name);
  let alive = true;
  const pour = () => { if (alive && light.pour(8)) setTimeout(pour, 0); }; pour();

  const { uni, tex, hgt, mats, depth } = paint; uni.uLight.value = light.tex;
  const unpaint = painted('town signs', L, signs.length, true, [0, 0, 0, 0], (s) => { s.colorSpace = THREE.SRGBColorSpace; s.anisotropy = aniso; }, () => {}, (g, from, until) => paintSigns(g, signs, L.cells, from, until), (s) => { uni.uSign.value = s; });
  const group = new THREE.Group(); group.name = 'structures'; group.userData.stale = [...light.stale]; group.add(...paint.stand); scene.add(group);

  // ---- cells: which version of what is shown where
  const cells = new Map<string, Cell3>(); let cellList: Cell3[] = [], dirty = true;
  const cellOf = (key: string) => { let e = cells.get(key); if (!e) { cells.set(key, (e = { box: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], low: key.split(',').length > 2, main: [], mid: [], dist: [], big: [], far: [], near: null, fine: null, state: 255 })); cellList = [...cells.values()]; } return e; };
  const grow = (e: Cell3, c: { min: number[]; max: number[] }) => { for (let k = 0; k < 3; k++) { e.box[k] = Math.min(e.box[k], c.min[k]); e.box[3 + k] = Math.max(e.box[3 + k], c.max[k]); } };
  // the detail of a view is chosen by the camera that is really drawing (shadow pass first, then the picture), so cuts, spectators and photo cameras are right from their first frame
  const seen = (cam: THREE.Camera) => { const e = cam.matrixWorld.elements; choose(e[12], e[13], e[14]); };
  const drawBatch = THREE.BatchedMesh.prototype.onBeforeRender, castBatch = THREE.BatchedMesh.prototype.onBeforeShadow;
  /** Solid geometry goes into multi-draw batches: what throws shadows, and the rest. Each chunk in them is culled and sorted front to back on its own. */
  const plain = new Map<string, { B: THREE.BatchedMesh; at: number; n: number }>(); // where the light bytes of distant props live
  const enlist = (B: THREE.BatchedMesh, cast: boolean, name: string) => {
    B.name = name; B.matrixAutoUpdate = false; B.frustumCulled = false; B.receiveShadow = q.shadows; B.castShadow = cast; B.customDepthMaterial = depth; B.raycast = () => {};
    B.onBeforeRender = function (...a) { seen(a[2]); drawBatch.apply(B, a); };
    B.onBeforeShadow = function (...a) { seen(a[2]); castBatch.apply(B, a); };
    group.add(B); return B;
  };
  /** What is seen from afar: always there, in arrays that came ready. */
  const bulk = (b: Bulk, cast: boolean, name: string) => {
    const B = bulkBatch(b, mats.solid);
    b.list.forEach((c, id) => { const e = cellOf(c.cell); grow(e, c); e[c.kind as 'main'].push([B, id]); if (c.kind === 'big' || c.kind === 'far' || c.kind === 'dist') plain.set(c.key, { B, at: c.v0, n: c.nv }); });
    enlist(B, cast, name);
  };
  const batch = (list: Packed[], cast: boolean, name: string): THREE.BatchedMesh | null => {
    if (!list.length) return null;
    const B = new THREE.BatchedMesh(list.length, list.reduce((n, c) => n + c.nv, 0), list.reduce((n, c) => n + c.ni, 0), mats.solid);
    for (const c of list) {
      const gid = B.addGeometry(geometry(c, null, 1, 1)), id = B.addInstance(gid);
      const e = cellOf(c.cell); grow(e, c);
      (c.kind === 'fine' ? (e.fine ??= []) : (e.near ??= [])).push([B, id]); B.setVisibleAt(id, false);
    }
    return enlist(B, cast, name);
  };
  const casts = (c: Packed) => throws(c.kind, casting);
  {
    for (const { b, cast } of base.batches.splice(0)) bulk(b, cast, cast ? 'structures-casting' : 'structures-plain');
    for (const c of base.signs) { const m = new THREE.Mesh(geometry(c, L.cells, L.W, L.H), mats.sign); m.name = 'structures-signs'; m.matrixAutoUpdate = false; m.receiveShadow = q.shadows; m.renderOrder = 1; group.add(m); }
  }

  // ---- tiles that have a close-up version
  const squares = new Map<string, Square>(base.squares.map((s: SquareRef) => [s.key, { ...s, is: 0, meshes: [], cells: [] }]));
  // ---- light still to be traced: walls of tiles without a fresh bake, and all plain props
  const R = RANGE[q.name], tiles = [...squares.values()], reach = Math.max(R.cut, R.near + 12), dark = new Map<string, { x: number; z: number; y: number; hash: number; walls: boolean; sent: boolean }>();
  for (const s of tiles) if (s.props) dark.set(s.key, { x: s.x, z: s.z, y: 0, hash: 0, walls: false, sent: false });
  for (const t of base.tiles) if (light.stale.has(t.key)) { const [i, j] = t.key.split(',').map(Number), e = dark.get(t.key); if (e) { e.y = t.y; e.hash = t.hash; e.walls = true; } else dark.set(t.key, { x: i * SQUARE, z: j * SQUARE, y: t.y, hash: t.hash, walls: true, sent: false }); }
  const away = (s: { x: number; z: number }, x: number, z: number) => Math.hypot(Math.max(s.x - x, 0, x - s.x - SQUARE), Math.max(s.z - z, 0, z - s.z - SQUARE));

  const adopt = (d: Done) => {
    if (!alive) return;
    if (d.t === 'light') {
      const s = dark.get(d.key); dark.delete(d.key); if (!s) return;
      for (const f of d.far) { const c = plain.get(f.key); if (!c || c.n * 4 !== f.lm.length) continue; const a = c.B.geometry.attributes.aLm as THREE.BufferAttribute; (a.array as Uint8Array).set(f.lm, c.at * 4); a.addUpdateRange(c.at * 4, f.lm.length); a.needsUpdate = true; }
      if (!d.rows || d.hash !== s.hash) return;
      light.put(s.y, d.rows, d.rgba); return;
    }
    const s = squares.get(d.key)!; if (s.is !== 1) return; s.is = 2;
    const solid = d.chunks.filter((c) => c.kind !== 'cut');
    for (const cast of [true, false]) { const B = batch(solid.filter((c) => casts(c) === cast), cast, 'structures-near ' + d.key); if (B) s.meshes.push(B); }
    for (const c of d.chunks) if (c.kind === 'cut') { const m = new THREE.Mesh(geometry(c, null, 1, 1), mats.cut); m.name = 'structures-nets ' + d.key; m.matrixAutoUpdate = false; m.receiveShadow = q.shadows; m.renderOrder = 1; group.add(m); s.meshes.push(m); }
    s.cells = [...new Set(solid.map((c) => cellOf(c.cell)))]; for (const c of s.cells) c.state = 255; dirty = true;
  };
  const drop = (s: Square) => { s.is = 0; for (const m of s.meshes) { group.remove(m); if ((m as THREE.BatchedMesh).isBatchedMesh) (m as THREE.BatchedMesh).dispose(); else m.geometry.dispose(); } s.meshes = []; for (const c of s.cells) { c.near = c.fine = null; c.state = 255; } s.cells = []; dirty = true; };

  // ---- the crew: one worker, or three while there is light to trace
  const crew: { w: Worker; busy: number }[] = []; let solo: Builder | null = null;
  const alone = () => { for (const c of crew) c.w.terminate(); crew.length = 0; if (!solo) { solo = builder(); for (const s of tiles) if (s.is === 1) s.is = 0; for (const s of dark.values()) s.sent = false; } };
  try {
    for (let i = 0; i < (light.stale.size ? 3 : 1); i++) {
      const w = i || !made ? structuresWorker() : made.w, c = { w, busy: 0 }, tell = (m: Ask) => w.postMessage(m); crew.push(c);
      w.onmessage = (e: MessageEvent<Answer>) => { if (e.data.t === 'base' || e.data.t === 'baked') return; c.busy--; adopt(e.data); send(); }; w.onerror = () => { if (alive) alone(); };
      if (made) { if (i) { tell({ t: 'city', bytes: made.city, sun: sunDir }); tell({ t: 'glb', glb, base: null }); } } else { const { town, field } = builder(); tell({ t: 'init', field: field.d, glb, parts: town.parts, props: town.props }); }
    }
  } catch { alone(); }
  let px = 0, pz = 0, timer = 0;
  /** Hand out the nearest open work: close-up tiles first, then light within sight. */
  const next = (any: boolean): Job | null => {
    let best: Square | null = null, bd = reach; for (const s of tiles) if (!s.is) { const d = away(s, px, pz); if (d < bd) { bd = d; best = s; } }
    let k = '', kd = 1e9; if (any) for (const [key, s] of dark) if (!s.sent) { const d = away(s, px, pz); if (d < kd) { kd = d; k = key; } }
    if (best && (!k || bd < kd + 20)) { best.is = 1; return { t: 'near', key: best.key }; }
    if (!k) return null; const s = dark.get(k)!; s.sent = true; return { t: 'light', key: k, walls: s.walls };
  };
  const send = () => {
    if (solo) { if (!timer) timer = window.setTimeout(() => { timer = 0; const j = alive && next(true); if (j) { adopt(solo!.run(j)); send(); } }, 4); return; }
    for (let r = 0; r < 2; r++) crew.forEach((c, i) => { if (c.busy > r) return; const j = next(i > 0 || crew.length < 2); if (j) { c.busy++; c.w.postMessage(j); } });
  };

  let lx = 1e9, ly = 0, lz = 0; const sight = q.viewDist + 8; // past the end of the fog; only tall things still show against the sky
  const show = (l: Ref[] | null, v: boolean) => { if (l) for (let i = 0; i < l.length; i++) l[i][0].setVisibleAt(l[i][1], v); };
  /** Pick full or plain props and furniture for a viewpoint, and fetch or drop tiles. */
  const choose = (x: number, y: number, z: number) => {
    if (!dirty && Math.abs(x - lx) + Math.abs(y - ly) + Math.abs(z - lz) < 0.6) return;
    dirty = false; lx = x; ly = y; lz = z;
    for (let i = 0; i < cellList.length; i++) {
      const c = cellList[i], b = c.box, d = Math.hypot(Math.max(b[0] - x, 0, x - b[3]), Math.max(b[1] - y, 0, y - b[4]) * (c.low ? 3 : 1), Math.max(b[2] - z, 0, z - b[5])), was = c.state, had = was === 255 ? 0 : was;
      // two metres of slack on the way out, so nothing flickers on a border
      const near = !!c.near && d < R.near + (had & 1 ? 2 : 0), fine = !!c.fine && d < R.fine + (had & 2 ? 2 : 0), mid = d < R.far + (had & 4 ? 4 : 0), seen = d < sight + (had & 8 ? 4 : 0) || b[4] > 45, now = (near ? 1 : 0) | (fine ? 2 : 0) | (mid ? 4 : 0) | (seen ? 8 : 0);
      if (now === was) continue;
      c.state = now; show(c.near, near); show(c.big, !near && seen); show(c.far, !near && mid); show(c.fine, fine); show(c.main, seen); show(c.mid, mid); show(c.dist, !mid && seen);
    }
  };
  return {
    update(p) {
      px = p.x; pz = p.z; for (const s of tiles) if (s.is === 2 && away(s, px, pz) > reach + 40) drop(s);
      send();
    },
    dispose() {
      alive = false; clearTimeout(timer); for (const c of crew) c.w.terminate(); for (const s of tiles) if (s.is === 2) drop(s); scene.remove(group);
      for (const o of group.children) { const m = o as THREE.Mesh; if ((m as THREE.BatchedMesh).isBatchedMesh) (m as THREE.BatchedMesh).dispose(); else m.geometry.dispose(); }
      for (const m of Object.values(mats)) m.dispose();
      depth.dispose(); tex.dispose(); hgt?.dispose(); light.tex.dispose(); unpaint();
    },
  };
}
