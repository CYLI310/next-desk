import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';
import { WebSocketServer } from 'ws';
import { Room, newCode } from './shared/room.js';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PORT = +process.env.PORT || 3911;
const MAX_ROOMS = 500;
// For testing alone: BOTS=2 npm start seats two simulated players in every new room.
const BOTS = Math.min(5, +process.env.BOTS || 0);
const { Bot } = BOTS ? await import('./test/bot.js') : {};
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json' };

const server = http.createServer(async (req, res) => {
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path === '/health') return res.end('ok');
    if (path === '/') path = '/index.html';
    const base = path.startsWith('/shared/') ? ROOT : join(ROOT, 'public');
    const file = normalize(join(base, path));
    const allowed = path.startsWith('/shared/') ? join(ROOT, 'shared') + sep : join(ROOT, 'public') + sep;
    if (!file.startsWith(allowed) || !TYPES[extname(file)]) throw 0;
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)], 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' });
    res.end(body);
  } catch { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('Not here'); }
});

const rooms = new Map();
const wss = new WebSocketServer({ server, maxPayload: 2048 });
wss.on('connection', ws => {
  let room = null, tries = 0;
  const sock = { send: m => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); }, close: code => ws.close(code) };
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (room) {
      if (BOTS && m.a === 'cheat') return cheat(room.game, m);
      room.message(sock, m); if (m.a === 'leave') room = null; return;
    }
    if (m.a !== 'join') return;
    if (++tries > 20) return ws.close();
    let code = String(m.code ?? '').toUpperCase().trim();
    if (!code) {
      if (rooms.size >= MAX_ROOMS) return sock.send({ e: 'error', text: 'Every room is in use. Try again in a minute.' });
      do code = newCode(); while (rooms.has(code));
      const r = new Room(code); rooms.set(code, r);
      if (process.env.NIGHT && BOTS) r.game.night = +process.env.NIGHT;
    }
    const r = rooms.get(code);
    if (!r) return sock.send({ e: 'error', text: `There is no room ${code.slice(0, 8)}. Check the code with your friend.` });
    if (r.join(sock, m)) room = r;
    if (BOTS && !r.bots.length) for (let i = 0; i < BOTS; i++) { r.game.addPlayer('bot' + i, 'BOT ' + (i + 1)); r.bots.push(new Bot(r.game, 'bot' + i, { pace: 2 })); } // after the first person, who gets to pick the rules
  });
  ws.on('close', () => room?.drop(sock));
  ws.on('error', () => {});
});
// Test rooms only.
function cheat(g, m) {
  if (m.rot != null) g.rot = m.rot; if (m.night) g.night = m.night; if (m.e) g.trigger(m.e); if (m.end) g.t = g.len;
  if (m.greg) { const p = g.players.find(p => !p.id.startsWith('bot')); p.ring = null; g.startCall(p, { place: null, trouble: 'greg', line: 0 }, null); }
  if (m.deals) g.deals = m.deals;
  if (m.splash) { const p = g.players.find(p => !p.id.startsWith('bot')), it = g.items.find(i => i.kind === 'mug'); it.loc = { t: 'hand', o: 'bot0' }; g.player('bot0').threw = -99; g.toss(it, 'bot0', p.id); }
  if (m.burn) g.items.filter(i => i.kind === 'card').forEach(c => { c.left = Math.min(c.left, m.burn); });
}

let last = performance.now();
setInterval(() => {
  const now = performance.now(), dt = Math.min(0.2, (now - last) / 1000); last = now;
  for (const r of rooms.values()) { try { r.tick(dt); } catch (e) { console.error(`room ${r.code}:`, e); } if (r.empty > 120) rooms.delete(r.code); }
}, 33);
setInterval(() => wss.clients.forEach(ws => { if (!ws.alive) return ws.terminate(); ws.alive = false; ws.ping(); }), 15_000);

server.listen(PORT, () => {
  console.log(`Whose 911? is open:\n  this computer   http://localhost:${PORT}`);
  for (const a of Object.values(networkInterfaces()).flat()) if (a.family === 'IPv4' && !a.internal) console.log(`  same wifi       http://${a.address}:${PORT}`);
});
