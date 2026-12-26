import { defineConfig, type Plugin } from 'vite';
import { cityPlugin } from './tools/vite-city.mjs';

/** Runs the real game server inside the dev server, at the same /api/ws path Vercel uses. */
const gameServer = (): Plugin => ({
  name: 'deadline-server',
  configureServer(s) {
    s.middlewares.use('/api/ws', async (req, res) => { (await s.ssrLoadModule('/server/net.ts')).answer(req, res); });
    s.httpServer?.on('upgrade', async (req, sock, head) => {
      if (!req.url?.startsWith('/api/ws')) return;
      const m = await s.ssrLoadModule('/server/net.ts');
      m.upgrade(req, sock, head);
    });
  },
});

export default defineConfig({
  plugins: [gameServer(), cityPlugin() as Plugin],
  server: { port: 5173, strictPort: true, hmr: process.env.HMR === '1', host: '127.0.0.1' },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
  worker: { format: 'es', plugins: () => [cityPlugin(false) as Plugin] },
});
