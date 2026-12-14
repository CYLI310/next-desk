import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import WebSocket from 'ws';

const PORT = 3977, proc = spawn(process.execPath, ['server.js'], { env: { ...process.env, PORT, BOTS: '', NIGHT: '' }, cwd: new URL('..', import.meta.url).pathname });
await new Promise(r => proc.stdout.once('data', r));
test.after(() => proc.kill());
const nap = t => new Promise(r => setTimeout(r, t));
async function client(join) {
  const ws = new WebSocket(`ws://localhost:${PORT}`), c = { ws, msgs: [], send: m => ws.send(typeof m === 'string' ? m : JSON.stringify(m)) };
  ws.on('message', d => { const m = JSON.parse(d); c.msgs.push(m); if (m.e === 'joined') c.me = m; if (m.e === 'error') c.err = m.text; if (m.e === 's') c.s = m.s; });
  await new Promise(r => ws.on('open', r)); c.send({ a: 'join', ...join }); await nap(120); return c;
}
test('friends share a room, play, drop out and come back', async () => {
  const a = await client({ name: 'ana' }), b = await client({ name: '<b>bo</b>', code: a.me.code.toLowerCase() }); await nap(400);
  assert.equal(a.s.players.length, 2); assert.equal(a.s.players[0].name, 'ANA'); assert.ok(!/[<>]/.test(a.s.players[1].name));
  b.send({ a: 'start' }); await nap(300); assert.equal(a.s.phase, 'night'); assert.equal(b.s.phase, 'night');
  a.send({ a: 'poke', to: b.me.you }); await nap(150); assert.ok(b.msgs.some(m => m.fx?.some(f => f.k === 'poke')));
  for (const j of ['{', 'null', '[]', '"x"', '{"a":"tap","id":{"x":1}}', '{"a":"drop","to":null}', '{"a":"join","code":"ZZZZ"}']) b.send(j);
  b.ws.close(); await nap(200); assert.equal(a.s.players[1].on, false); assert.equal(a.s.players.length, 2, 'the desk is held');
  const b2 = await client({ code: a.me.code, token: b.me.token }); assert.equal(b2.me.you, b.me.you); await nap(150); assert.equal(a.s.players[1].on, true);
  b2.send({ a: 'leave' }); await nap(200); assert.equal(a.s.players.length, 1); assert.deepEqual(a.s.players[0].tools, ['map', 'book', 'keys']); a.ws.close(); b2.ws.close();
});
test('wrong codes and full rooms are explained', async () => {
  const x = await client({ name: 'x', code: 'QQQQ' }); assert.match(x.err, /no room QQQQ/); x.ws.close();
  const cs = [await client({ name: '1' })]; for (let i = 2; i <= 7; i++) cs.push(await client({ name: '' + i, code: cs[0].me.code }));
  assert.match(cs[6].err, /full/); cs.forEach(c => c.ws.close());
});
test('only game files are served', async () => {
  const get = p => fetch(`http://localhost:${PORT}${p}`).then(r => r.status);
  assert.equal(await get('/'), 200); assert.equal(await get('/shared/content.js'), 200);
  for (const p of ['/server.js', '/package.json', '/shared/..%2fserver.js', '/..%2f..%2fserver.js', '/shared/%2e%2e/package.json', '/%']) assert.equal(await get(p), 404, p);
});
