/** WebSocket front door. Used by the Vercel function, the Vite dev server and the standalone server alike. */
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Duplex } from 'node:stream';
import { WebSocketServer, type WebSocket } from 'ws';
import { Host } from './host';
import { Visits } from './visits';
import { warm } from './warm';

const env = process.env;
/** VERCEL is only set when the project exposes its system variables, so the function's own entry file sets this as well. */
export const platform = { vercel: !!env.VERCEL };

/**
 * Set GAME_SECRET in production. Without it the key comes from the deployment id, which all instances of a deployment
 * share and nobody outside knows; without that either it is random, and tickets are only good on the server that wrote them.
 */
const secret = env.GAME_SECRET || (env.VERCEL_DEPLOYMENT_ID ? createHash('sha256').update('deadline:' + env.VERCEL_DEPLOYMENT_ID).digest('hex') : randomBytes(32).toString('hex'));
const sign = (b: string) => createHmac('sha256', secret).update(b).digest('base64url');

/** Players in all matches of this process together. */
const MAX_PLAYERS = Math.floor(Number(env.GAME_MAX_PLAYERS)) > 0 ? Math.floor(Number(env.GAME_MAX_PLAYERS)) : 200;
/** Sockets: a player has two of them for a moment whenever he changes over to a fresh one. */
const MAX_CONNS = MAX_PLAYERS * 1.5 + 20;
/**
 * Sockets from one address. A mobile operator puts thousands of customers behind one, so this only stops a single
 * address from taking the whole server: it may hold half of all places, and never fewer than one full match with spares.
 */
const MAX_PER_IP = Math.max(60, Math.ceil(MAX_CONNS / 2));
/** A player sends about 25 messages a second, 40 while shooting. After a stall they arrive all at once, hence the deep bucket. */
const MSG_RATE = 75, MSG_BURST = 300;

let host: Host | null = null;
export const getHost = (always = false) => (host ??= (warm(), new Host({ always, sign, max: MAX_PLAYERS, many: platform.vercel, maxAge: platform.vercel ? 300 : Number(env.GAME_MAX_AGE) || 0 })));

const perIp = new Map<string, number>();
let sockets = 0;
/** The player's address, or '' when it cannot be told; then only the total counts. */
export function ipOf(req?: IncomingMessage): string {
  const h = req?.headers ?? {}, one = (v: unknown) => String(v ?? '').split(',').pop()!.trim(), peer = (req?.socket?.remoteAddress ?? '').replace(/^::ffff:/, '');
  if (platform.vercel) return one(h['x-real-ip'] ?? h['x-forwarded-for']);
  // nginx or Caddy on the same machine, or a container's gateway: everybody seems to come from there, the proxy knows better
  const proxy = !peer || peer === '::1' || /^(127|10|192\.168|172\.(1[6-9]|2\d|3[01]))\./.test(peer);
  // Cloudflare's own header can be forged by whoever reaches the server directly; that only gets him around the limit
  return one(h['cf-connecting-ip'] ?? (proxy ? h['x-forwarded-for'] ?? h['x-real-ip'] : peer));
}

export function attach(ws: WebSocket, req?: IncomingMessage) {
  ws.on('error', () => ws.terminate()); // before anything else: an error nobody listens to ends the process
  const h = getHost(), ip = ipOf(req), n = perIp.get(ip) ?? 0;
  if (sockets >= MAX_CONNS || (ip && n >= MAX_PER_IP)) { ws.close(1013, 'full'); return; }
  sockets++;
  if (ip) perIp.set(ip, n + 1);
  const c = h.join(
    (d) => {
      if (ws.readyState !== 1) return false;
      if (ws.bufferedAmount > 1e6) { ws.terminate(); return false; } // he has stopped reading
      if (typeof d !== 'string' && ws.bufferedAmount > 16000) return false; // slow link: drop snapshots, never events
      ws.send(d);
    },
    (full) => (full ? ws.close(1013, 'full') : ws.close(1000)),
    ip, /Mobi|Android|iPhone|iPad/i.test(String(req?.headers['user-agent'] ?? '')),
  );
  visits ??= new Visits(() => host);
  if (!looking) (looking = setInterval(() => { visits!.look(); if (!sockets && !visits!.busy) { clearInterval(looking!); looking = null; } }, 1000)).unref();
  let left = MSG_BURST, at = performance.now(), over = 0;
  ws.on('message', (d, bin) => {
    const t = performance.now();
    left = Math.min(MSG_BURST, left + ((t - at) / 1000) * MSG_RATE); at = t;
    if (left < 1) { if (++over > 2000) ws.terminate(); return; }
    left--;
    try { c.receive(bin ? (d as Buffer) : d.toString()); } catch (e) { console.error('message error', e); }
  });
  ws.on('close', () => {
    c.close();
    sockets--;
    if (ip) { const k = (perIp.get(ip) ?? 1) - 1; if (k > 0) perIp.set(ip, k); else perIp.delete(ip); }
  });
}

