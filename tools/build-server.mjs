/**
 * Bundles the server with the finished city inside: node tools/build-server.mjs vercel -> api/ws.js, standalone -> dist-server/index.js, or a
 * second argument for another file. `check <server file> [dist]` fails when the page beside it was built with another city.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { build } from 'esbuild';
import { citySnapshot } from './snapshot.mjs';
if (process.argv[2] === 'check') {
  const file = process.argv[3], server = /^\/\/ city (\w*)/.exec(readFileSync(file, 'utf8'))?.[1], page = readdirSync((process.argv[4] ?? 'dist') + '/assets').map((f) => /^city-([0-9a-f]{12})-/.exec(f)?.[1]).filter(Boolean);
  if (server === undefined) { console.error(`${file} was not built by tools/build-server.mjs: it says nothing about its city`); process.exit(1); }
  // a side without a stored city works it out from the sources it was built from
  if (server && page.length && !page.includes(server)) { console.error(`${file} carries the city ${server}, the page ${page.join(', ')}: the map changed between the two builds. Build both again.`); process.exit(1); }
  console.log(`same city on both sides: ${server || 'none stored in the server'}, ${page.join(', ') || 'none stored in the page'}`); process.exit(0);
}
const what = process.argv[2] === 'standalone' ? 'standalone' : 'vercel', out = process.argv[3] ?? (what === 'vercel' ? 'api/ws.js' : 'dist-server/index.js'), s = await citySnapshot();
await build({
  entryPoints: [`server/${what}.ts`], bundle: true, platform: 'node', format: 'esm', target: 'node20', external: ['ws'], outfile: out, legalComments: 'none', logLevel: 'warning', banner: { js: `// city ${s?.print ?? ''}` },
  plugins: [{ name: 'city', setup(b) { if (s) b.onLoad({ filter: /[\\/]server[\\/]city\.data\.ts$/ }, () => ({ loader: 'ts', contents: `export const CITY = '${s.cityBr.toString('base64')}';\nexport const NAV = '${s.navBr.toString('base64')}';` })); } }],
});
console.log(`${out} ${(statSync(out).size / 1e6).toFixed(2)} MB, ${s ? 'map ' + s.print : 'without a stored map'}`);
