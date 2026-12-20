// WebSocket entry point: `npm run server` (PORT env, default 8787). Serves the built client from dist/ too.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { WebSocketServer, WebSocket } from 'ws';
import { Lobby, type Conn, type In } from './rooms';

const PORT = Number(process.env.PORT ?? 8787);
const DIST = join(import.meta.dirname, '..', 'dist');
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp' };

const http = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent((req.url ?? '/').split('?')[0])).replace(/^(\.\.[/\\])+/, '');
  try {
    const body = await readFile(join(DIST, path === '/' ? 'index.html' : path));
    res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'text/html' }).end(body);
  } catch { res.writeHead(404).end('not found'); }
});
const lobby = new Lobby();
const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 64 * 1024 });
wss.on('connection', (ws: WebSocket) => {
  const conn: Conn = { send: (m) => ws.readyState === ws.OPEN && ws.send(JSON.stringify(m)) };
  ws.on('message', (raw) => { let m: In; try { m = JSON.parse(String(raw)); } catch { return conn.send({ t: 'error', msg: 'bad json' }); } lobby.handle(conn, m); });
  ws.on('close', () => lobby.leave(conn));
});
setInterval(() => lobby.sweep(), 60_000).unref();
http.listen(PORT, () => console.log(`Ancient Siege server on :${PORT}`));
