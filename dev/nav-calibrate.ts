/** Several agents share this PC. How many times slower than on a quiet core a fixed piece of work runs right now (1 = quiet). */
const QUIET_MS = 0.87; // best ever seen on the Ryzen 7 5700G
const a = new Int32Array(1 << 18);
function work(s: number): number {
  for (let i = 0; i < 100000; i++) { s = (Math.imul(s, 1103515245) + 12345) | 0; a[(s >>> 8) & 262143] = s ^ i; }
  return s;
}
export function calibrate(): number {
  let s = 1;
  for (let k = 0; k < 60; k++) s = work(s);
  const t: number[] = [];
  for (let k = 0; k < 40; k++) { const t0 = performance.now(); for (let q = 0; q < 8; q++) s = work(s); t.push(performance.now() - t0); }
  return t.sort((x, y) => x - y)[20] / QUIET_MS + (s === 0.5 ? 1 : 0);
}
