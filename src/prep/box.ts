/** Results of heavy steps that depend on nothing but the map and the pictures. The crew (start.ts) puts them here while the page is still loading; whoever finds nothing works it out himself, with the same function. */
const box = new Map<string, unknown>(), late = new Map<string, Promise<unknown>>();
export const put = (k: string, v: unknown) => { box.set(k, v); };
export const has = (k: string) => box.has(k);
/** Each result is handed out once, so nothing is kept alive here. */
export function taken<T>(k: string, make: () => T): T {
  if (!box.has(k)) return make();
  const v = box.get(k) as T; box.delete(k); return v;
}
/** For results nobody waits for, because the world can be shown without them: they are put in place when they come. */
export const expect = (k: string, p: Promise<unknown>) => { late.set(k, p.catch(() => null)); };
/** Such a result; null when nobody is making it or it failed. */
export function coming<T>(k: string): Promise<T | null> { const p = late.get(k) as Promise<T | null> | undefined; late.delete(k); return p ?? Promise.resolve(null); }
