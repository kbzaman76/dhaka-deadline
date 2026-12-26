import { PROTOCOL } from '../../shared/constants';
import workerUrl from './local.worker.ts?worker&url';
import { cityBytes } from '../prep/city';
import { CITY } from '../prep/files';
import { MAP_NAME } from '../../shared/map';
import { MSG_SNAP, decodeSnap, type C2S, type NoRoom, type S2C, type Snapshot } from '../../shared/protocol';

/** The server is a newer build than this page: load the page again, but never in a loop (at most once a minute). */
function freshPage(): boolean {
  try {
    if (Date.now() - Number(sessionStorage.getItem('deadline.fresh') ?? 0) < 60000) return false;
    sessionStorage.setItem('deadline.fresh', String(Date.now()));
    location.reload();
    return true;
  } catch { return false; }
}
/** A random number that stays in this browser: the server counts people with it, it says nothing about them. */
function browserId(): string | undefined {
  try {
    let id = localStorage.getItem('deadline.me') ?? '';
    if (!/^[a-z0-9]{20}$/.test(id)) localStorage.setItem('deadline.me', id = Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => (b % 36).toString(36)).join(''));
    return id;
  } catch { return undefined; }
}
/** noroom: a private room could not be entered, see `why`. Nobody who came for his friends is put offline among bots. */
export type LinkState = 'idle' | 'connecting' | 'online' | 'offline' | 'lost' | 'noroom';
type Welcome = Extract<S2C, { t: 'welcome' }>;
const now = () => performance.now() / 1000;
/** Seconds without a single picture after which a socket counts as dead, whatever the browser says about it. */
const SILENCE = 4;
/** Seconds to keep calling after losing the server. The body and then its saved state wait there for longer than this (GHOST_SEC, KEEP_SEC). */
const PATIENCE = 30;
/** How often a room is asked for before it is opened on the server that answers: with several of them, friends may sit on another one. */
const ASK = 4;

/**
 * Where the match runs: VITE_GAME_SERVER at build time, for example wss://play.example.com/api/ws, or this page's own host.
 * Forgiving about how the address was typed, because a wrong one only shows as "no server" on the phone.
 */
