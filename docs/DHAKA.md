# Dhaka Deadline: the city map

The owner asked for the **real centre of Dhaka** in place of the invented island: Shahbagh, Ramna, Dhaka University, Paltan,
Baitul Mukarram, Motijheel, Fakirapool. Real roads, metro line, halls and landmarks, each where it really is; tea stalls,
footpaths with people walking, local buses, rickshaws, and auto-rickshaws a player can drive. Their bar: "perfect and
professional". A person who knows Dhaka must recognise the place they stand in within two seconds.

## The plan
- `tools/dhaka/build.ts` turned OpenStreetMap data of 2026-12-26 into `shared/map/dhaka/plan.json`; `plan.ts` gives it typed.
  Do not edit plan.json by hand. OSM is ODbL: the credit "Map data © OpenStreetMap contributors" must stay in the game.
- **Positions are the real ones at 0.4 scale. Heights, doors, storeys, vehicles and people are full size.** So 100 m of street is
  40 m here, and a landmark gets a footprint 0.4 to 0.6 of the real one, with fewer bays, but the right silhouette, proportions,
  colours and details. Landmarks may be a little larger than their OSM box when there is room.
- x east, z south, metres. The map is x ±700, z ±354. North is -Z. Real position from game position: `LAT(z)`, `LON(x)` in `frame.ts`;
  the other way round: `at(e, s)` in `areas.ts`. `plan.landmarks` lists 161 named buildings with centre, half sizes, yaw and floors.
- Carriageway 1.2 (`STREET_Y`), land and footpaths 1.35 (`LAND_Y`), water surface 0. The city is flat.
- `ground.ts` (`CityGround`) has signed distance grids for road, footpath, park walk, water and green: use `sd()`.
- `city.ts` assembles everything. Closed ordinary buildings are `city.blocks` (one box, one collider each). Hand-made places are
  `LandmarkDef`s in `landmarks/*.ts` made with the building kit (`shared/map/structures/kit.ts`, `house.ts`, `pieces*.ts`), drawn by `src/render/structures.ts`.

## Names (checked December 2026)
Use the names on today's signs, in Bangla first. National Stadium (জাতীয় স্টেডিয়াম), not the old name. Bangladesh Medical University
(বিএমইউ, the former PG/BSMMU). Shahid Abrar Fahad Avenue. Metro stations: শাহবাগ, ঢাকা বিশ্ববিদ্যালয়, বাংলাদেশ সচিবালয়, মতিঝিল. The line east
of Motijheel toward Kamalapur is built but not open yet (no trains). Hall names that are in dispute: write no sign, only the building.
Stay out of politics: no party names, party symbols, politicians' faces or slogans. Mosques, temples, the Shaheed Minar
and memorials are shown with respect: correct and clean, no loot, no shop and no weapons inside prayer halls or on the minar's
platform, and no enemy bots placed there. Real company logos are not copied: signs carry a plain name or an invented shop.

## Play
Third person, phones first. Cover every 10-15 m along a route, at least two ways into every place you can enter, roofs and balconies
reachable at some of them, no dead ends without loot. Doors at least 1.2 m clear, stairs at most 38 degrees, ceilings at least 2.6 m so the camera fits. Windows to jump
through: sill 0.9, opening at least 1.35 high. Loot tiers: 1 common, 2 good, 3 rare (few, contested spots).

## Look
Dhaka on a clear winter afternoon near 4 pm: warm low sun, soft dusty haze, long shadows. Weathered plaster in cream, ochre, pale green and faded pink;
grills, water tanks, AC boxes, laundry, hand-painted and backlit Bangla signs, wires in bundles, rain-streaked concrete, rain trees with wide crowns.
Same faceted, believable low-poly as now, never toy-like. Phosphor green `#39ff88` stays reserved for time.

## Budgets (whole frame, worst street view)
| | low | mid (typical phone) | high |
|---|---|---|---|
| draw calls | 110 | 190 | 320 |
| triangles | 170k | 400k | 1.2M |

| part | draw calls (mid) | triangles (mid) |
|---|---|---|
| ground, trees, sky, water | 40 | 110k |
| closed buildings | 20 | 70k |
| landmarks, open houses, street objects (structures.ts) | 40 | 110k |
| people walking, vehicles, train | 25 | 40k |
| fighters, weapons, effects, items | 65 | 70k |

Memory: the whole page under 450 MB on mid. City data and meshes together under 2.5 s on this PC. New downloads: at most 600 KB per module.

## Working together
- Several agents work in this folder at once. Edit only the files your task names. `npx tsc --noEmit` must stay clean for them.
- The dev server runs on http://127.0.0.1:5173 (do not start, stop or restart it; page loads are always fresh). Port 8080 is the owner's play-test: do not touch.
- See the city at `/dev/city.html` (parameters at the top of `dev/city.ts`): `node dev/shot.mjs <outdir> name=/dev/city.html?area=tsc&d=40&a=90&q=mid ...`
  takes several pictures in one run. Look at them with Read, judge them like an art director beside a real photo, fix, repeat. View from eye height (h=1.7) and from a parachute, at low, mid and high.
