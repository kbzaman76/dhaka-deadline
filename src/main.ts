import * as THREE from 'three';
import { MAP_NAME, getMap } from '../shared/map';
import { propGeometry } from '../shared/map/structures/glb';
import { gltf, preload } from './assets';
import { createAudio } from './audio/audio';
import { createCitySound } from './audio/city';
import type { WeaponId } from '../shared/items';
import type { CharacterApi, StructuresApi, V3 } from './contracts';
import { Game } from './game';
import type { Early } from './prep/boot';
import { coming, has } from './prep/box';
import { CUT } from './prep/start';
import { createBooths } from './render/booths';
import { createPeople, PEOPLE_ASSETS } from './render/city/people';
import { BLOCK_ASSETS, createBlocks } from './render/city/blocks';
import { CITY_BITMAPS, CITY_ENV_ASSETS, createCityEnvironment, startSky } from './render/city/env';
import { createTrain } from './render/city/train';
import { lightGun } from './render/char/gunlight';
import { CHAR_ASSETS, createCharacter } from './render/characters';
import { ENV_ASSETS, createEnvironment } from './render/environment';
import { createFx } from './render/fx';
import { OBJECT_ASSETS, createObjects } from './render/objects';
import { STRUCTURE_ASSETS, createStructures, structuresPaint } from './render/structures';
import { ICONS } from './render/icon-paint';
import { rest, sendTo } from './render/send';
import { meet, settled, upload, warm, warmShadows } from './render/warm';
import { GUN_ASSETS, createWeapon, gunShape, keepIcon, weaponIcon } from './render/weapons';
import { setIconProvider } from './ui/ui';
import { onViewChange, view } from './ui/viewport';

/** Let the browser paint between heavy steps so the loading bar moves. */
const breathe = () => new Promise<void>((r) => setTimeout(r, 0));

