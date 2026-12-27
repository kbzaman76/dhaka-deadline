/** Keeps the matches of this process ticking in real time while somebody is connected (or always, on a long-running server). */
import { DT, MAX_HUMANS, PROTOCOL } from '../shared/constants';
import { goodCode, newCode } from '../shared/room';
import type { NoRoom, S2C } from '../shared/protocol';
import { World, type Conn } from './world';

type Send = (d: string | Uint8Array) => void;
/** `full` = turned away because the whole process is at its limit. */
type Close = (full?: boolean) => void;
const FRAME = DT * 1000;
/** Seconds an extra match stays open after its last player left: longer than a lost player's state is kept for him. */
const LINGER = 60;

/** The same for a private room. Its link opens it again whenever somebody uses it. */
const ROOM_LINGER = 600;
/** Rooms one address may open in a row: then one more every 50 s. It may hold as many at a time, or half of all: a mobile operator hides thousands behind one. */
const ROOMS_EACH = 12;
/**
 * Codes that lead nowhere, per address: 40 in a row, then one every 15 s. There are 28 million real codes, so whoever
 * tries them out needs months for one room that is open right now.
 */
const WRONG_EACH = 40;
/** The address is unknown (a proxy that does not pass it on, the home network): then many people share these limits. */
const UNKNOWN = 8;

/**
 * One match. `due` is when its next tick is owed; each match has its own place inside the 50 ms frame.
 * `rest`: nobody there for a while, so it stands still since then and costs nothing.
 */
interface Slot { w: World; due: number; ms: number; failed: number; emptyAt: number; rest: number; room: string; ip: string }
/** Counts something per address and forgets it at a steady pace. */
class Tally {
  private m = new Map<string, { n: number; at: number }>();
  constructor(private cap: number, private every: number) {}
  private left(ip: string, t: number) { const e = this.m.get(ip); return (ip ? this.cap : this.cap * UNKNOWN) - (e ? Math.max(0, e.n - (t - e.at) / this.every) : 0); }
  full(ip: string, t: number) { return this.left(ip, t) < 1; }
  add(ip: string, t: number) {
    if (this.m.size > 5000) for (const [k, e] of this.m) if (t - e.at > this.cap * this.every) this.m.delete(k);
    const cap = ip ? this.cap : this.cap * UNKNOWN;
    this.m.set(ip, { n: Math.min(cap, cap - this.left(ip, t) + 1), at: t });
  }
}

/** One socket. Which match it belongs to is only known once it has said who it is. */
export class Seat {
  conn: Conn | null = null;
  readonly since: number;
  /** For the owner's list of visits: the random number of his browser, and whether he is in a private room. */
  me = ''; room = false;
  constructor(private h: Host, readonly send: Send, readonly shut: Close, now: number, readonly ip: string, readonly phone = false) { this.since = now; }
  receive(d: string | Uint8Array) { if (this.conn) this.conn.receive(d); else this.h.greet(this, d); }
  close() { this.h.seated.delete(this); if (this.conn) this.conn.close(); else this.h.lobby.delete(this); }
}

export class Host {
  readonly slots: Slot[] = [];
  readonly lobby = new Set<Seat>();
  /** Everybody who has been given a match and whose socket is open. */
  readonly seated = new Set<Seat>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private asleep = 0;
  /** Void tickets, shared: a life that ended in one match must not go on in the next. */
  private spent = new Map<string, number>();
  private wrong = new Tally(WRONG_EACH, 15000);
  private opened = new Tally(ROOMS_EACH, 50000);

  constructor(private o: { always?: boolean; maxAge?: number; sign?: (b: string) => string; clock?: () => number; max?: number; /** other processes answer at the same address */ many?: boolean }) {
    if (o.always) this.wake();
  }
  private clock() { return this.o.clock ? this.o.clock() : performance.now(); }
  /** The first match. It never closes. */
  get world(): World | null { return this.slots[0]?.w ?? null; }
  get people() { return this.slots.reduce((n, s) => n + s.w.people, 0); }
  get max() { return this.o.max ?? 1e9; }
  /** Rooms of this process at a time. An empty one costs memory only. */
  get maxRooms() { return Math.max(10, Math.ceil(Math.min(this.max, 1000) / 3)); }

