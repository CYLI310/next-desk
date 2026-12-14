import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../shared/sim.js';
import { Bot, rng } from './bot.js';
import { PLACES, TROUBLES, FILLER, MAX_BURNED } from '../shared/content.js';

function game(n, seed = 1) { const g = new Game(rng(seed)); for (let i = 0; i < n; i++) g.addPlayer('p' + i, 'P' + i); g.start(); g.nextCall = g.nextEvent = 1e9; return g; }
function card(g, o, truth = { place: 'shrimp', trouble: 'stuck', line: 0 }) {
  g.startCall(g.player(o), truth, null); const c = g.player(o).call; c.t = 9;
  g.act(o, { a: 'pick', i: 0 }); g.act(o, { a: 'pick', i: 1 }); return g.items.find(i => i.kind === 'card');
}
const run = (g, s) => { for (let i = 0; i < s * 20; i++) g.tick(0.05); };
const owner = (g, fn) => g.players.find(p => g.has(p.id, fn)).id;

test('every player count has every tool exactly once', () => {
  for (let n = 1; n <= 6; n++) {
    const g = game(n);
    for (const fn of ['map', 'book', 'keys']) {
      const all = g.players.flatMap(p => g.tools(p.id)).filter(t => t.startsWith(fn));
      assert.deepEqual(all.sort(), all.length === 1 ? [fn] : [fn + 0, fn + 1]);
    }
  }
});
test('a correct card is solved and its key comes back', () => {
  const g = game(1), c = card(g, 'p0');
  g.act('p0', { a: 'place', id: 'shrimp' }); g.act('p0', { a: 'tap', id: 'k2' }); g.act('p0', { a: 'send' });
  run(g, 3); assert.equal(g.helped, 1); assert.ok(!g.items.includes(c));
  run(g, 16); assert.equal(g.item('k2').loc.t, 'belt');
});
test('wrong place sends the card back without its place', () => {
  const g = game(1), c = card(g, 'p0');
  g.act('p0', { a: 'place', id: 'bus' }); g.act('p0', { a: 'tap', id: 'k2' }); g.act('p0', { a: 'send' });
  run(g, 3); assert.equal(g.helped, 0); assert.equal(c.place, null); assert.equal(c.loc.t, 'belt');
});
test('a half-answered card remembers who already came', () => {
  const g = game(1), c = card(g, 'p0', { place: 'bus', trouble: 'fight', line: 0 });
  g.act('p0', { a: 'place', id: 'bus' }); g.act('p0', { a: 'tap', id: 'k0' }); g.act('p0', { a: 'send' });
  run(g, 3); assert.deepEqual(c.done, ['police']); g.act('p0', { a: 'tap', id: c.id });
  g.act('p0', { a: 'tap', id: 'k4' }); g.act('p0', { a: 'send' }); run(g, 3); assert.equal(g.helped, 1);
});
test('players cannot use tools or things on other desks', () => {
  const g = game(3), m = owner(g, 'map'), b = owner(g, 'book'), c = card(g, b);
  g.act(b, { a: 'place', id: 'shrimp' }); assert.equal(c.place, null);
  g.act(m, { a: 'tap', id: c.id }); assert.deepEqual(c.loc, { t: 'pad', o: b });
  g.act(m, { a: 'tap', id: 'k0' }); assert.equal(g.item('k0').loc.t, 'hook');
});
test('an ignored card burns, spreads, and counts', () => {
  const g = game(1), a = card(g, 'p0'); const b = card(g, 'p0', { place: 'bus', trouble: 'lost', line: 0 });
  const second = g.items.find(i => i.kind === 'card' && i !== a); a.left = 0.1;
  run(g, 7); assert.ok(a.fire != null); assert.ok(second.fire != null, 'fire spreads on one desk');
  run(g, 18); assert.equal(g.burned, 2);
});
test('coffee saves a burning card and smears a stamp', () => {
  const g = game(1), c = card(g, 'p0'); g.act('p0', { a: 'place', id: 'shrimp' }); c.left = 0.01; run(g, 0.2);
  g.act('p0', { a: 'tap', id: c.id }); assert.equal(c.fire, null); assert.equal(c.place, null); assert.equal(g.item('m0').loc.t, 'out');
  run(g, 13); assert.equal(g.item('m0').loc.t, 'belt');
});
test('raccoon gives everything back', () => {
  const g = game(1); g.trigger('raccoon'); const r = g.items.find(i => i.kind === 'raccoon');
  g.item('k0').loc = { t: 'belt', p: (r.loc.p + 0.5) % 1 }; run(g, 2.5); assert.equal(g.item('k0').loc.t, 'raccoon');
  for (let i = 0; i < 5; i++) g.act('p0', { a: 'tap', id: r.id }); assert.equal(g.item('k0').loc.t, 'belt'); assert.ok(!g.items.includes(r));
});
test('callback keeps stamps and replaces the lines', () => {
  const g = game(1), c = card(g, 'p0'); g.act('p0', { a: 'place', id: 'shrimp' });
  g.act('p0', { a: 'grab', id: c.id }); g.act('p0', { a: 'drop', to: { t: 'phone' } }); assert.ok(g.player('p0').call);
  run(g, 20); assert.deepEqual(c.lines, []); assert.equal(c.place, 'shrimp'); assert.equal(c.loc.t, 'pad');
});
test('someone leaving mid-night loses nothing and tools are re-dealt', () => {
  const g = game(4), id = owner(g, 'keys0'), c = card(g, id);
  g.act(id, { a: 'grab', id: 'k0' }); g.removePlayer(id);
  assert.equal(c.loc.t, 'belt'); assert.equal(g.item('k0').loc.t, 'belt'); assert.ok(g.items.every(i => i.loc.t !== 'belt' || i.loc.p < 3));
  assert.equal(g.players.flatMap(p => g.tools(p.id)).length, 3); g.addPlayer('x', 'X'); run(g, 5);
});
test('hostile messages change nothing and never throw', () => {
  const g = game(2); card(g, 'p0');
  const junk = [null, 1, 'x', [], {}, { a: 'drop' }, { a: 'drop', to: 5 }, { a: 'pick', i: '__proto__' }, { a: 'pick', i: 1e9 }, { a: 'tap', id: {} }, { a: 'place', id: '__proto__' }, { a: 'svc', s: 'constructor' }, { a: 'note', n: 'length' }, { a: 'hand', x: 'NaN', y: {} }, { a: 'grab', id: 'k0' }, { a: 'drop', to: { t: 'slot', i: 1.5 } }, { a: 'grab', id: 'k0' }, { a: 'drop', to: { t: 'on', id: 'k0' } }, { a: 'unkey', id: 'k1' }, { a: 'poke', to: 'p0' }];
  for (const m of junk) for (const p of ['p0', 'p1', 'nobody']) g.act(p, m);
  run(g, 5); assert.ok(g.items.every(i => i.loc?.t)); JSON.stringify(g.snapshot('p0'));
});
test('snapshots never leak the answer or another player\'s call', () => {
  const g = game(3); card(g, 'p0'); g.ring(g.player('p1')); g.act('p1', { a: 'answer' });
  const s = JSON.stringify(g.snapshot('p0')); assert.ok(!s.includes('truth')); assert.ok(!JSON.parse(s).call); assert.ok(JSON.parse(JSON.stringify(g.snapshot('p1'))).call);
});
test('nothing is ever lost across long random nights', () => {
  for (let seed = 0; seed < 40; seed++) {
    const rand = rng(seed), n = 1 + seed % 6, g = new Game(rand); for (let i = 0; i < n; i++) g.addPlayer('p' + i, 'P' + i);
    g.night = 1 + seed % 9; g.start(); const bots = g.players.map(p => new Bot(g, p.id, { rand, pace: 1, slip: 0.3 }));
    while (g.phase === 'night') {
      g.tick(0.05); bots.forEach(b => b.tick(0.05)); g.fx.length = 0;
      assert.equal(g.items.filter(i => i.kind === 'key').length, 8);
      for (const o of g.players) assert.ok(g.items.filter(i => i.loc.t === 'pad' && i.loc.o === o.id).length <= 1);
    }
    assert.ok(g.won === (g.burned < MAX_BURNED));
  }
});
test('caller lines fit on a card', () => {
  for (const l of [...PLACES.flatMap(p => p.lines), ...TROUBLES.flatMap(t => t.lines.map(x => x[0])), ...FILLER]) assert.ok(l.length <= 50, l);
});