/** Only pages served from this host may use its quota. Works for any domain, because the page and the socket share it. */
export function sameOrigin(req: IncomingMessage): boolean {
  const o = req.headers.origin;
  if (!o) return !env.VERCEL; // no browser leaves it out; scripts and tests do
  let h = '';
  try { h = new URL(o).host; } catch { return false; }
  if (!h) return false;
  const own = [req.headers.host, req.headers['x-forwarded-host'], ...(env.GAME_ORIGINS ?? '').split(',')];
  return own.some((q) => String(q ?? '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '') === h);
}

/** The usual mistake when the page and the server have different addresses; without a word in the log it looks like a dead server. */
const told = new Set<string>();
function refused(origin = 'a client without an origin') {
  if (told.size >= 20 || told.has(origin)) return;
  told.add(origin);
  console.warn(`Refused a connection from ${origin.slice(0, 100)}. If that is your page, add its domain to GAME_ORIGINS.`);
}
export const wsOptions = { maxPayload: 4096, perMessageDeflate: false };
let wss: WebSocketServer | null = null;
export function upgrade(req: IncomingMessage, sock: Duplex, head: Buffer) {
  wss ??= new WebSocketServer({ noServer: true, ...wsOptions });
  if (!sameOrigin(req)) { refused(req.headers.origin); sock.destroy(); return; }
  wss.handleUpgrade(req, sock, head, attach);
}
export const health = () => (host ? host.health() : { ok: true, players: 0, max: MAX_PLAYERS, rooms: 0, fighters: 0, conns: 0, msPerTick: 0, worlds: [] });

/** The owner's list, see visits.ts. The standalone server brings one that is kept in a file. */
let visits: Visits | null = null, looking: ReturnType<typeof setInterval> | null = null;
let liveKey = (env.LIVE_KEY ?? '').trim();
export function keepVisits(v: Visits, key: string) { visits = v; liveKey = key; }
export const theHost = () => host;
const hash = (s: string) => createHash('sha256').update(s).digest();
/** Wrong keys per address: 20 a minute. */
const wrong = new Map<string, { n: number; at: number }>();
/** Plain requests to /api/ws: how the server is, for everybody; with the right key in x-live-key who is playing, for the owner. */
export function answer(req: IncomingMessage, res: ServerResponse) {
  const say = (code: number, o: unknown) => { res.statusCode = code; res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store'); res.end(JSON.stringify(o)); };
  const key = req.headers['x-live-key'];
  if (typeof key !== 'string') { say(200, health()); return; }
  if (liveKey.length < 8) { say(503, { why: 'nokey' }); return; }
  const ip = ipOf(req), t = Date.now(), w = wrong.get(ip);
  if (w && t - w.at < 60e3 && w.n >= 20) { say(429, { why: 'wait' }); return; }
  if (!timingSafeEqual(hash(key), hash(liveKey))) {
    if (wrong.size > 5000) wrong.clear();
    wrong.set(ip, w && t - w.at < 60e3 ? { n: w.n + 1, at: w.at } : { n: 1, at: t }); say(403, { why: 'key' }); return;
  }
  const h = health();
  say(200, { ...(visits ??= new Visits(() => host)).report(), many: platform.vercel, max: h.max, rooms: h.worlds.filter((q) => q.room && q.players).length, matches: h.worlds.filter((q) => !q.room).length, msPerTick: h.msPerTick });
}
