// in-page autopilot: buys a rifle, hunts the nearest fighter. For tests only.
(() => {
  const g = window.game, t = g.ui.touch, L = (window.__log = []);
  const orig = g.link.onMsg;
  g.link.onMsg = (m) => { if (['kill', 'dead', 'spawned', 'bought', 'no', 'got', 'drop', 'rift', 'hit', 'hurt'].includes(m.t) && (m.t !== 'kill' || m.k === g.id || m.v === g.id)) L.push([+g.time.toFixed(1), m.t, m.id ?? m.why ?? m.k ?? '', m.s ?? m.n ?? m.d ?? '']); orig(m); };
  window.__auto = { on: true, god: false };
  let stuck = 0, lx = 0, lz = 0, turn = 0, pt = 0;
  setInterval(() => {
    if (!window.__auto.on || g.phase !== 'alive') { t.fire = false; return; }
    const me = g.me, C = g.d.map.col, cam = g.camPos;
    let best = null, bd = 1e9, near = null, nd = 1e9;
    for (const r of g.remotes.values()) {
      const d = Math.hypot(r.x - me.x, r.z - me.z); if (d < nd) { nd = d; near = r; }
      if (d < bd && d < 90 && C.clear(me.x, me.y + 1.5, me.z, r.x, r.y + 1.2, r.z)) { bd = d; best = r; }
    }
    const aim = (r, h) => { const dx = r.x - cam.x, dy = r.y + h - cam.y, dz = r.z - cam.z; const y = Math.atan2(-dx, -dz), p = Math.atan2(dy, Math.hypot(dx, dz)); let q = y - g.yaw; q = Math.atan2(Math.sin(q), Math.cos(q)); g.yaw += q * 0.5; g.pitch += (p - g.pitch) * 0.5; return Math.abs(q); };
    if (best) { const e = aim(best, 1.15); t.fire = e < 0.06; t.mz = bd > 25 ? 0.7 : 0; t.mx = Math.sin(g.time * 2) > 0 ? 0.6 : -0.6; t.sprint = false; }
    else { t.fire = false; t.mx = 0; t.mz = 1; t.sprint = true; if (near) { if (turn > 0) { turn -= 0.05; } else aim(near, 1.2); } }
    pt += 0.05; if (pt > 1) { pt = 0; if (Math.hypot(me.x - lx, me.z - lz) < 0.7 && !best) { turn = 1.4; g.yaw += 1.3 + Math.random(); t.jump = true; setTimeout(() => (t.jump = false), 120); stuck++; } lx = me.x; lz = me.z; }
  }, 50);
  window.__stuck = () => stuck;
})();
