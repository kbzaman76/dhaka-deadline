/** Runs inside headless Chrome: paints the leaf atlas of Dhaka's street and park trees. Self-contained (serialised by puppeteer). */
export function paintLeaves() {
  let seed = 77;
  const R = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const rr = (a, b) => a + (b - a) * R(), hsl = (h, s, l, a = 1) => `hsla(${h.toFixed(1)},${s.toFixed(1)}%,${l.toFixed(1)}%,${a})`;
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = 1024; return [c, c.getContext('2d')]; }, [c, g] = mk(), [u, ug] = mk();
  const leaf = (G, len, wid, h, s, l, curl = 0) => {
    for (const [sg, d] of [[1, -4], [-1, 3]]) { const q = G.createLinearGradient(0, 0, len, 0); q.addColorStop(0, hsl(h, s, l + d - 6)); q.addColorStop(1, hsl(h - 5, s, l + d + 4)); G.fillStyle = q; G.beginPath(); G.moveTo(0, 0); G.bezierCurveTo(len * 0.25, sg * wid * 1.05, len * 0.7, sg * wid * 0.95 + curl * 0.6, len, curl); G.quadraticCurveTo(len * 0.5, curl * 0.35, 0, 0); G.fill(); }
    G.strokeStyle = hsl(h - 8, s * 0.8, l + 8, 0.8); G.lineWidth = Math.max(1, wid * 0.1); G.beginPath(); G.moveTo(0, 0); G.quadraticCurveTo(len * 0.5, curl * 0.35, len * 0.95, curl); G.stroke();
  };
  const cell = (G, x, y, w, h, f, pad = 3) => { G.save(); G.beginPath(); G.rect(x + pad, y + pad, w - pad * 2, h - pad * 2); G.clip(); G.translate(x + w / 2, y + h / 2); f(G); G.restore(); };
  const shadow = (G, a = 0.36, b = 5) => { G.shadowColor = `rgba(14,22,8,${a})`; G.shadowBlur = b; G.shadowOffsetX = 2; G.shadowOffsetY = 3; };

  // ---- 0,0: fine compound leaf of rain tree and krishnachura: twigs of pinnae, each a double row of tiny leaflets
  const pinna = (G, x, y, a, L, l, h) => { G.save(); G.translate(x, y); G.rotate(a); shadow(G, 0.4, 4); const n = Math.round(L / 6.4); for (let i = 0; i < n; i++) { const t = i / n, w = 11.5 * Math.sin(Math.min(1, 0.25 + t) * 2.7) + 3; for (const s of [-1, 1]) { G.fillStyle = hsl(h + rr(-5, 5), 38, l + (s < 0 ? 3 : -3) + rr(-3, 3)); G.beginPath(); G.ellipse(t * L + 2, s * w * 0.56, 4.3, w * 0.62, s * 0.36, 0, 6.3); G.fill(); } } G.restore(); };
  cell(ug, 0, 0, 512, 512, (G) => { G.fillStyle = hsl(84, 34, 21); G.fillRect(-256, -256, 512, 512); for (let i = 0; i < 420; i++) pinna(G, rr(-280, 280), rr(-280, 280), R() * 6.28, rr(60, 100), 20 + (i / 420) * 12, 84); }, 0);
  cell(g, 0, 0, 512, 512, (G) => {
    for (let k = 0; k < 17; k++) {
      const t = k / 16, a0 = k * 2.39996, r0 = (1 - t) * 118, x0 = Math.cos(a0) * r0, y0 = Math.sin(a0) * r0, dir = a0 + rr(-0.8, 0.8), L = rr(150, 205), bend = rr(-0.4, 0.4), at = (v) => [x0 + Math.cos(dir + bend * v) * L * (v - 0.25), y0 + Math.sin(dir + bend * v) * L * (v - 0.25)];
      G.strokeStyle = '#6c6238'; G.lineWidth = 3; G.lineCap = 'round'; G.beginPath(); G.moveTo(...at(0)); for (let v = 0.2; v <= 1; v += 0.2) G.lineTo(...at(v)); G.stroke();
      for (let i = 0; i < 9; i++) { const v = 0.08 + i / 9.6, [x, y] = at(v), sg = i % 2 ? 1 : -1; for (const q of [sg, -sg]) pinna(G, x, y, dir + bend * v + q * rr(0.75, 1.1), rr(56, 86) * (0.7 + 0.5 * Math.sin(v * 2.6)), 28 + t * 9 + v * 3, R() < 0.16 ? 66 : 82); }
    }
  });
  // ---- 512,0: debdaru: long wavy leaves hanging straight down, base at the top edge
  cell(ug, 512, 0, 512, 512, (G) => { G.fillStyle = hsl(98, 34, 16); G.fillRect(-256, -256, 512, 512); for (let i = 0; i < 330; i++) { G.save(); G.translate(rr(-270, 270), rr(-330, 230)); G.rotate(1.57 + rr(-0.4, 0.4)); leaf(G, rr(90, 150), rr(11, 16), 98, 34, 15 + (i / 330) * 12, rr(-14, 14)); G.restore(); } }, 0);
  cell(g, 512, 0, 512, 512, (G) => {
    for (let i = 0; i < 96; i++) { const t = i / 96, x = rr(-205, 205), y = -262 + (1 - t) * 330 * (1 - Math.abs(x) / 420); G.save(); G.translate(x, y); G.rotate(1.57 - x * 0.0011 + rr(-0.24, 0.24)); shadow(G, 0.45, 7); leaf(G, rr(125, 178), rr(12, 17), rr(88, 102), 37, 22 + t * 12 + rr(-3, 3), rr(-20, 20)); G.restore(); }
  });
  // ---- 0,512: mahogany: paired glossy leaflets on a rib
  const maho = (G, x, y, a, L, l) => { G.save(); G.translate(x, y); G.rotate(a); G.strokeStyle = '#7a6a3a'; G.lineWidth = 2.6; G.beginPath(); G.moveTo(0, 0); G.lineTo(L, 0); G.stroke(); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { G.save(); G.translate((L * (i + 0.7)) / 5.2, 0); G.rotate(s * rr(0.75, 1.05)); shadow(G, 0.42, 6); leaf(G, L * rr(0.36, 0.46), L * rr(0.085, 0.11), rr(76, 92), 38, l + rr(-3, 4), s * 9); G.restore(); } G.restore(); };
  cell(ug, 0, 512, 512, 512, (G) => { G.fillStyle = hsl(86, 34, 18); G.fillRect(-256, -256, 512, 512); for (let i = 0; i < 240; i++) maho(G, rr(-290, 250), rr(-280, 280), R() * 6.28, rr(110, 150), 17 + (i / 240) * 12); }, 0);
  cell(g, 0, 512, 512, 512, (G) => { for (let k = 0; k < 40; k++) { const t = k / 39, a = k * 2.39996, r0 = (1 - t) * 130; maho(G, Math.cos(a) * r0, Math.sin(a) * r0, a + rr(-0.8, 0.8), rr(120, 165), 24 + t * 11); } });
  // ---- 512,512 (256): bougainvillea; 768,512 (256): marigold; 512,768: rain-tree crown seen from far is not needed, so clipped hedge there (256)
  const bract = (G, x, y, s) => { const h = rr(312, 334), a = R() * 6.28; for (let k = 0; k < 3; k++) { G.save(); G.translate(x, y); G.rotate(a + k * 2.09); G.fillStyle = hsl(h, 66, rr(40, 58)); G.beginPath(); G.moveTo(0, 0); G.bezierCurveTo(s * 0.2, -s * 0.75, s * 0.95, -s * 0.5, s, 0); G.bezierCurveTo(s * 0.95, s * 0.5, s * 0.2, s * 0.75, 0, 0); G.fill(); G.restore(); } G.fillStyle = '#efe6c0'; G.beginPath(); G.arc(x, y, s * 0.13, 0, 7); G.fill(); };
  const mixed = (G, n, k, w) => { for (let i = 0; i < n; i++) { const a = i * 2.39996, d = w * Math.sqrt(1 - i / n); G.save(); G.translate(Math.cos(a) * d, Math.sin(a) * d); G.rotate(a + rr(-1, 1)); shadow(G, 0.4, 4); leaf(G, rr(24, 38), rr(8, 11), rr(80, 98), 38, 22 + (i / n) * 14, rr(-4, 4)); G.restore(); if (i % k === 0) { G.save(); shadow(G, 0.3, 3); bract(G, Math.cos(a) * d + rr(-8, 8), Math.sin(a) * d + rr(-8, 8), rr(13, 19)); G.restore(); } } };
  cell(ug, 512, 512, 256, 256, (G) => { G.fillStyle = hsl(320, 40, 26); G.fillRect(-128, -128, 256, 256); for (let i = 0; i < 190; i++) { G.save(); G.translate(rr(-140, 140), rr(-140, 140)); G.rotate(R() * 6.28); leaf(G, 34, 11, 88, 36, 20 + i * 0.05); G.restore(); if (i % 3) bract(G, rr(-130, 130), rr(-130, 130), 15); } }, 0);
  cell(g, 512, 512, 256, 256, (G) => mixed(G, 190, 2, 104));
  const gada = (G, x, y, s, h) => { for (let k = 0; k < 4; k++) { const q = s * (1 - k * 0.22); G.fillStyle = hsl(h + k * 3, 92, 44 + k * 5); G.beginPath(); for (let i = 0; i < 12; i++) { const a = i * 0.5236 + k * 0.3; G.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); G.lineTo(x + Math.cos(a + 0.26) * q * 0.82, y + Math.sin(a + 0.26) * q * 0.82); } G.fill(); } };
  cell(ug, 768, 512, 256, 256, (G) => { G.fillStyle = hsl(80, 36, 22); G.fillRect(-128, -128, 256, 256); }, 0);
  cell(g, 768, 512, 256, 256, (G) => { // plants stand on the bottom edge
    for (let i = 0; i < 130; i++) { G.save(); G.translate(rr(-104, 104), 128 - rr(0, 150) * (1 - Math.abs(rr(-1, 1)) * 0.3)); G.rotate(-1.57 + rr(-1.3, 1.3)); leaf(G, rr(24, 44), rr(4, 7), rr(84, 100), 40, 22 + (i / 130) * 14); G.restore(); }
    for (let i = 0; i < 26; i++) { G.save(); shadow(G, 0.35, 3); gada(G, rr(-104, 104), 128 - rr(52, 196), rr(11, 16), R() < 0.55 ? 30 : 46); G.restore(); }
  });
  for (const G of [ug, g]) cell(G, 512, 768, 256, 256, (K) => { K.fillStyle = hsl(86, 34, 17); K.fillRect(-128, -128, 256, 256); for (let i = 0; i < 560; i++) { K.save(); K.translate(rr(-140, 140), rr(-140, 140)); K.rotate(R() * 6.28); shadow(K, 0.4, 4); leaf(K, rr(18, 30), rr(6, 8.5), rr(72, 92), 38, 19 + (i / 560) * 17, rr(-3, 3)); K.restore(); } }, 0);
  // ---- 768,768: eight flat paint swatches, 128 x 64 each: white, black, yellow, green, red ochre, steel grey, concrete, soil
  ['#d8d2c2', '#2b2a29', '#d9a520', '#2f6b48', '#a8432c', '#8b8f90', '#a19b8d', '#7d6448'].forEach((k, i) => { for (const G of [ug, g]) { const x = 768 + (i % 2) * 128, y = 768 + (i >> 1) * 64; G.fillStyle = k; G.fillRect(x, y, 128, 64); if (G === ug) continue; G.save(); G.beginPath(); G.rect(x, y, 128, 64); G.clip(); for (let q = 0; q < 90; q++) { G.fillStyle = R() < 0.5 ? 'rgba(255,240,215,.08)' : 'rgba(30,20,10,.10)'; G.fillRect(x + R() * 128, y + R() * 64, rr(2, 26), rr(1, 5)); } G.restore(); } });
  return { url: c.toDataURL('image/png'), under: u.toDataURL('image/png') };
}
