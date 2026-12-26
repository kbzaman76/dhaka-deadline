/** Checks the metro line data and timetable: npx tsx dev/metro-check.ts */
import { DECK_Y, HEADWAY, METRO_LEN, ROUND, STATIONS, TRAINS, TRAIN_HALF, metroAt, metroNear, trackU, trainDamage, trainsAt, type TrainPos } from '../shared/map/dhaka/train-path';
let bad = 0; const ok = (c: boolean, s: string) => { if (!c) { bad++; console.log('FAIL', s); } };
let worst = 0, len = 0; let a = metroAt(0); for (let s = 0.5; s <= METRO_LEN; s += 0.5) { const b = metroAt(s, { x: 0, z: 0, tx: 1, tz: 0 }); const d = Math.hypot(b.x - a.x, b.z - a.z); len += d; worst = Math.max(worst, Math.abs(d - 0.5)); a = b; const q = metroNear(b.x - b.tz * 1.5, b.z + b.tx * 1.5); ok(s < 9 || s > METRO_LEN - 24 || Math.abs(q.s - s) < 0.4 && Math.abs(q.u - 1.5) < 0.06, `near ${s} -> ${q.s.toFixed(2)} ${q.u.toFixed(2)}`); }
console.log(`line ${METRO_LEN} m, measured ${len.toFixed(1)}, step error ${worst.toFixed(3)}; round trip ${ROUND.toFixed(1)} s, ${TRAINS} trains, every ${HEADWAY} s`);
// smooth motion, no two trains in the same place on the same track, stops at each station
const L: TrainPos[] = [], last = new Map<number, number>(), stops: Record<string, number[]> = {}; let jump = 0, close = 1e9, was = new Map<number, number>();
for (let t = 1000; t < 1000 + ROUND + 160; t += 0.05) {
  const n = trainsAt(t, L);
  for (let i = 0; i < n; i++) { const p = L[i], o = last.get(p.id); if (o !== undefined) jump = Math.max(jump, Math.abs(p.s - o)); last.set(p.id, p.s); if (p.stop >= 0 && was.get(p.id) !== p.stop) (stops[STATIONS[p.stop].id + (p.dir > 0 ? ' >' : ' <')] ??= []).push(+t.toFixed(1)); was.set(p.id, p.stop);
    for (let j = 0; j < i; j++) { const q = L[j], gap = Math.abs(p.s - q.s) - 2 * TRAIN_HALF; if (gap < 0) { for (let s = Math.max(p.s, q.s) - TRAIN_HALF; s <= Math.min(p.s, q.s) + TRAIN_HALF; s += 2) close = Math.min(close, Math.abs(trackU(s, p.dir) - trackU(s, q.dir))); } } }
}
console.log('largest step in 0.05 s', jump.toFixed(2), 'm; least distance between the tracks of two trains side by side', close.toFixed(2)); ok(jump < 0.8, 'jump'); ok(close > 2.6, 'trains touch');
console.log(stops);
// the damage rule against a brute-force look
const t0 = performance.now(); let hits = 0; for (let i = 0; i < 20000; i++) { const p = metroAt((i * 7.7) % METRO_LEN), u = ((i * 0.37) % 6.4) - 3.2; if (trainDamage(5000 + i * 0.11, p.x - p.tz * u, DECK_Y, p.z + p.tx * u)) hits++; } console.log('trainDamage', ((performance.now() - t0) / 20).toFixed(2), 'us each, hit share', (hits / 20000).toFixed(3));
for (let s = 0; s < METRO_LEN; s += 3) for (const u of [-2.9, 2.9]) { const p = metroAt(s); for (let t = 0; t < 75; t += 1.3) ok(!trainDamage(t, p.x - p.tz * u, DECK_Y, p.z + p.tx * u), `hit at the parapet s ${s} u ${u}`); }
// where trains meet
const meet = new Set<number>(); for (let t = 2000; t < 2075; t += 0.1) { const n = trainsAt(t, L); for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (L[i].dir !== L[j].dir && Math.abs(L[i].s - L[j].s) < 1.5) meet.add(Math.round((L[i].s + L[j].s) / 60) * 30); } console.log('trains meet near s', [...meet].sort((x, y) => x - y).join(' '));
console.log(bad ? `NOT OK ${bad}` : 'ALL OK'); process.exit(bad ? 1 : 0);
