/** Several traces of one and the same match (dev/botsim.ts --trace=...): the lowest time of every tick, free of what other programs did. */
import { readFileSync } from 'node:fs';
const runs = process.argv.slice(2).map((f) => JSON.parse(readFileSync(f, 'utf8')) as { ai: number[]; all: number[]; key: string });
if (new Set(runs.map((r) => r.key)).size > 1) throw new Error('these are different matches: ' + runs.map((r) => r.key).join(' | '));
for (const k of ['ai', 'all'] as const) {
  const best = runs[0][k].map((_, i) => Math.min(...runs.map((r) => r[k][i]))), after = best.slice(200), s = after.slice().sort((a, b) => a - b), q = (p: number) => s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(3);
  console.log(`${k === 'ai' ? 'brains    ' : 'whole tick'} avg ${(after.reduce((a, b) => a + b, 0) / after.length).toFixed(3)} ms, p95 ${q(0.95)}, p99 ${q(0.99)}, max ${q(1)}, over 8 ms: ${after.filter((v) => v > 8).length} of ${after.length}; first tick ${best[0].toFixed(1)}`);
}
