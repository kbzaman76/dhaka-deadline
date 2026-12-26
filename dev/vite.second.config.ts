/** A second Dhaka dev server beside the one on 5174, with a cache of its own: npx vite --config dev/vite.second.config.ts --bypass-lock */
import { mergeConfig } from 'vite';
import city from '../vite.city.config';
export default mergeConfig(city, { cacheDir: 'node_modules/.vite-city2', server: { port: 5175, strictPort: true, hmr: false } });
