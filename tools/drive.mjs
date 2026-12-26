/** Fetch a public Google Drive folder: node tools/drive.mjs <outDir> <regex|-> <folderId...>   (recurses) */
import fs from 'node:fs'; import path from 'node:path';
const [out, re, ...ids] = process.argv.slice(2);
const rx = re === '-' ? /./ : new RegExp(re, 'i');
const jobs = [];
async function list(id, dir, depth = 0) {
  const t = await (await fetch(`https://drive.google.com/embeddedfolderview?id=${id}#list`)).text();
  const kids = [];
  for (const m of t.matchAll(/https:\/\/drive\.google\.com\/(drive\/folders\/|file\/d\/)([\w-]+)[\s\S]*?flip-entry-title">([^<]*)</g)) {
    if (m[1].startsWith('drive')) { if (!/blend|obj$/i.test(m[3]) && depth < 3) kids.push(list(m[2], path.join(dir, m[3]), depth + 1)); }
    else if (rx.test(m[3])) jobs.push([m[2], path.join(dir, m[3])]);
  }
  await Promise.all(kids);
}
await Promise.all(ids.map((i) => list(i, out)));
if (process.env.LIST) { console.log(jobs.map((j) => path.relative(out, j[1])).sort().join('\n')); process.exitCode = 0; } else {
let ok = 0, bytes = 0; const bad = [];
await Promise.all(Array.from({ length: 10 }, async () => {
  for (let j; (j = jobs.pop()); ) {
    try {
      const r = await fetch(`https://drive.usercontent.google.com/download?id=${j[0]}&export=download&confirm=t`);
      const b = Buffer.from(await r.arrayBuffer());
      if (!r.ok || /text\/html/.test(r.headers.get('content-type') ?? '')) throw new Error('http ' + r.status);
      fs.mkdirSync(path.dirname(j[1]), { recursive: true }); fs.writeFileSync(j[1], b); ok++; bytes += b.length;
    } catch (e) { bad.push(j[1] + ' ' + e.message); }
  }
}));
console.log(out, 'ok', ok, (bytes / 1e6).toFixed(1) + 'MB', 'failed', bad.length, bad.slice(0, 5));
}
