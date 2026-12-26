/**
 * Who is playing right now and who has been here, for the owner's page (/live). It only looks at the open seats once a second and changes nothing in the
 * game. Kept: the name a player gave himself, phone or computer, when he came, how long he stayed, his kills and a random number his browser made up,
 * so that somebody who comes twice counts once. Not kept: his address.
 */
import type { Host } from './host';

/** One line of the list. `me`: the browser's random number. `until`: last seen. `on`: still here. */
export interface Visit { id: string; me: string; name: string; phone: boolean; room: boolean; at: number; until: number; kills: number; on: boolean }
interface Here { v: Visit; seen: number; life: number; lifeKills: number; before: number; saved: number }
/** A short loss of the line, or the planned change of the socket, is not a new visit. */
const GONE = 45e3;
/** What a player who is still here has done so far is written down this often, in case the server ends without a word. */
const SAVE = 600e3;
const KEEP = 7 * 864e5, MOST = 20000, DAY = 864e5, DHAKA = 6 * 36e5;
/** The start of the day in Dhaka. */
export const dayOf = (t: number) => Math.floor((t + DHAKA) / DAY) * DAY - DHAKA;

export class Visits {
  /** Oldest first. */
  readonly list: Visit[] = [];
  private here = new Map<string, Here>();
  private n = 0;
  private boot = Math.random().toString(36).slice(2, 8);
  /** save: takes one line of text for the file; without it the list lives as long as the process. */
  constructor(private host: () => Host | null, private save?: (line: string) => void, lines: string[] = [], private clock: () => number = Date.now) {
    const by = new Map<string, Visit>(), old = clock() - KEEP;
    for (const l of lines) {
      try {
        const q = JSON.parse(l) as Partial<Visit>; if (typeof q.id !== 'string') continue;
        const v = by.get(q.id) ?? { id: q.id, me: '', name: '', phone: false, room: false, at: 0, until: 0, kills: 0, on: false };
        by.set(q.id, Object.assign(v, q, { on: false }));
      } catch { /* half a line, written while the power went */ }
    }
    for (const v of by.values()) if (v.at > old && v.until >= v.at) this.list.push(v);
    this.list.sort((a, b) => a.at - b.at);
  }
  private write(h: Here, t: number) { h.saved = t; const { on: _, ...v } = h.v; this.save?.(JSON.stringify(v)); }

  /** Once a second. */
  look() {
    const t = this.clock();
    for (const s of this.host()?.seated ?? []) {
      const c = s.conn; if (!c?.hello || !c.sid) continue;
      let h = this.here.get(c.sid);
      if (!h) {
        const v: Visit = { id: `${this.boot}${(++this.n).toString(36)}`, me: s.me || c.sid.slice(0, 16), name: '', phone: s.phone, room: s.room, at: t, until: t, kills: 0, on: true };
        this.here.set(c.sid, h = { v, seen: t, life: 0, lifeKills: 0, before: 0, saved: 0 }); this.list.push(v);
      }
      h.seen = h.v.until = t;
      if (c.landed || s.room) h.v.name = c.name;
      // kills are counted per life in the game and per visit here
      const f = c.ent; if (f) { if (f.id !== h.life || f.kills < h.lifeKills) { h.before += h.lifeKills; h.life = f.id; } h.lifeKills = f.kills; h.v.kills = h.before + h.lifeKills; }
      if (h.v.name && (!h.saved || t - h.saved > SAVE)) this.write(h, t);
    }
    for (const [sid, h] of this.here) if (t - h.seen > GONE) this.end(sid, h, t);
    if (this.list.length > MOST || (this.list[0] && !this.list[0].on && this.list[0].at < t - KEEP)) this.list.splice(0, Math.max(1, this.list.length - MOST));
  }
  private end(sid: string, h: Here, t: number) { h.v.on = false; this.here.delete(sid); if (h.v.name) this.write(h, t); }
  /** Is anybody still being followed? */
  get busy() { return this.here.size > 0; }
  /** The server is about to stop. */
  close() { const t = this.clock(); for (const [sid, h] of this.here) this.end(sid, h, t); }

  /** Everything the page shows. */
  report() {
    const t = this.clock(), today = dayOf(t), on = [...this.here.values()].filter((h) => t - h.seen < 5000).map((h) => h.v), day = this.list.filter((v) => v.until >= today);
    // the most people at the same moment: walk through all comings and goings of the day
    let n = 0, peak = 0, peakAt = 0;
    for (const [at, d] of day.flatMap((v): [number, number][] => [[Math.max(v.at, today), 1], [v.on ? 9e15 : v.until, -1]]).sort((a, b) => a[0] - b[0] || a[1] - b[1])) if ((n += d) > peak) { peak = n; peakAt = at; }
    const row = (v: Visit) => ({ name: v.name, phone: v.phone, room: v.room, at: v.at, sec: Math.round((v.until - v.at) / 1000), kills: v.kills });
    return {
      /** Which server says this, and who was here today (short, only to count): a page that hears several servers adds them up. */
      srv: this.boot, who: [...new Set(day.map((v) => v.me.slice(0, 8)))],
      now: t, live: on.length, phones: on.filter((v) => v.phone).length, inRooms: on.filter((v) => v.room).length, kept: !!this.save,
      today: { people: new Set(day.map((v) => v.me)).size, visits: day.length, peak, peakAt, sec: Math.round(day.reduce((s, v) => s + (v.until - Math.max(v.at, today)) / 1000, 0)) },
      on: on.sort((a, b) => b.at - a.at).slice(0, 300).map(row), before: this.list.filter((v) => !v.on && v.name).slice(-100).reverse().map(row),
    };
  }
}