  private open(room = '', ip = ''): Slot {
    // random, not the time: two instances started in the same second must not be the same world
    const s: Slot = { w: new World({ seed: Math.floor(Math.random() * 0x7fffffff), sign: this.o.sign, maxAge: this.o.maxAge, spent: this.spent, many: this.o.many, ...(room ? { room, bots: false } : {}) }), due: 0, ms: 0, failed: 0, emptyAt: 0, rest: 0, room, ip };
    for (let i = 0; i < 40; i++) this.tick(s); // two seconds in, so the first frame is already mid-action
    s.ms = 0;
    // its ticks go into the middle of the widest gap between the others, so that no two matches want the processor at once
    const t = this.clock(), at = this.slots.filter((q) => !q.rest).map((q) => ((q.due % FRAME) + FRAME) % FRAME).sort((a, b) => a - b);
    let place = t % FRAME, wide = 0;
    at.forEach((a, i) => { const gap = (at[i + 1] ?? at[0] + FRAME) - a; if (gap > wide + 0.01) { wide = gap; place = a + gap / 2; } });
    s.due = t + ((((place - t) % FRAME) + FRAME) % FRAME); s.emptyAt = t;
    return s;
  }
  private wake() {
    if (this.timer) return;
    const t = this.clock();
    if (!this.slots.length) this.slots.push(this.open());
    else {
      this.sweep(t, this.asleep);
      for (const s of this.slots) if (!s.rest) { try { s.w.skip(Math.min(3600, (t - this.asleep) / 1000)); } catch (e) { console.error('skip error', e); } s.due += Math.ceil(Math.max(0, t - s.due) / FRAME) * FRAME; }
    }
    this.timer = setTimeout(this.loop, 0);
  }
  /** An error in here would take the process down, and everybody's match with it. */
  private tick(s: Slot) {
    const t = performance.now();
    try { s.w.tick(); s.failed = 0; } catch (e) { if (s.failed++ % 20 === 0) console.error('tick error', e); }
    const d = performance.now() - t;
    s.ms = s.ms ? s.ms + (d - s.ms) * 0.01 : d;
  }
  private loop = () => {
    const t = this.clock();
    // one match per turn, the most overdue first: sockets are served in between
    const on = this.slots.filter((q) => !q.rest), s = on.length ? on.reduce((a, b) => (b.due < a.due ? b : a)) : null;
    if (s && s.due <= t) {
      const late = t - s.due;
      if (late > 3000) { try { s.w.skip(late / 1000); } catch (e) { console.error('skip error', e); } s.due += Math.floor(late / FRAME) * FRAME; } // the platform froze us
      else if (late > 300) s.due += Math.floor((late - 300) / FRAME) * FRAME;
      for (; s.due <= t; s.due += FRAME) this.tick(s);
      if (s.failed > 40) this.renew(s);
      this.sweep(t);
    }
    for (const q of this.lobby) if (t - q.since > 10000) { this.lobby.delete(q); q.shut(); }
    if (!this.o.always && !this.lobby.size && this.slots.every((q) => !q.w.conns.size)) { this.timer = null; this.asleep = t; return; }
    this.timer = setTimeout(this.loop, Math.max(0, Math.min(t + FRAME, ...this.slots.map((q) => (q.rest ? Infinity : q.due))) - this.clock()));
  };
  /** Matches that have been empty for a while: extra ones close, the others stand still unless this server never sleeps. */
  private sweep(t: number, since = t) {
    for (let i = this.slots.length - 1; i >= 0; i--) {
      const s = this.slots[i];
      if (s.w.conns.size) s.emptyAt = 0; else if (!s.emptyAt) s.emptyAt = since;
      const empty = s.emptyAt ? (t - s.emptyAt) / 1000 : 0;
      if (i && empty > (s.room ? ROOM_LINGER : LINGER)) this.slots.splice(i, 1);
      else if (empty > LINGER && !s.rest && (s.room || !this.o.always)) s.rest = since;
    }
  }
  /** Somebody is going in: catch up on the time it stood still. */
  private rouse(w: World): World {
    const s = this.slots.find((q) => q.w === w), t = this.clock();
    if (s?.rest) { try { w.skip(Math.min(3600, (t - s.rest) / 1000)); } catch (e) { console.error('skip error', e); } s.due += Math.ceil(Math.max(0, t - s.due) / FRAME) * FRAME; s.rest = 0; }
    return w;
  }
  /** Two seconds of nothing but errors: this world will not recover. Players dial again by themselves and bring their tickets. */
  private renew(s: Slot) {
    const old = s.w, q = this.open(s.room, s.ip);
    s.w = q.w; s.failed = 0; s.emptyAt = 0;
    for (const c of [...old.conns]) c.closeFn();
  }

