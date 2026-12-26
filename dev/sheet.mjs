/** Several pictures on one sheet: node dev/sheet.mjs <out.png> <columns> <cell width> a.png b.png ... */
import sharp from 'sharp';
const [out, cols, w, ...f] = process.argv.slice(2), n = +cols, W = +w, imgs = [];
let H = 0; for (const p of f) { const i = await sharp(p).resize(W).toBuffer({ resolveWithObject: true }); H = Math.max(H, i.info.height); imgs.push(i.data); }
await sharp({ create: { width: W * n, height: H * Math.ceil(f.length / n), channels: 3, background: '#111' } }).composite(imgs.map((input, i) => ({ input, left: (i % n) * W, top: Math.floor(i / n) * H }))).png().toFile(out);
