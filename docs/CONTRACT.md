# Dhaka Deadline: how the code is held together

How the map is made is in [DHAKA.md](DHAKA.md).

One city, one endless match. Every fighter wears a glowing life clock on the left forearm, starting at 5:00 and ticking down. A hit moves time from
the one who is hit to the one who shot. Time is also the only money: guns, armour and medicine are bought with seconds. At 0:00 you die. Bots fill
empty places, and anyone who joins drops straight into the running match by parachute.

Third person, over the right shoulder. Most players are on phones held in landscape, so the phone is the reference device and the desktop is the same
layout scaled up.

## Stack
TypeScript, Vite, three.js r188 (`WebGLRenderer`), DOM/CSS HUD, WebAudio. The authoritative server is plain TypeScript in
`server/` that runs in Node, in a Vercel WebSocket function and, offline, in a browser worker. No other runtime libraries.

## Look
Faceted, clean, semi-realistic low-poly: believable human proportions, flat colour with subtle gradients and texture, never toy-like and never noisy.
The life clock is phosphor green `#39ff88`, amber under 60 s, red under 30 s: that green is reserved for time, everywhere in the game. Sun direction,
colours and fog are exported from `src/render/look.ts`. Materials: `MeshStandardMaterial`/`MeshLambertMaterial`, vertex colours or small atlases.
ACES tone mapping, sRGB output, `PCFShadowMap`.

## Budgets (whole scene)
| | low | mid (typical phone) | high |
|---|---|---|---|
| draw calls | 110 | 190 | 320 |
| triangles | 160k | 380k | 1.1M |
Downloads: characters ≤ 3 MB, nature ≤ 2.2 MB, props ≤ 1 MB, guns ≤ 0.6 MB. No per-frame allocations in update loops.
Merge and instance aggressively. Every factory takes a `Quality` and must look right at all three levels.

## Rules for every module
- Interfaces are in `src/contracts.ts`; shared data in `shared/`. World units: metres, +Y up, yaw 0 faces -Z.
- Models are compact GLB (meshopt), pictures are WebP, both under `public/` and made by a script in `tools/`. Export `const XXX_ASSETS: string[]` (paths
  under `public/`) for `preload()` in `src/assets.ts`. After preload, factories are synchronous.
- Every factory takes a `Quality` and must look right at low, mid and high.
- The pages in `dev/` show one part at a time (`/dev/city.html`, `/dev/chars.html`, `/dev/guns.html` ...); `node tools/shot.mjs <page> <out.png>` takes a
  picture of one with headless Chrome while `npm run dev` is running.
- `shared/map` still holds the first map, an invented island. The game runs on the city (`DEADLINE_MAP=city` for scripts in Node).
- `npm run typecheck` must be clean and `npm test` must pass.
