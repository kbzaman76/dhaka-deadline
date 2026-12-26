# Dhaka Deadline: build contract

**The map is now central Dhaka. Read [DHAKA.md](DHAKA.md) first; where the two differ, DHAKA.md wins.**

The island is called Kaldwip (কালদ্বীপ): *kaal* is Bangla for both "time" and "death". One island, one endless match. Every fighter wears a glowing life clock
on the left forearm, starting at 5:00 and ticking down. Kill someone and their remaining time becomes yours. Time is
also the only money: guns, armour and medicine are bought with seconds. At 0:00 you die. 25 fighters are always on the
island (bots fill empty places), and anyone who joins drops straight into the running match by parachute.

Play style and controls follow PUBG Mobile / Free Fire: third person, over the right shoulder. Most players are on
phones held in landscape, so the phone is the reference device and the desktop is the same layout scaled up.

## Stack
TypeScript, Vite, three.js r188 (`WebGLRenderer`), DOM/CSS HUD, WebAudio. The authoritative server is plain TypeScript in
`server/` that runs in a Vercel WebSocket function and, offline, in a browser worker. No other runtime libraries.

## Look: "last light over the delta"
Late golden-hour sun, warm key light and cool blue-green shadow, thin haze over water. A fictional Bangladeshi river-mouth
island: brick bazaar, ship-breaking yard, tea garden, railway station, fishing village, brick kiln with a tall chimney,
radar hill, water-lily lake. Faceted, clean, semi-realistic low-poly (Quaternius style): believable human proportions,
flat colour with subtle gradients and texture, never toy-like and never noisy. Saturated accents (painted tin, cloth,
signage) on earthy ground. The life clock is phosphor green `#39ff88`, amber under 60 s, red under 30 s: that green is
reserved for time, everywhere in the game.
Lighting setup is owned by `src/render/environment.ts`: sun direction, colours and fog are exported from `src/render/look.ts`.
Materials: `MeshStandardMaterial`/`MeshLambertMaterial`, vertex colours or small atlases. Renderer uses ACES tone mapping,
sRGB output, `PCFShadowMap` (PCFSoft was removed from three r188).

## Budgets (whole scene)
| | low | mid (typical phone) | high |
|---|---|---|---|
| draw calls | 110 | 190 | 320 |
| triangles | 160k | 380k | 1.1M |
Downloads: characters ≤ 3 MB, nature ≤ 2.2 MB, props ≤ 1 MB, guns ≤ 0.6 MB. No per-frame allocations in update loops.
Merge and instance aggressively. Every factory takes a `Quality` and must look right at all three levels.

## Rules for every module
- Interfaces are in `src/contracts.ts`; shared data in `shared/`. Match them exactly. World units: metres, +Y up, yaw 0 faces -Z.
- Edit only the files you own. If a shared type is wrong or missing something, say so in your final report.
- Raw CC0 packs are in the scratchpad `assets/` folder. Convert what you use to compact GLB (meshopt) / WebP under `public/`
  with a script in `tools/`, and export `const XXX_ASSETS: string[]` (paths under `public/`) for `preload()` in `src/assets.ts`.
  After preload, factories are synchronous.
- Look at your work: `node tools/shot.mjs <dev page or url> <out.png>` drives headless Chrome with the GPU against the dev
  server that is already running on http://127.0.0.1:5173 (no HMR; every load is fresh). Make a page in `dev/` that uses
  `dev/harness.ts`. Look at the picture with the Read tool, criticise it like an art director, fix, repeat.
- `npx tsc --noEmit` must be clean for your files.
