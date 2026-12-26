/**
 * Puts the director of server/ai/director.ts into the World for the simulator, exactly as described for server/world.ts.
 * Does nothing once world.ts calls it by itself.
 */
import { readFileSync } from 'node:fs';
import { directorFor } from '../server/ai/director';
import { World } from '../server/world';
import { PARA_START_Y } from '../shared/constants';
import { range } from '../shared/math';

export function stage(): string {
  if (readFileSync(new URL('../server/world.ts', import.meta.url), 'utf8').includes('directorFor')) return 'the world calls the director itself';
  const P = World.prototype as any;
  const dropIn = P.dropIn, spawnBot = P.spawnBot, second = P.second, enter = P.enter;
  P.dropIn = function (f: any, area: string | null) {
    if (!f.bot) return dropIn.call(this, f, area);
    const p = directorFor(this).dropPoint(this.rng);
    this.place(f, p.x, Math.max(0, this.map.terrain.height(p.x, p.z)) + PARA_START_Y * range(this.rng, 0.85, 1.05), p.z);
    f.m.para = true; f.m.grounded = false; f.yaw = p.yaw;
  };
  P.spawnBot = function (settled: boolean) {
    if (!settled) return spawnBot.call(this, false);
    const s = directorFor(this).seat(this.rng), all = this.spots;
    if (s) this.spots = [{ x: s.x, y: s.y, z: s.z }];
    spawnBot.call(this, true);
    this.spots = all;
  };
  P.enter = function (f: any) {
    enter.call(this, f);
    if (!f.bot) directorFor(this).welcome(f, this, this.rng);
  };
  P.second = function () { second.call(this); directorFor(this).retire(this); };
  P.openGround = function (minR: number) {
    const p = directorFor(this).eventPoint(this.rng, minR);
    return p ?? { x: 0, y: this.map.terrain.height(0, 0), z: 0 };
  };
  return 'director patched into the world';
}
