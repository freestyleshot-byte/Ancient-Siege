import { Accounts } from './accounts';
// WebSocket entry point: `npm run server` (PORT env, default 8787). Serves the built client from dist/ too.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { WebSocketServer, WebSocket } from 'ws';
import { Lobby, type Conn, type In } from './rooms';

const PORT = Number(process.env.PORT ?? 8787);
const DIST = join(import.meta.dirname, '..', 'dist');
const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
};

const db = new Accounts(process.env.DB_PATH ?? 'siege.sqlite');
const origin = process.env.ORIGIN ?? 'http://127.0.0.1:' + PORT;
const secure = origin.startsWith('https://');
if (!secure && origin !== 'http://127.0.0.1:' + PORT) throw Error('Use an HTTPS origin');
const http = createServer(async (req, res) => {
  if (req.url === '/api') {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json');
    try {
      if (
        req.method !== 'POST' ||
        req.headers.origin !== origin ||
        req.headers['content-type'] !== 'application/json'
      )
        throw Error('Invalid origin');
      let raw = '';
      for await (const part of req) {
        raw += part;
        if (raw.length > 16384) throw Error('Request too large');
      }
      const ip = secure ? String(req.headers['x-real-ip'] ?? 'proxy') : req.socket.remoteAddress!;
      const { sid, ...reply } = await db.request(JSON.parse(raw), req.headers.cookie ?? '', ip);
      if (sid !== undefined)
        res.setHeader(
          'Set-Cookie',
          'siege=' +
            sid +
            '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' +
            (sid ? 604800 : 0) +
            (secure ? '; Secure' : ''),
        );
      res.end(JSON.stringify(reply));
    } catch (e) {
      res
        .writeHead(400)
        .end(
          JSON.stringify({
            error: e instanceof Error && e.constructor === Error && !('code' in e) ? e.message : 'Request failed',
          }),
        );
    }
    return;
  }
  try {
    const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0])).replace(/^(\.\.[/\\])+/, '');
    if (!path.startsWith('/') || path.includes('..')) throw Error();
    const body = await readFile(join(DIST, path === '/' ? 'index.html' : path));
    res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'text/html' }).end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
});
const lobby = new Lobby(undefined, undefined, db);
const wss = new WebSocketServer({
  server: http,
  path: '/ws',
  maxPayload: 8192,
  verifyClient: (info: { origin: string; req: import('node:http').IncomingMessage }) =>
    info.origin === origin && !!db.identity(info.req.headers.cookie),
});
wss.on('connection', (ws: WebSocket, req) => {
  const conn: Conn = {
    user: () => db.identity(req.headers.cookie),
    send: (m) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(m)),
  };
  ws.on('message', (raw) => {
    let m: In;
    try {
      m = JSON.parse(String(raw));
    } catch {
      return conn.send({ t: 'error', msg: 'bad json' });
    }
    lobby.handle(conn, m);
  });
  ws.on('close', () => lobby.leave(conn));
});
setInterval(() => lobby.sweep(), 60_000).unref();
http.listen(PORT, '127.0.0.1', () => console.log(`Ancient Siege server on :${PORT}`));
