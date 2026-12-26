import { MAP_NAME } from '../../shared/map';
/** The worker behind structures.ts. In a file of its own so that it can be started before the renderer has arrived. */
export const structuresWorker = () => new Worker(new URL('./structures-worker.ts', import.meta.url), { type: 'module', name: MAP_NAME });
