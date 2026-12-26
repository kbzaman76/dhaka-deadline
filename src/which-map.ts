/** Must be the first import of a page or worker: picks the map before shared/map loads. ?map=island|city, else what the build says. */
const g = globalThis as { DEADLINE_MAP?: string; location?: Location; name?: string; document?: unknown };
// the offline world runs in a worker made from a blob, without an address of its own: the page names it after its map
const asked = (g.document ? null : g.name) || new URLSearchParams(g.location?.search ?? '').get('map') || (import.meta.env.VITE_MAP as string | undefined);
if (asked) g.DEADLINE_MAP = asked;
