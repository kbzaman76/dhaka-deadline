/** Runs inside headless Chrome: paints grass, tufts and foliage atlases on canvas. Self-contained (serialised by puppeteer). */
export function paintAtlases() {
  let seed = 1;
  const R = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const rr = (a, b) => a + (b - a) * R();
  const pick = (a) => a[Math.floor(R() * a.length)];
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const hsl = (h, s, l, a = 1) => `hsla(${h.toFixed(1)},${s.toFixed(1)}%,${l.toFixed(1)}%,${a})`;
  const SUN = [-0.883, 0.469];
  const res = [];

  // ---------------------------------------------------------------- ground grass, tileable, 3.6 m
  {
    seed = 101;
    const W = 1024, [c, g] = mk(W, W);
    g.fillStyle = '#5d5c30'; g.fillRect(0, 0, W, W);
    const wrap = (x, y, r, f) => { for (const ox of [0, W, -W]) for (const oy of [0, W, -W]) if (x + ox > -r && x + ox < W + r && y + oy > -r && y + oy < W + r) { g.save(); g.translate(x + ox, y + oy); f(); g.restore(); } };
    for (let i = 0; i < 260; i++) { const x = R() * W, y = R() * W, r = rr(40, 130), col = pick(['70,58,30', '58,72,30', '92,92,42', '50,62,28', '104,96,50']); wrap(x, y, r, () => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, `rgba(${col},.4)`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r); }); }
    const N = 30000;
    g.lineCap = 'round';
    for (let i = 0; i < N; i++) {
      const t = i / N, x = R() * W, y = R() * W, a = R() * 6.2832, len = rr(12, 34), bend = rr(-0.5, 0.5);
      const lit = 0.5 + 0.5 * Math.abs(Math.sin(a - Math.atan2(SUN[1], SUN[0]))); // blades broadside to the sun catch more light
      const straw = R() < 0.17, h = straw ? rr(42, 52) : rr(56, 76), s = straw ? rr(30, 42) : rr(30, 43), l = (straw ? rr(42, 56) : rr(27, 37) + t * 10) * (0.82 + lit * 0.24);
      wrap(x, y, 40, () => {
        g.rotate(a); g.lineWidth = rr(1.4, 3.4); g.strokeStyle = 'rgba(34,34,14,.22)'; g.beginPath(); g.moveTo(0, 2.4); g.quadraticCurveTo(len * 0.5, bend * 12 + 2.4, len, bend * 20 + 2.4); g.stroke();
        g.strokeStyle = hsl(h, s, l); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, bend * 12, len, bend * 20); g.stroke();
      });
    }
    // clover and small broad leaves
    for (let i = 0; i < 520; i++) { const x = R() * W, y = R() * W, h = rr(66, 84), l = rr(32, 40), z = rr(4, 8); wrap(x, y, 20, () => { g.rotate(R() * 6.28); for (let k = 0; k < 3; k++) { g.rotate(2.094); g.fillStyle = hsl(h, 38, l + k * 3); g.beginPath(); g.ellipse(z, 0, z, z * 0.72, 0, 0, 6.3); g.fill(); } }); }
    const [o, og] = mk(512, 512); og.imageSmoothingQuality = 'high'; og.drawImage(c, 0, 0, 512, 512);
    const im = og.getImageData(0, 0, 512, 512), d = im.data;
    // height for blending goes in a second image, alpha is recombined below through a data url trick: keep alpha >= 60 so nothing is lost
    for (let i = 0; i < d.length; i += 4) d[i + 3] = Math.max(60, Math.min(255, (d[i] * 0.3 + d[i + 1] * 0.6 + d[i + 2] * 0.1 - 40) * 2.6 + 60));
    og.putImageData(im, 0, 0);
    res.push({ name: 'grass', w: 512, h: 512, url: o.toDataURL('image/png'), q: 80 });
  }

  // ---------------------------------------------------------------- tuft cards: 4 cells side by side. Neutral luminance, coloured by the ground.
  {
    seed = 202;
    const W = 1024, H = 256, [c, g] = mk(W * 2, H * 2), cw = W / 4; g.scale(2, 2);
    const blade = (x, y, h, lean, w, l0, l1, hue, sat) => {
      const tx = x + lean, q = g.createLinearGradient(0, y, 0, y - h); q.addColorStop(0, hsl(hue, sat, l0)); q.addColorStop(1, hsl(hue - 8, sat, l1)); g.fillStyle = q;
      g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w * 0.8 + lean * 0.25, y - h * 0.55, tx, y - h); g.quadraticCurveTo(x + w * 0.9 + lean * 0.35, y - h * 0.5, x + w, y); g.fill();
    };
    for (let k = 0; k < 4; k++) {
      const n = [58, 44, 50, 40][k];
      g.save(); g.beginPath(); g.rect(k * cw + 3, 0, cw - 6, H); g.clip();
      for (let i = 0; i < n; i++) {
        const t = i / n, u = R() * 2 - 1, x = k * cw + cw / 2 + u * cw * 0.33, h = H * rr(0.42, 0.92) * (1 - Math.abs(u) * 0.35), lean = u * rr(10, 46) + rr(-14, 14);
        blade(x, H + 2, h, lean, rr(2.2, 4.4), 34 + t * 10, 62 + t * 22, k === 3 ? 52 : 70, k === 3 ? 34 : 24);
      }
      if (k === 1) for (let i = 0; i < 9; i++) { // seed heads
        const x = k * cw + cw / 2 + rr(-60, 60), h = H * rr(0.7, 0.95), l = rr(-22, 22); g.strokeStyle = 'hsl(50,34%,66%)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, H); g.quadraticCurveTo(x, H - h * 0.6, x + l, H - h); g.stroke();
        g.fillStyle = 'hsl(44,44%,74%)'; for (let j = 0; j < 7; j++) { g.beginPath(); g.ellipse(x + l * (1 - j * 0.05), H - h + j * 6, 3.4, 5, 0.3, 0, 6.3); g.fill(); }
      }
      if (k === 2) for (let i = 0; i < 7; i++) { // little white and yellow flowers
        const x = k * cw + cw / 2 + rr(-74, 74), y = H * rr(0.12, 0.5); g.strokeStyle = 'hsl(75,24%,52%)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, H); g.lineTo(x, y); g.stroke();
        g.fillStyle = i % 3 ? 'hsl(48,20%,96%)' : 'hsl(46,90%,66%)'; for (let j = 0; j < 5; j++) { const a = j * 1.2566; g.beginPath(); g.ellipse(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 4.6, 4.6, 0, 0, 6.3); g.fill(); } g.fillStyle = 'hsl(42,90%,55%)'; g.beginPath(); g.arc(x, y, 3, 0, 6.3); g.fill();
      }
      g.restore();
    }
    res.push({ name: 'tuft', w: W * 2, h: H * 2, url: c.toDataURL('image/png'), q: 80 });
  }

  // ---------------------------------------------------------------- foliage
  /** One leaf from (0,0) along +x: lit half, shaded half, midrib. */
  const leaf = (g, len, wid, h, s, l, shape = 0.42, rib = 9, curl = 0) => {
    const half = (sg) => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(len * shape * 0.5, sg * wid * 1.05, len * (shape + 0.25), sg * wid * 0.95 + curl * 0.6, len, curl); g.quadraticCurveTo(len * 0.5, curl * 0.35, 0, 0); g.closePath(); };
    const q = (d) => { const t = g.createLinearGradient(0, 0, len, 0); t.addColorStop(0, hsl(h, s, l + d - 6)); t.addColorStop(0.55, hsl(h, s, l + d)); t.addColorStop(1, hsl(h - 6, s, l + d + 4)); return t; };
    half(1); g.fillStyle = q(-5); g.fill(); half(-1); g.fillStyle = q(3); g.fill();
    g.strokeStyle = hsl(h - 8, s * 0.8, l + rib, 0.85); g.lineWidth = Math.max(1.2, wid * 0.09); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, curl * 0.35, len * 0.96, curl); g.stroke();
  };
  /**
   * Foliage card filling a 512 cell: overlapping side twigs with alternate leaves, not a rosette. `under` gets a dense dark
   * leaf mass that ends up in the colour of the transparent texels, so opaque crown cores can use the same cell.
   */
  const spray = (g, under, ox, oy, o) => {
    const one = (G, x, y, a, len, l, young, sh) => {
      const c = young ? o.yc : o.c;
      G.save(); G.translate(x, y); G.rotate(a); if (sh) { G.shadowColor = 'rgba(16,24,8,.38)'; G.shadowBlur = 7; G.shadowOffsetX = 2; G.shadowOffsetY = 3; }
      leaf(G, len, len * rr(o.wid[0], o.wid[1]), c[0] + rr(-6, 6), c[1] + rr(-5, 5), c[2] + l + rr(-2.5, 2.5), o.shape, o.rib, rr(-12, 12)); G.restore();
    };
    under.save(); under.beginPath(); under.rect(ox, oy, 512, 512); under.clip(); under.translate(ox + 256, oy + 256); under.fillStyle = hsl(o.c[0], o.c[1], o.c[2] - 8); under.fillRect(-256, -256, 512, 512);
    for (let i = 0; i < 620; i++) one(under, rr(-290, 290), rr(-290, 290), R() * 6.28, rr(o.len[0], o.len[1]) * 0.86, -9 + (i / 620) * 11, R() < o.young * 0.4, true);
    under.restore();
    g.save(); g.beginPath(); g.rect(ox + 3, oy + 3, 506, 506); g.clip(); g.translate(ox + 256, oy + 256);
    const T = o.twigs;
    for (let k = 0; k < T; k++) {
      const t = k / (T - 1), a0 = k * 2.39996 + rr(-0.3, 0.3), r0 = (1 - t) * 105, x0 = Math.cos(a0) * r0, y0 = Math.sin(a0) * r0, dir = a0 + rr(-0.9, 0.9), L = o.twigLen * rr(0.8, 1.15), bend = rr(-0.5, 0.5);
      const at = (u) => [x0 + Math.cos(dir + bend * u) * L * (u - 0.25), y0 + Math.sin(dir + bend * u) * L * (u - 0.25)];
      g.strokeStyle = o.twig; g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(...at(0)); for (let u = 0.2; u <= 1; u += 0.2) g.lineTo(...at(u)); g.stroke();
      const n = o.per;
      for (let i = 0; i < n; i++) { const u = (i + 0.4) / n, [x, y] = at(u), sg = i % 2 ? 1 : -1, tip = u > 0.88, len = rr(o.len[0], o.len[1]) * (0.72 + 0.4 * Math.sin(u * 2.6)); one(g, x, y, dir + bend * u + (tip ? sg * 0.18 : sg * rr(0.55, 1.05)), len, -5 + t * o.depth + u * 3, R() < o.young * (tip ? 2.2 : 0.7), true); }
    }
    g.restore();
  };
  { // atlas 0: mango | banyan / bush | tea
    seed = 303;
    const [c, g] = mk(1024, 1024), [u, ug] = mk(1024, 1024);
    spray(g, ug, 0, 0, { twigs: 17, twigLen: 190, per: 11, len: [86, 124], wid: [0.13, 0.17], shape: 0.4, rib: 9, twig: '#5a4a30', c: [82, 36, 32], yc: [60, 42, 43], young: 0.13, depth: 9 });
    spray(g, ug, 512, 0, { twigs: 16, twigLen: 185, per: 9, len: [76, 106], wid: [0.27, 0.34], shape: 0.5, rib: 9, twig: '#65543a', c: [88, 35, 31], yc: [74, 42, 42], young: 0.14, depth: 9 });
    spray(g, ug, 0, 512, { twigs: 20, twigLen: 170, per: 10, len: [54, 80], wid: [0.24, 0.32], shape: 0.55, rib: 8, twig: '#5e5032', c: [78, 38, 34], yc: [66, 44, 45], young: 0.22, depth: 9 });
    spray(g, ug, 512, 512, { twigs: 25, twigLen: 150, per: 10, len: [44, 64], wid: [0.21, 0.27], shape: 0.5, rib: 8, twig: '#565030', c: [90, 37, 32], yc: [70, 50, 46], young: 0.34, depth: 10 });
    res.push({ name: 'veg0', w: 1024, h: 1024, url: c.toDataURL('image/png'), under: u.toDataURL('image/png'), q: 74 });
  }
  { // atlas 1: coconut frond (0..340) | bamboo spray (344..680, top) + kash grass (344..680, bottom) | banana leaf (684..1024)
    seed = 404;
    const [c, g] = mk(1024, 1024);
    // frond: base at the bottom, tip at the top, leaflets sweep toward the tip
    g.save(); g.beginPath(); g.rect(2, 0, 338, 1024); g.clip();
    const cx = 171;
    for (const pass of [0, 1]) for (const sg of [-1, 1]) for (let i = 0; i < 43; i++) {
      const t = (i + pass * 0.5) / 43, y = 1000 - t * 960, L = 215 * Math.pow(Math.sin(Math.min(1, 0.16 + t * 0.98) * 2.75 + 0.18), 0.6) * (t > 0.9 ? 1 - (t - 0.9) * 4 : 1) * rr(0.86, 1.05);
      if (!(L > 8)) continue;
      const a = -Math.PI / 2 + sg * (1.12 - t * 0.62 + rr(-0.07, 0.07));
      g.save(); g.translate(cx + sg * 3, y); g.rotate(a); leaf(g, Math.min(L, 176 / Math.max(0.35, Math.abs(Math.cos(a)))), rr(6.6, 9), 84 + rr(-8, 7) - t * 7, 36, (pass ? 37 : 30) + rr(-3, 5), 0.3, 8, sg * rr(4, 16)); g.restore();
    }
    { const q = g.createLinearGradient(0, 1024, 0, 0); q.addColorStop(0, '#a99a55'); q.addColorStop(1, '#8f9c48'); g.strokeStyle = q; g.lineWidth = 9; g.beginPath(); g.moveTo(cx, 1024); g.lineTo(cx, 500); g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(cx, 500); g.lineTo(cx, 30); g.stroke(); }
    g.restore();
    // bamboo spray: thin arching twigs with hanging lance leaves
    g.save(); g.beginPath(); g.rect(346, 2, 332, 508); g.clip();
    for (let k = 0; k < 9; k++) {
      const x0 = 512 + rr(-20, 20), dir = k / 8 - 0.5, ex = 512 + dir * 270, ey = rr(170, 420);
      g.strokeStyle = '#8c8a4c'; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, 12); g.quadraticCurveTo(512 + dir * 200, 40, ex, ey); g.stroke();
      for (let i = 0; i < 17; i++) {
        const t = 0.12 + 0.9 * (i / 17), u = 1 - t, x = u * u * x0 + 2 * u * t * (512 + dir * 200) + t * t * ex, y = u * u * 12 + 2 * u * t * 40 + t * t * ey;
        g.save(); g.translate(x, y); g.rotate(Math.PI / 2 + rr(-1.0, 1.0) - dir * 0.6); g.shadowColor = 'rgba(10,16,4,.45)'; g.shadowBlur = 6; g.shadowOffsetY = 3; leaf(g, rr(56, 98), rr(6.5, 9.5), rr(64, 78), 42, 34 + t * 8 + rr(-3, 6), 0.32, 8, rr(-8, 8)); g.restore();
      }
    }
    g.restore();
    // kash: long blades and silver plumes
    g.save(); g.beginPath(); g.rect(346, 514, 332, 510); g.clip();
    for (let i = 0; i < 64; i++) { const u = R() * 2 - 1, x = 512 + u * 46, h = rr(150, 360) * (1 - Math.abs(u) * 0.25), tx = x + u * rr(50, 128) + rr(-26, 26); const q = g.createLinearGradient(0, 1024, 0, 1024 - h); q.addColorStop(0, hsl(68, 34, 24 + i * 0.1)); q.addColorStop(0.6, hsl(72, 36, 36 + i * 0.12)); q.addColorStop(1, hsl(54, 40, 50 + i * 0.1)); g.fillStyle = q; g.beginPath(); g.moveTo(x - 2.6, 1024); g.quadraticCurveTo(x + (tx - x) * 0.12 - 3, 1024 - h * 0.65, tx, 1024 - h); g.quadraticCurveTo(x + (tx - x) * 0.2 + 3.5, 1024 - h * 0.6, x + 2.6, 1024); g.fill(); }
    for (let i = 0; i < 11; i++) {
      const u = i / 5 - 1 + rr(-0.12, 0.12), x = 512 + u * 40, h = rr(330, 440) * (1 - Math.abs(u) * 0.14), tx = 512 + u * 122; g.strokeStyle = '#b3a468'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 1024); g.quadraticCurveTo(x, 1024 - h * 0.6, tx, 1024 - h); g.stroke();
      g.save(); g.translate(tx, 1024 - h); g.rotate(u * 0.5); for (let j = 0; j < 150; j++) { const t = R(), yy = -t * 100 + 34, ww = 15 * Math.sin(Math.min(1, t + 0.1) * 3.0) + 2; g.strokeStyle = hsl(40, rr(12, 30), rr(76, 95), 0.75); g.lineWidth = 2; g.beginPath(); g.moveTo(0, yy + 8); g.lineTo(rr(-ww, ww), yy - 9); g.stroke(); } g.restore();
    }
    g.restore();
    // banana leaf: base at the bottom
    g.save(); g.beginPath(); g.rect(686, 0, 336, 1024); g.clip();
    const bx = 855, prof = (t) => 158 * Math.pow(Math.sin(Math.min(1, Math.max(0, (t - 0.1) / 0.9)) * 2.95 + 0.12), 0.55);
    for (const sg of [-1, 1]) {
      let t = 0.1;
      while (t < 0.985) { // strips split by wind tears
        const dt = rr(0.035, 0.12), t2 = Math.min(0.985, t + dt), gap = R() < 0.6 ? rr(4, 13) : 0, up = 34, y1 = 1010 - t * 990, y2 = 1010 - t2 * 990, w1 = prof(t) || 0, w2 = prof(t2) || 0;
        const q = g.createLinearGradient(bx, 0, bx + sg * 160, 0), l = (sg < 0 ? 39 : 34) + rr(-2, 3); q.addColorStop(0, hsl(86, 40, l + 6)); q.addColorStop(0.6, hsl(90, 39, l)); q.addColorStop(1, hsl(66, 46, l + 9)); g.fillStyle = q;
        g.beginPath(); g.moveTo(bx, y1); g.lineTo(bx + sg * w1, y1 - up - gap * 0.5); g.quadraticCurveTo(bx + sg * (w1 + w2) * 0.53, (y1 + y2) / 2 - up, bx + sg * w2, y2 - up + gap * 0.5); g.lineTo(bx, y2); g.closePath(); g.fill();
        g.strokeStyle = hsl(80, 40, l - 7, 0.35); g.lineWidth = 1.6; for (let yy = y1; yy > y2; yy -= 9) { g.beginPath(); g.moveTo(bx, yy); g.lineTo(bx + sg * Math.max(w1, w2) * 0.96, yy - up); g.stroke(); }
        t = t2;
      }
    }
    g.strokeStyle = '#a8b060'; g.lineWidth = 13; g.beginPath(); g.moveTo(bx, 1024); g.lineTo(bx, 700); g.stroke(); g.lineWidth = 7; g.beginPath(); g.moveTo(bx, 720); g.lineTo(bx, 40); g.stroke();
    g.restore();
    res.push({ name: 'veg1', w: 1024, h: 1024, url: c.toDataURL('image/png'), q: 74 });
  }
  { // atlas 3: vertical trunk strips, V repeats: palm | bamboo | betel | banana stem (192 px each); 768..1024: lily pad, lily flower, fruit, aerial root
    seed = 505;
    const [c, g] = mk(1024, 1024);
    const strip = (x, base, f) => { g.save(); g.beginPath(); g.rect(x, 0, 192, 1024); g.clip(); g.fillStyle = base; g.fillRect(x, 0, 192, 1024); f(); // darker flanks are left to lighting
      for (let i = 0; i < 1500; i++) { const y = R() * 1024, xx = x + R() * 192, h = rr(8, 40); g.fillStyle = R() < 0.5 ? 'rgba(255,240,210,.05)' : 'rgba(20,12,4,.07)'; g.fillRect(xx, y, rr(1, 3), h); g.fillRect(xx, y - 1024, 2, h); } g.restore(); };
    strip(0, '#8a7a64', () => { for (let i = 0; i < 16; i++) { const y = i * 64 + 8; g.fillStyle = 'rgba(74,60,42,.34)'; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 192; x += 16) g.lineTo(x, y + Math.sin(x * 0.0327 + i) * 5); for (let x = 192; x >= 0; x -= 16) g.lineTo(x, y + 9 + Math.sin(x * 0.0327 + i) * 5 + (x % 32 ? 2 : -2)); g.fill(); g.fillStyle = 'rgba(206,190,160,.26)'; for (let x = 0; x < 192; x += 8) g.fillRect(x, y + 12 + Math.sin(x * 0.0327 + i) * 5, 8, rr(4, 10)); } });
    strip(192, '#8f9444', () => { for (let i = 0; i < 4; i++) { const y = i * 256 + 40; const q = g.createLinearGradient(0, y - 120, 0, y); q.addColorStop(0, 'rgba(214,206,120,0)'); q.addColorStop(1, 'rgba(214,206,120,.35)'); g.fillStyle = q; g.fillRect(192, y - 120, 192, 120); g.fillStyle = '#5c5a28'; g.fillRect(192, y, 192, 7); g.fillStyle = '#d8d4a0'; g.fillRect(192, y + 7, 192, 9); g.fillStyle = 'rgba(60,64,20,.35)'; g.fillRect(192, y + 16, 192, 26); } });
    strip(384, '#878a70', () => { for (let i = 0; i < 8; i++) { const y = i * 128 + 20; g.fillStyle = 'rgba(201,199,176,.55)'; g.fillRect(384, y, 192, 10); g.fillStyle = 'rgba(52,54,36,.3)'; g.fillRect(384, y + 10, 192, 5); } for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(206,204,186,.3)'; g.beginPath(); g.ellipse(384 + R() * 192, R() * 1024, rr(6, 20), rr(8, 26), 0, 0, 6.3); g.fill(); } });
    strip(576, '#8b8a4c', () => { for (let i = 0; i < 26; i++) { const x = 576 + R() * 192; g.fillStyle = pick(['rgba(96,72,40,.35)', 'rgba(150,150,86,.35)', 'rgba(70,84,38,.3)']); g.fillRect(x, 0, rr(8, 30), 1024); } });
    // lily pad
    g.save(); g.translate(896, 128); { const q = g.createRadialGradient(0, 0, 10, 0, 0, 122); q.addColorStop(0, '#7f9a48'); q.addColorStop(0.75, '#5d7d36'); q.addColorStop(0.93, '#6d7a38'); q.addColorStop(1, '#86563c'); g.fillStyle = q; } g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 122, 0.16, 6.12); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(170,190,110,.5)'; g.lineWidth = 2.5; for (let i = 0; i < 16; i++) { const a = 0.3 + i * 0.378; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 112, Math.sin(a) * 112); g.stroke(); } g.restore();
    // shapla petal (points up)
    { const q = g.createLinearGradient(0, 500, 0, 262); q.addColorStop(0, '#f6e6a8'); q.addColorStop(0.3, '#fbeff2'); q.addColorStop(1, '#ee9dbb'); g.fillStyle = q; g.beginPath(); g.moveTo(896, 508); g.bezierCurveTo(800, 430, 830, 320, 896, 262); g.bezierCurveTo(962, 320, 992, 430, 896, 508); g.fill(); g.strokeStyle = 'rgba(224,130,164,.5)'; g.lineWidth = 3; for (const k of [-24, 0, 24]) { g.beginPath(); g.moveTo(896, 490); g.quadraticCurveTo(896 + k * 1.5, 390, 896 + k * 0.4, 290); g.stroke(); } }
    // coconut husk / mango skin, and stringy aerial root
    { const q = g.createRadialGradient(860, 570, 10, 896, 640, 170); q.addColorStop(0, '#b7a24f'); q.addColorStop(1, '#6e6a30'); g.fillStyle = q; g.fillRect(768, 512, 256, 256); g.fillStyle = '#7c6a52'; g.fillRect(768, 768, 256, 256); for (let i = 0; i < 260; i++) { g.fillStyle = R() < 0.5 ? 'rgba(40,28,16,.3)' : 'rgba(214,196,164,.22)'; g.fillRect(768 + R() * 256, 768, rr(1, 7), 256); } }
    res.push({ name: 'veg3', w: 1024, h: 1024, url: c.toDataURL('image/png'), q: 72 });
  }
  return res;
}