  join(send: Send, close: Close, ip = '', phone = false): Seat {
    this.wake();
    const s = new Seat(this, send, close, this.clock(), ip, phone);
    this.lobby.add(s);
    return s;
  }
  /** The first words of a socket decide where it goes. */
  greet(s: Seat, d: string | Uint8Array) {
    if (typeof d !== 'string' || d.length > 2000 || !this.lobby.has(s)) return;
    let m: { t?: unknown; v?: unknown; sid?: unknown; ticket?: unknown; room?: unknown; open?: unknown; me?: unknown } | null;
    try { m = JSON.parse(d); } catch { return; }
    if (m?.t !== 'hello') return;
    this.lobby.delete(s);
    const sid = typeof m.sid === 'string' ? m.sid : '';
    // an older page is told so by any world
    const w = m.room !== undefined && m.v === PROTOCOL ? this.room(s.ip, typeof m.room === 'string' ? m.room : '', !!m.open, sid) : this.place(sid, typeof m.ticket === 'string' ? m.ticket : '');
    if (typeof w === 'string') { s.send(JSON.stringify([{ t: 'noroom', why: w } satisfies S2C])); s.shut(); return; }
    if (!w) { s.shut(true); return; }
    if (typeof m.me === 'string' && /^[a-z0-9]{8,32}$/.test(m.me)) s.me = m.me;
    s.room = this.slots.some((q) => q.w === w && q.room); this.seated.add(s);
    s.conn = this.rouse(w).connect(s.send, s.shut);
    s.conn.receive(d);
  }
  private place(sid: string, ticket: string): World | null {
    const room = (w: World) => w.people < MAX_HUMANS, worlds = this.slots.filter((s) => !s.room).map((s) => s.w);
    // his body or his open socket is somewhere: there, whatever the numbers say
    const here = sid ? worlds.find((w) => w.holds(sid) === 2) : undefined;
    if (here) return here;
    const kept = sid ? worlds.find((w) => w.holds(sid) === 1) : undefined;
    if (kept && room(kept)) return kept;
    if (this.people >= this.max) return null;
    let to = worlds.find((w) => w.id === ticketWorld(ticket) && room(w));
    if (!to) for (const w of worlds) if (room(w) && (!to || w.people > to.people)) to = w;
    if (!to) { const s = this.open(); this.slots.push(s); to = s.w; }
    if (kept) kept.passOn(sid, this.rouse(to));
    return to;
  }
  /** The way into a private room, or why there is none. `code` 'new' makes one; `force` opens it here although another server may have it. */
  private room(ip: string, code: string, force: boolean, sid: string): World | NoRoom {
    const t = this.clock();
    if (code !== 'new') {
      const s = this.slots.find((q) => q.room === code), had = s && sid ? s.w.holds(sid) : 0;
      if (s && (had === 2 || (had && s.w.people < MAX_HUMANS))) return s.w; // he belongs there, whatever others at his address have tried
      if (this.wrong.full(ip, t)) return 'wait'; // before looking: a right guess must not give itself away
      if (s) return s.w.people >= MAX_HUMANS ? 'full' : this.people >= this.max ? 'busy' : s.w;
      this.wrong.add(ip, t);
      if (!goodCode(code)) return 'code';
      if (this.o.many && !force) return 'away';
    }
    if (this.people >= this.max || this.opened.full(ip, t)) return 'busy';
    const rooms = this.slots.filter((q) => q.room), mine = rooms.filter((q) => q.ip === ip);
    for (const [list, max] of [[mine, ip ? Math.max(ROOMS_EACH, Math.ceil(this.maxRooms / 2)) : this.maxRooms], [rooms, this.maxRooms]] as const) if (list.length >= max) {
      // one that stands empty can go: its link opens it again
      const old = list.filter((q) => q.rest).sort((a, b) => a.rest - b.rest)[0];
      if (!old) return 'busy';
      this.slots.splice(this.slots.indexOf(old), 1);
    }
    this.opened.add(ip, t);
    let name = code;
    while (name === 'new' || (code === 'new' && this.slots.some((q) => q.room === name))) name = newCode();
    const s = this.open(name, ip);
    this.slots.push(s);
    return s.w;
  }
  health() {
    const r = (v: number) => +v.toFixed(3);
    const worlds = this.slots.map(({ w, ms, room }) => ({ id: w.id, room: !!room, players: w.humans, fighters: w.fighters.size, conns: w.conns.size, msPerTick: r(ms) }));
    const sum = (k: 'players' | 'fighters' | 'conns' | 'msPerTick') => worlds.reduce((n, w) => n + w[k], 0);
    return { ok: true, players: sum('players'), max: this.o.max ?? 0, rooms: this.slots.filter((s) => s.room).length, fighters: sum('fighters'), conns: sum('conns') + this.lobby.size, msPerTick: r(sum('msPerTick')), worlds };
  }
}
/** Only a hint where to send him; whether the ticket is good is for the world to decide. */
function ticketWorld(t: string): string {
  try { return String((JSON.parse(t.slice(t.indexOf('.') + 1)) as { u?: unknown }).u ?? ''); } catch { return ''; }
}
