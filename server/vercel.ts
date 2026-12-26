/** Vercel Function at /api/ws. Bundled to api/ws.js by `npm run build:server`. */
import http from 'node:http';
import { WebSocketServer } from 'ws';
import { answer, attach, platform, sameOrigin, wsOptions } from './net';

platform.vercel = true;
const server = http.createServer(answer);
const wss = new WebSocketServer({ server, ...wsOptions, verifyClient: (i: { req: http.IncomingMessage }) => sameOrigin(i.req) });
wss.on('connection', attach);
export default server;