/** Builds the world behind the menu, which src/prep/boot.ts has put up. */
export async function start({ canvas, ui, q, quality: name, crew, step, answer, ready }: Early) {
  const audio = createAudio(MAP_NAME === 'city'); // sounds render in a worker while everything else loads

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', stencil: false });
  } catch {
    ui.loading(0.05, 'webgl');
    return;
  }
  renderer.shadowMap.enabled = q.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = true; sendTo(renderer);

  // Everything is made as soon as what it is made of has arrived, so that neither the line nor the crew is ever waited for twice.
  // The order in which things enter the scene stays: it decides what is drawn first among equals.
  const files = [...(crew ? [...CITY_ENV_ASSETS, ...BLOCK_ASSETS, ...PEOPLE_ASSETS] : ENV_ASSETS), ...STRUCTURE_ASSETS, ...CHAR_ASSETS, ...GUN_ASSETS, ...OBJECT_ASSETS];
  const get = (l: string[]) => preload(l.filter((f) => !crew || !CUT.includes(f)), undefined, CITY_BITMAPS), all = get(files); all.catch(() => {});
  // the crew cuts the big pictures and builds the walls; only the models of props have to be handed to it, and the guns for their icons
  const sheets = crew?.sheets.then((ok) => (ok ? undefined : preload(files)));
  if (crew) {
    void get([STRUCTURE_ASSETS[0]]).then(() => crew.props(propGeometry(gltf(STRUCTURE_ASSETS[0]).scene)), () => {});
    void get(GUN_ASSETS).then(() => crew.guns([1, 2, 3, 4, 5, 6, 7].map((id) => gunShape(id as WeaponId))), () => {});
  }
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, view.w / view.h, 0.06, q.viewDist * 2.2);
  const sky = (await crew?.clouds) ? startSky(scene, renderer) : undefined;
  await (crew ? Promise.all([crew.map, crew.ground, sky ? undefined : sheets, get(CITY_ENV_ASSETS)]) : all);
  const map = getMap(), city = map.city;
  const env = city ? createCityEnvironment(scene, renderer, map, q, sky) : createEnvironment(scene, renderer, map, q), baked = sky && env.bake?.(); step('env'); await breathe();
  /** Announces what is new in the scene: its shaders are compiled while the rest is being made. */
  const announce = async () => { if (crew) { void renderer.compile(scene, camera); await breathe(); void upload(renderer, scene, rest); } await breathe(); };
  await sheets; const paint = crew ? structuresPaint(q) : undefined; if (paint) scene.add(...paint.stand);
  await announce();
  await crew?.blocks;
  const blocks = city && createBlocks(scene, city, q); if (city) await announce();
  let built: StructuresApi | null = null; const build = () => { built = createStructures(scene, map, q, paint); step('structures'); };
  if (!crew) { build(); await breathe(); }
  const train = city && createTrain(scene, city, q), booths = city && createBooths(scene, city.booths, q);
  const structures = { update(c: V3) { built?.update(c); blocks?.update(c); train?.update(game.link.worldNow(), c); } };
  const town = city && createCitySound(audio, city, q.name);
  await get([...GUN_ASSETS, ...OBJECT_ASSETS]);
  const fx = createFx(scene, q), objects = createObjects(scene, q);
  // a gun in somebody's hand, and in mine
  const spare = new THREE.Group(), mine = createWeapon(1); spare.add(createWeapon(1), mine); lightGun(mine, new THREE.Vector3(), 0, 0, 0, 0); spare.visible = false; scene.add(spare);
  await announce(); await get(city ? [...CHAR_ASSETS, ...PEOPLE_ASSETS] : CHAR_ASSETS);
  const people = city && createPeople(scene, map, q); // the crowd on the footpaths
  // the fighter of the menu comes before the game that moves him: his shader takes longest
  let me: CharacterApi | null = createCharacter(ui.settings.skin, q); spare.add(me.root); await announce(); await Promise.all([all, document.fonts.ready]);

  const game = new Game({ quality: name, canvas, renderer, scene, camera, map, q, audio, fx, objects, env, structures, booths, people, town, makeChar: (k) => { const c = me; me = null; c?.setSkin(k); return c ?? createCharacter(k, q); }, makeUI: (h) => { answer(h); return ui; } });
  game.resize();
  onViewChange(() => game.resize());
  step('game'); await announce();
  if (crew) { await crew.walls; if (!has('light')) await preload(STRUCTURE_ASSETS); build(); await breathe(); }
  // the first picture and everything the first seconds of a match add to it, so that nothing is compiled while somebody hangs under his parachute
  game.frame(0.016);
  const seen = warm(renderer, [scene, camera]), cast = q.shadows ? warmShadows(renderer, scene, camera, new THREE.WebGLRenderTarget(1, 1)) : null;
  await breathe(); await upload(renderer, scene, rest); await Promise.all([seen, cast, baked]); scene.remove(spare); await meet(renderer, rest); await settled(renderer);
  step('shaders'); await breathe();
  renderer.render(scene, camera);
  ready();

  let last = performance.now();
  renderer.setAnimationLoop((t) => {
    const dt = Math.min(0.1, Math.max(0.0005, (t - last) / 1000));
    last = t;
    game.frame(dt);
    renderer.render(scene, camera);
  });
  setInterval(() => game.watchdog(), 1000);
  // pictures of the real guns in place of the drawn ones; without the artist one is painted now and then
  const real = () => setIconProvider((k, w, h) => weaponIcon(k as never, w, h));
  void coming<Blob[]>('icons').then((l) => {
    if (l) { ICONS.forEach((i, n) => keepIcon(i.k, i.w, i.h, URL.createObjectURL(l[n]))); real(); return; }
    const next = (n: number) => { if (n === ICONS.length) { real(); return; } const i = ICONS[n]; weaponIcon(i.k as never, i.w, i.h); setTimeout(next, 80, n + 1); }; next(0);
  });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); setTimeout(() => location.reload(), 400); });
  Object.defineProperty(globalThis, '__stats', { get: () => game.stats });
  if (import.meta.env.DEV) (globalThis as Record<string, unknown>).game = game;
}
