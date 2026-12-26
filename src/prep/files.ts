/** Filled in by the build (tools/vite-city.mjs). Empty in development: then the city is worked out while loading and files come as they lie in public/. */
/** The finished city: gzip, and plain for browsers that cannot unpack it. */
export const CITY = { gz: '', raw: '' };
/** Fingerprint of that city, the same as in the server file built with it. */
export const PRINT = '';
/** Files of public/ that travel packed, and under a name that changes with their content. */
export const PACKED: Record<string, string> = {};
/** Bytes on the way, for an honest progress bar. */
export const SIZES: Record<string, number> = {};