- Node scripts need `DEADLINE_MAP=city` in the environment; without it you get the old island.
- The PC has one weak GPU that everybody shares: close every browser you open, keep runs under a minute, at most one browser at a time.
- Temporary files go to your own folder under the scratchpad; delete only what you made. Never publish or commit.
- Reference photos: search the web and look at pages for facts. Do not put a photo, logo or map tile from the web into the game.

## Kit additions
Everything below is in `shared/map/structures/kit.ts`; see it drawn at `/dev/structures-kit.html?q=mid` (source `dev/structures-kit.ts` is sample code).
Angles run from local +Z toward +X, radians. `m` is a `Mat`. Every call brings its own colliders unless `solid: false`.

- `ringWall(k, r, y, h, bays, look, { a0, a1, t })`: round tower or bow front from ordinary `wall()` bays, one letter per side (`'DWWWWWWW'` = eight sides, a door in front). r is to the outer faces.
- `tube(k, x, y, z, r0, r1, h, m, { a0, a1, sides, solid })`: smooth curved wall, ring slab (r0 = 0 gives a round floor), kerb, stand tier.
- `drum(k, x, y, z, r, h, m)`: solid cylinder. `k.cyl` now gets up to 48 sides by itself.
- `dome(k, x, y, z, r, h, m, { kind: 'hemi'|'onion'|'bulb'|'cone'|'bangla', ribs, finial: 0|1|2, inside, sides })`: finial 1 gilt spire, 2 with crescent; `inside: true` draws the ceiling too.
- `arcade(k, width, y, h, n, m, { kind: 'round'|'pointed'|'cusped'|'segment'|'flat', pier, t, sill, spring, crown, trim })`: arch row; the frame stands on the outer face like `wall()`. With sill 0 the openings are doorways for the walk check.
- `pillar(k, x, y, z, h, r, m, 'plain'|'tuscan'|'lotus'|'square'|'octagon')`, `colonnade(k, width, y, h, n, r, m, kind)`.
- `chhatri(k, x, y, z, w, h, m, { sides: 4|6|8, roof: 'dome'|'flat'|'pyramid'|'bangla', dome, eave, roofMat })`: open pavilion; h is the column height.
- `vault(k, x, y, z, len, span, rise, m, { t, sides, ends })`: barrel roof along local X.

Limits that are gone: signs (was 256 different ones), light faces, map size. A broken part (NaN, unknown material or prop) now stops the page with an error that names it.
Pieces: draw walls and roofs under `M.kind('main')` (always drawn), dressing under `'detail'` (near only; its plain version is made for you by running the piece again with `M.far` true).
Cost: a face costs about 110 bytes, so prefer one wide box to many small ones, and leave out faces nobody sees (`M.box(..., 'yz')` skips the bottom and the back).

Openings: bay letter `'A'` in `wall()` is a steel sliding window (sill 0.9, open to 2.3, can be jumped through; with `bars: true` it is grilled and shut).

Signs (`k.deco(..., 'signage', { text })`, `M.sign`): `{bg,fg}text` picks the colours (hex; bg `x` = loose letters without a board), `\n` starts a smaller second line, prefixes `~` stone, `!` yellow warning, `@` stencil. Letters are the game's own ("Deadline Bangla", "Saira Variable"). Never put a sign on a prop of the furniture list (`FINE` in mesh.ts): it is not drawn.

Shop fittings, all `prop(k, name, x, y, z, rot, 1, { a })`, seen from close by only. With their own collider: `copier`, `press` (2.8 x 1.3), `sewing`, `deg` (biriyani pot), `chair`. Without one, because the size is yours, so add `k.hide(...)`: `goods` [w, h, 0 books / 1 medicine / 2 cloth], `glasscase` [w, 0 sweets / 1 medicine / 2 stationery], `bookpile` [w, d], `reams` [w, h, d]. On walls and ceilings: `posters` [w, h], `fan`. Outside: `acunit`, `meters` [h], `facade` [w, storeys, bays, storey height, share with coolers] for the blank upper part of a tower.

Light: `k.prop('glow', x, y, z, 0, 1, { a: [strength] })` lights a room without a lamp of its own (0.5 = a bare bulb).

Stairs over stairs: a ramp collides as a solid wedge down to its foot, so a flight right above another leaves too little head room. Draw it with `solid: false` and put two half ramps with `tint: -1` under it (`flight()` in `dhaka/open.ts`).

Distance: whole houses with rooms can have a stand-in. Note `const from = c.parts.length` before building, call `veil(c, from)` after it and place one `hull` prop (see `VEIL` in kit.ts): from about 130 m on (mid) only a box with dark windows is drawn. This saved more than half of all triangles in street views.

Tools: `DEADLINE_MAP=city npx tsx dev/structures-walk.ts [area | open | marks]` drives a body through every doorway and proves that all loot can be reached and every place can be left (`SHARD=0/4` ... `3/4` shares the work, `CAP=1000` prints more). `DEADLINE_MAP=city npx tsx dev/structures-bake.ts` remakes the light: only tiles that changed; `--all` before a release. `DEADLINE_MAP=city npx tsx dev/structures-views.ts [low, mid or high]` finds the most expensive street views. No bake is needed to work: tiles without fresh light are lit live in the page.
