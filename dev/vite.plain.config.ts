/** The page built without the stored city (tools/vite-city.mjs): the phone builds the map itself, as the dev server does. npx vite build --config dev/vite.plain.config.ts */
import { defineConfig } from 'vite';
export default defineConfig({ build: { target: 'es2022', chunkSizeWarningLimit: 6000, sourcemap: !!process.env.MAPS, minify: process.env.MAPS ? false : undefined }, worker: { format: 'es' } });
