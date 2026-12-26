/** The same dev server with the Dhaka map, beside the island one while both exist: npx vite --config vite.city.config.ts */
import { mergeConfig, type Plugin } from 'vite';
import base from './vite.config';
process.env.DEADLINE_MAP = process.env.VITE_MAP = 'city';
/** For test pages on this computer only, never part of a build: /__poke?id=<fighter>&time=40&x=&z=&safe=1 puts a fighter somewhere. */
const poke: Plugin = { name: 'poke', apply: 'serve', configureServer(s) {
  s.middlewares.use('/__poke', async (req, res) => {
    const q = new URL(req.url!, 'http://x').searchParams, h = (await s.ssrLoadModule('/server/net.ts')).getHost(), n = (k: string) => Number(q.get(k));
    for (const { w } of h.slots) { const f = w.fighters.get(n('id')); if (!f) continue;
      if (q.has('x')) { f.m.x = n('x'); f.m.z = n('z'); f.m.y = w.map.col.ground(f.m.x, f.m.z, q.has('y') ? n('y') : 3); f.m.vx = f.m.vy = f.m.vz = 0; f.m.para = q.has('para'); if (f.m.para) f.m.y = n('y'); f.conn?.push({ t: 'fix', x: f.m.x, y: f.m.y, z: f.m.z }); }
      if (q.has('time')) f.time = n('time'); for (const k of ['frag', 'smoke'] as const) if (q.has(k)) f[k] = n(k); if (q.has('safe')) f.protectUntil = w.now + 60; f.dirty = true; }
    res.end('ok');
  });
} };
export default mergeConfig(base, { cacheDir: 'node_modules/.vite-city', server: { port: 5174 }, plugins: [poke] });
