/** The life clock's bookkeeping: every loss and gain is shown once, whichever of the two reports comes first. npx tsx dev/chars-books.ts */
import * as THREE from 'three';
Object.assign(THREE.TextureLoader.prototype, { loadAsync: async () => new THREE.Texture() });
const { preload } = await import('../src/assets'); await preload(['tex/char-digits.webp']);
const { LifeClock } = await import('../src/render/char/lifeclock'); type W = Parameters<InstanceType<typeof LifeClock>['update']>[1];
const w: W = { x: 0, y: 0, z: 0, chest: 1.3, yaw: 0, lamp: new THREE.Vector3(), local: new THREE.Vector3(), dist: 5, own: false, dead: false, hidden: false, ads: false, flow: false };
type Step = [at: number, what: 'set' | 'gain' | 'lose', s: number]; let bad = 0;
function run(name: string, steps: Step[], end: number, minus: number, plus: number) {
  const c = new LifeClock(new Float32Array(16), 0), seen: Record<string, number> = { '-1': 0, '1': 0 }; c.setTime(200);
  const react = (c as unknown as { react(s: number, k: number): void }).react.bind(c); (c as unknown as { react(s: number, k: number): void }).react = (s, k) => { seen[k] += s; react(s, k); };
  let i = 0; for (let t = 0; t < 4; t += 1 / 60) { while (i < steps.length && steps[i][0] <= t) { const [, k, s] = steps[i++]; if (k === 'set') c.setTime(s); else c[k](s); } c.update(1 / 60, w); }
  const ok = Math.abs(c.state.time - end) < 1.01 && Math.abs(seen[-1] - minus) < 2 && Math.abs(seen[1] - plus) < 2 && c.state.shown === c.state.time; if (!ok) bad++;
  console.log(ok ? 'ok ' : 'BAD', name, `time ${c.state.time} (${end}) lost ${seen[-1]} (${minus}) won ${seen[1]} (${plus})`); c.dispose();
}
run('told, then reported', [[0.5, 'lose', 55], [0.6, 'set', 145], [1.6, 'set', 144]], 144, 55, 0);
run('reported, then told', [[0.5, 'set', 145], [0.55, 'lose', 55], [1.6, 'set', 144]], 144, 55, 0);
run('reported only', [[0.5, 'set', 145], [1.6, 'set', 144]], 144, 55, 0);
run('told only', [[0.5, 'lose', 55]], 200, 55, 0);
run('ticking', [[0.5, 'set', 199], [1.5, 'set', 198], [2.5, 'set', 196]], 196, 0, 0);
run('burst, mixed', Array.from({ length: 10 }, (_, i): Step[] => [[0.5 + i * 0.07, 'lose', 8], ...(i % 3 === 2 ? [[0.52 + i * 0.07, 'set', 200 - 8 * (i + 1)] as Step] : [])]).flat().concat([[1.3, 'set', 120]]), 120, 80, 0);
run('both ways at once', [[0.5, 'gain', 55], [0.5, 'lose', 30], [0.58, 'set', 225]], 225, 30, 55);
run('late report', [[0.5, 'gain', 90], [1.3, 'set', 289]], 289, 0, 90);
{ // while the figures flash and tear, the projection still has to follow its wearer
  const c = new LifeClock(new Float32Array(16), 0), q = { ...w, own: true, dist: 3 }; c.setTime(200); let off = 0;
  for (let i = 0; i < 120; i++) { if (i % 5 === 0) c.lose(9); q.x = i * 0.1; c.update(1 / 60, q); off = Math.max(off, Math.abs((c as unknown as { bx: number }).bx - q.x)); }
  if (off > 1e-6) bad++; console.log(off > 1e-6 ? 'BAD' : 'ok ', 'follows the wearer under fire, off by', off);
}
if (bad) process.exit(1);
