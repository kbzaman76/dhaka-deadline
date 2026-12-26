/** Puts the finished city (snapshot.mjs) into the page's build instead of the code that makes it, and sends the models packed: hosts do not compress files of kinds they do not know. */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { citySnapshot } from './snapshot.mjs';

const name = (n, b, ext) => `assets/${n}-${createHash('sha256').update(b).digest('hex').slice(0, 10)}.${ext}`;
let pub = 'public', dhaka = false, made = null;
/** Which map a page of this build plays: VITE_MAP, else what shared/which.ts falls back to. */
const map = (env) => env?.VITE_MAP ?? process.env.VITE_MAP ?? /\?\? '(\w+)'\)/.exec(readFileSync('shared/which.ts', 'utf8'))?.[1];
async function make() {
  const s = dhaka ? await citySnapshot() : null, files = new Map(), sizes = {}, packed = {}, city = { gz: '', raw: '' };
  const add = (n, b, ext) => { const f = name(n, b, ext); files.set(f, b); return '/' + f; };
  if (s) { const z = gzipSync(s.city, { level: 9 }); city.gz = add(`city-${s.print}`, z, 'bin'); city.raw = add(`cityplain-${s.print}`, s.city, 'bin'); sizes.city = z.length; }
  for (const f of readdirSync(path.join(pub, 'models')).filter((f) => f.endsWith('.glb'))) { const z = gzipSync(readFileSync(path.join(pub, 'models', f)), { level: 9 }); packed['models/' + f] = add(f.slice(0, -4), z, 'bin'); sizes['models/' + f] = z.length; }
  for (const f of readdirSync(path.join(pub, 'tex')).filter((f) => /\.(webp|png|jpg)$/.test(f))) sizes['tex/' + f] = statSync(path.join(pub, 'tex', f)).size;
  return { s, files, sizes, packed, city };
}
/** page: the build of the page itself, which writes the files; false for its workers. */
export function cityPlugin(page = true) {
  return {
    name: 'deadline-city', apply: 'build', enforce: 'pre',
    configResolved(c) { if (c.publicDir) pub = c.publicDir; if (page) dhaka = map(c.env) === 'city'; },
    async load(id) {
      const p = id.replaceAll('\\', '/').split('?')[0], is = ['/src/prep/files.ts', '/shared/map/dhaka/city.ts', '/shared/map/dhaka/plan.json', '/shared/which.ts'].find((e) => p.endsWith(e)); if (!is) return null;
      const m = await (made ??= make());
      if (is !== '/src/prep/files.ts' && !m.s) return null;
      // with the city stored, neither the code nor the map data it was made from has to travel, nor anything of the other map
      if (is.endsWith('plan.json')) return { code: 'null', moduleType: 'json' };
      if (is.endsWith('which.ts')) return { code: `export const MAP_NAME = 'city';`, moduleType: 'js' };
      if (is.endsWith('city.ts')) return { code: `export { LAND_Y, STOREY, blockHeight } from './city-base';\nexport const getCity = () => { throw new Error('this build reads the stored city'); };`, moduleType: 'js' };
      return { code: `export const CITY = ${JSON.stringify(m.city)};\nexport const PRINT = ${JSON.stringify(m.s?.print ?? '')};\nexport const PACKED = ${JSON.stringify(m.packed)};\nexport const SIZES = ${JSON.stringify(m.sizes)};`, moduleType: 'js' };
    },
    async generateBundle() { if (!page) return; for (const [fileName, source] of (await (made ??= make())).files) this.emitFile({ type: 'asset', fileName, source }); },
    /** The page asks for the world and the city before its first script has run. Its first picture needs nothing but the page itself: the backdrop is written into it, the style sheet of the menu comes after it. */
    transformIndexHtml: { order: 'post', async handler(html, ctx) {
      if (!page || !ctx.bundle) return html; const m = await (made ??= make()), world = Object.values(ctx.bundle).find((c) => c.type === 'chunk' && c.facadeModuleId?.replaceAll('\\', '/').endsWith('/src/main.ts')), head = [];
      const font = Object.keys(ctx.bundle).find((n) => /saira-latin-wdth-normal[^/]*\.woff2$/.test(n)), cover = Object.values(ctx.bundle).find((c) => c.type === 'asset' && /cover[^/]*\.webp$/.test(c.fileName)), css = /<link rel="stylesheet"[^>]*>\s*/.exec(html)?.[0];
      const there = /(<div id="cover"[^>]*><img src=")[^"]*/; // still a placeholder of vite's at this point
      if (cover && there.test(html)) { html = html.replace(there, (_all, a) => `${a}data:image/webp;base64,${Buffer.from(cover.source).toString('base64')}`); delete ctx.bundle[cover.fileName]; }
      if (css) html = html.replace(css, '').replace('<noscript>', () => css.trim() + '\n<noscript>');
      if (font) head.push({ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: '/' + font, crossorigin: true }, injectTo: 'head' });
      if (m.city.gz) head.push({ tag: 'link', attrs: { rel: 'preload', as: 'fetch', href: m.city.gz, crossorigin: true }, injectTo: 'head' });
      if (world) head.push({ tag: 'link', attrs: { rel: 'modulepreload', href: '/' + world.fileName, crossorigin: true }, injectTo: 'head' });
      return { html, tags: head };
    } },
  };
}