export function serverUrl(set: string | undefined, page: { protocol: string; host: string }): string {
  const own = (page.protocol === 'https:' ? 'wss://' : 'ws://') + page.host + '/api/ws', s = set?.trim();
  if (!s) return own;
  try {
    const u = new URL(/^\w+:\/\//.test(s) ? s.replace(/^http/i, 'ws') : (page.protocol === 'https:' ? 'wss://' : 'ws://') + s);
    if (page.protocol === 'https:') u.protocol = 'wss:'; // browsers refuse an open socket on a secure page
    if (u.pathname === '/') u.pathname = '/api/ws';
    return u.href;
  } catch { return own; }
}

/**
 * Connection to the running match. Survives the host's 5-minute socket limit by dialling a second socket early and
 * switching over, reconnects with a signed ticket when dropped, and falls back to a world in a web worker.
 */
export class Link {
  state: LinkState = 'idle';
  ping = 0;
  world = '';
  /** The private room: its code, 'new' until the server has made one, '' = the open match. */
  room = '';
  why: NoRoom | 'net' = 'net';
  /** Several servers answer at this address, and another one may have the same room open. */
  many = false;
  /** Told on arrival, for the friends who are waiting in the room. */
  name = '';
  onMsg: (m: S2C) => void = () => {};
  onSnap: (s: Snapshot) => void = () => {};
  onState: (s: LinkState) => void = () => {};

  private ws: WebSocket | null = null;
  private worker: Worker | null = null;
  private sid = '';
  private ticket = '';
  private want = false;
  private tries = 0;
  private redialAt = 0;
  private redialTry = 0;
  private asks = 0;
  private next: WebSocket | null = null;
  private pingT = 0;
  private local = workerUrl;
  private retry: ReturnType<typeof setTimeout> | undefined;
  /** Counts starts and stops, so that a socket opened for an earlier game can tell that nobody waits for it. */
  private run = 0;
  private lostAt = 0; private heard = 0; private beatAt = 0;
  private rtt = 0; private asked = 0; // ms; time of the oldest ping without an answer
  private pic = 0; // world time of the newest picture
  private forced = false; private seenAt = 0; // offline by choice; when the server last answered while playing offline
  // world clock estimate, see tell()
  private off = 0; private offSet = false; private best = 0; private was = 0; private winT = 0; private low = 0;

  constructor(private url = serverUrl(import.meta.env.VITE_GAME_SERVER, location)) {
    setInterval(() => this.beat(), 1000);
    globalThis.addEventListener?.('online', () => { if (this.state === 'lost' && this.retry) { clearTimeout(this.retry); this.retry = undefined; this.dial(); } });
    // the offline island is needed exactly when the network is gone, so fetch it while there is one
    if (import.meta.env.PROD) globalThis.addEventListener('dd-world', () => setTimeout(() => void fetch(workerUrl).then((r) => (r.ok ? r.blob() : Promise.reject(r.status))).then((b) => { this.local = URL.createObjectURL(b); }).catch(() => {}), 2500), { once: true }); // not while the world itself is still on its way
  }
  /** World time at the moment the freshest data was produced. */
  worldNow() { return now() + this.off; }
  get live() { return this.state === 'online' || this.state === 'offline'; }

  start(forceOffline = false, room = '') {
    if (this.want) return;
    this.want = true; this.room = room; this.asks = 0; this.tries = 0; this.run++; this.lostAt = now(); this.forced = forceOffline;
    if (forceOffline && !room) this.goOffline(); else { this.set('connecting'); this.dial(); }
  }
  stop() { this.halt(); this.room = ''; this.set('idle'); }
  private halt() {
    this.want = false; this.run++;
    clearTimeout(this.retry); this.retry = undefined;
    this.next?.close(); this.next = null;
    this.hang();
    this.worker?.terminate(); this.worker = null;
    this.ticket = ''; this.sid = ''; this.world = ''; this.offSet = false; this.redialAt = 0; this.redialTry = 0; this.seenAt = 0;
  }
  send(m: C2S) {
    // a new life on the local copy, and the real island answered a moment ago: drop there instead (the game asks again once connected)
    if (m.t === 'spawn' && this.worker && this.seenAt && now() - this.seenAt < 90) {
      this.worker.terminate(); this.worker = null; this.world = ''; this.seenAt = 0; this.tries = 0;
      this.set('connecting'); this.dial();
      return;
    }
    this.raw(JSON.stringify(m));
  }
  sendBin(b: Uint8Array) { this.raw(b); }
  /** Drop the current socket without treating it as a loss. */
  private hang() {
    const w = this.ws; this.ws = null;
    if (w) { w.onclose = w.onerror = w.onmessage = null; w.close(); }
  }
  private raw(d: string | Uint8Array) {
    if (this.worker) this.worker.postMessage(d);
    else if (this.ws?.readyState === 1) this.ws.send(d as string);
  }
  private set(s: LinkState) { if (s !== this.state) { this.state = s; this.onState(s); } }

  /** force: open the room on whatever server this is. */
  private open(ticket: boolean, onWelcome: (ws: WebSocket, m: Welcome, rest: S2C[]) => void, onFail: (why?: NoRoom) => void, force = false): WebSocket {
    const ws = new WebSocket(this.url), run = this.run;
    ws.binaryType = 'arraybuffer';
    let settled = false;
    const fail = (why?: NoRoom) => { if (settled) return; settled = true; clearTimeout(t); ws.close(); if (run === this.run) onFail(why); };
    let t = setTimeout(() => fail(), this.world ? 6000 : 9000);
    // somebody is there: a server that has just been started builds the city first, and the welcome of a weak line takes its time as well
    ws.onopen = () => { clearTimeout(t); t = setTimeout(() => fail(), 15000); if (run === this.run) ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL, me: browserId(), sid: this.sid || undefined, ticket: ticket && this.ticket ? this.ticket : undefined, ...(this.room ? { room: this.room, open: force ? 1 : undefined, name: this.name } : {}) } satisfies C2S)); else fail(); };
    ws.onclose = ws.onerror = () => fail();
    ws.onmessage = (e) => {
      if (settled || typeof e.data !== 'string') return;
      if (run !== this.run) { fail(); return; }
      const list = JSON.parse(e.data) as S2C[];
      if (list.some((q) => q.t === 'old')) { if (!freshPage()) fail(); return; }
      for (const q of list) if (q.t === 'noroom') { fail(q.why); return; }
      const i = list.findIndex((q) => q.t === 'welcome');
      if (i < 0) return;
      settled = true; clearTimeout(t);
      onWelcome(ws, list[i] as Welcome, list.slice(i + 1));
    };
    return ws;
  }
  private adopt(ws: WebSocket, m: Welcome, rest: S2C[]) {
    this.hang();
    this.ws = ws; this.next = null;
    this.tries = 0; this.redialTry = 0; this.heard = now(); this.asked = 0; this.pic = 0;
    this.sid = m.sid; this.asks = 0; this.many = !!m.many;
    if (this.room && m.room) this.room = m.room;
    if (m.world !== this.world) this.offSet = false;
    this.world = m.world;
    this.redialAt = m.maxAge ? now() + m.maxAge - 45 - Math.random() * 12 : 0;
    if (!this.offSet) this.setClock(m.now - now());
    ws.onmessage = (e) => this.data(e.data);
    ws.onclose = ws.onerror = () => { if (this.ws === ws) this.dropped(); };
    this.set('online');
    this.ask();
    this.onMsg(m);
    rest.forEach((q) => this.dispatch(q));
  }
  private dial() {
    this.open(true, (ws, m, r) => this.adopt(ws, m, r), (why) => {
      if (why === 'away') this.asks++; else this.tries++;
      if (this.room) {
        if (why === 'away' || (!why && (this.world ? now() - this.lostAt < PATIENCE : this.tries < 3))) this.again(why ? 250 + Math.random() * 500 : 0);
        else { this.halt(); this.why = why ?? 'net'; this.set('noroom'); }
        return;
      }
      if (this.world ? now() - this.lostAt > PATIENCE : this.tries >= 2) { this.goOffline(); return; }
      this.again();
    }, this.asks >= ASK);
  }
  private again(ms = 0) { this.retry = setTimeout(() => { this.retry = undefined; this.dial(); }, ms || Math.min(2500, 350 * 2 ** this.tries)); }
  /** In the lobby of a room, alone, with several servers: is somebody waiting in another copy of it? There is no life yet that would have to move. */
  look() {
    if (!this.room || this.state !== 'online' || this.next) return;
    const stay = () => { this.next = null; if (!this.ws) this.dropped(); };
    this.next = this.open(false, (ws, m, r) => { if (m.world === this.world || r.some((q) => q.t === 'mates' && q.who.length)) this.adopt(ws, m, r); else { ws.close(); stay(); } }, stay);
  }
  private dropped() {
    this.hang();
    if (!this.want || this.next) return; // a replacement is already on its way
    this.lostAt = now(); this.redialAt = 0;
    this.set('lost');
    this.dial();
  }
  /** Make-before-break: find the same world on a fresh socket, then switch. `any` = take whatever world answers. */
  private redial(any = false) {
    this.redialAt = 0;
    const last = ++this.redialTry >= (this.room ? 8 : 4) || any; // a room is worth more tries: his friends are in it
    this.next = this.open(last, (ws, m, r) => {
      if (m.world === this.world || last) this.adopt(ws, m, r);
      else { ws.close(); this.next = null; if (this.ws) this.redialAt = now() + 4; else this.dropped(); }
    }, () => {
      this.next = null;
      if (this.ws && now() - this.heard < SILENCE) this.redialAt = now() + 3; else this.dropped();
    }, last && !any);
  }
  private goOffline() {
    this.world = 'local'; this.offSet = false; this.ticket = ''; this.sid = ''; this.seenAt = 0;
    const w = new Worker(this.local, { type: 'module', name: MAP_NAME });
    this.worker = w;
    w.onmessage = (e) => {
      if (typeof e.data === 'string' && this.state !== 'offline') {
        const m = (JSON.parse(e.data) as S2C[]).find((q) => q.t === 'welcome') as Welcome | undefined;
        if (m) { this.setClock(m.now - now()); this.set('offline'); }
      }
      this.data(e.data);
    };
    w.onerror = () => {
      if (this.state === 'offline') return;
      w.terminate(); this.worker = null; this.world = ''; this.tries = 0;
      this.retry = setTimeout(() => { this.retry = undefined; this.dial(); }, 3000); // no local copy either: keep calling the server
    };
    if (CITY.gz) void cityBytes.then((city) => { if (this.worker === w) w.postMessage({ city }); }, () => w.onerror?.(new ErrorEvent('error')));
    w.postMessage(JSON.stringify({ t: 'hello', v: PROTOCOL } satisfies C2S)); // it waits there until the city has come
  }

  private data(d: string | ArrayBuffer | Uint8Array) {
    this.heard = now();
    if (typeof d === 'string') { for (const m of JSON.parse(d) as S2C[]) this.dispatch(m); return; }
    const b = d instanceof Uint8Array ? d : new Uint8Array(d);
    if (b[0] !== MSG_SNAP) return;
    const s = decodeSnap(b);
    this.pic = s.now;
    this.tell(s.now);
    this.onSnap(s);
  }
  private setClock(o: number) { this.off = this.best = this.was = o; this.winT = now(); this.low = 0; this.offSet = true; }
  /** World clock: the least delayed picture of the last few seconds tells the time, and the estimate eases toward it so that time never jumps. */
  private tell(world: number) {
    const t = now(), o = world - t;
    if (o > this.off + 1) { this.setClock(o); return; }
    if (o < this.off - 1) {
      // a stalled line pours out its old pictures within a moment; only a host that really stood still stays behind
      if (!this.low) this.low = t; else if (t - this.low > 0.7) this.setClock(o);
      return;
    }
    this.low = 0;
    this.best = Math.max(this.best, o);
    if (t - this.winT > 2) { this.winT = t; this.was = this.best; this.best = o; }
    this.off += (Math.max(this.best, this.was) - this.off) * 0.05;
  }
  private dispatch(m: S2C) {
    if (m.t === 'pong') { this.asked = 0; this.rtt = performance.now() - m.c; this.ping = this.ping ? this.ping + (this.rtt - this.ping) * 0.3 : this.rtt; return; }
    if (m.t === 'ticket') { this.ticket = m.k; return; }
    if (m.t === 'dead') {
      this.ticket = '';
      if (this.worker && !this.forced) this.open(false, (ws) => { ws.close(); this.seenAt = now(); }, () => {}); // is the real island back?
    }
    this.onMsg(m);
  }
  private ask() {
    const c = performance.now();
    this.send({ t: 'ping', c, r: Math.round(Math.max(this.rtt, this.asked ? c - this.asked : 0)), s: this.pic || undefined });
    this.asked ||= c;
  }
  private beat() {
    const t = now(), slept = t - this.beatAt > 3.5;
    this.beatAt = t;
    if (!this.live) return;
    if (slept) { this.heard = t; this.asked = 0; } // our own timers stood still (screen locked): hear the socket out before judging it
    if (++this.pingT % 2 === 0 || this.asked || this.rtt > 600) this.ask(); // a slow line is asked twice as often
    if (this.state !== 'online' || this.next) return;
    if (t - this.heard > SILENCE) this.redial(true);
    else if (this.redialAt && t > this.redialAt) this.redial();
  }
}
