import { PLACES, TROUBLES } from '../shared/content.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../shared/sim.js';
import { Bot, rng } from './bot.js';
import { DEALS, GREG, ALL_KEYS } from '../shared/content.js';

function game(n, { deals = [], night = 1, seed = 1 } = {}) { const g = new Game(rng(seed)); for (let i = 0; i < n; i++) g.addPlayer('p' + i, 'P' + i); g.deals = deals; g.night = night; g.start(); g.nextCall = g.nextEvent = 1e9; return g; }
function card(g, o, truth = { place: 'shrimp', trouble: 'stuck', line: 0 }) { g.startCall(g.player(o), truth, null); g.player(o).call.t = 9; const had = new Set(g.items); g.act(o, { a: 'pick', i: 0 }); g.act(o, { a: 'pick', i: 1 }); return g.items.find(i => i.kind === 'card' && !had.has(i)); }
const run = (g, s) => { for (let i = 0; i < s * 20; i++) g.tick(0.05); };
const toss = (g, o, id, to) => { g.act(o, { a: 'grab', id }); g.act(o, { a: 'drop', to: { t: 'friend', id: to } }); };
const mug = (g, o) => { g.item('m0').loc = { t: 'slot', o, i: 2 }; };

test('a thrown card lands on the friend\'s desk, and the arm needs a rest', () => {
  const g = game(3), c = card(g, 'p0'); toss(g, 'p0', c.id, 'p2'); assert.equal(c.loc.t, 'air'); run(g, 1); assert.deepEqual(c.loc, { t: 'pad', o: 'p2' });
  const d = card(g, 'p0', { place: 'bus', trouble: 'lost', line: 0 }); toss(g, 'p0', d.id, 'p1'); assert.equal(d.loc.o, 'p0'); run(g, 7); toss(g, 'p0', d.id, 'p1'); run(g, 1); assert.equal(d.loc.o, 'p1');
});
test('thrown coffee saves a burning card, or ruins a good one', () => {
  for (const fire of [1, null]) { const g = game(2), c = card(g, 'p1'); c.place = 'shrimp'; c.fire = fire; mug(g, 'p0'); toss(g, 'p0', 'm0', 'p1'); run(g, 1); assert.equal(c.fire, null); assert.equal(c.place, null); assert.equal(g.item('m0').loc.t, 'out'); }
});
test('a thrown key goes onto the card that asks for it', () => {
  const g = game(2), c = card(g, 'p1'); c.svcs = ['fire']; g.item('k2').loc = { t: 'slot', o: 'p0', i: 0 }; toss(g, 'p0', 'k2', 'p1'); run(g, 1); assert.deepEqual(c.keys, ['k2']);
});
test('throwing at somebody who left, at yourself or at nobody loses nothing', () => {
  const g = game(3), c = card(g, 'p0'); toss(g, 'p0', c.id, 'p2'); g.removePlayer('p2'); run(g, 1); assert.ok(['belt', 'pad', 'slot'].includes(c.loc.t));
  c.loc = { t: 'pad', o: 'p0' }; for (const to of ['p0', 'nobody', null, {}]) { toss(g, 'p0', c.id, to); assert.deepEqual(c.loc, { t: 'pad', o: 'p0' }); }
});
test('a jam stops the belt until people hold it, faster together', () => {
  const time = hands => { const g = game(4); g.trigger('jam'); assert.equal(g.speed, 0); for (let i = 0; i < hands; i++) g.act('p' + i, { a: 'pull', on: true }); let t = 0; while (g.jam != null && t < 60) { g.tick(0.05); t += 0.05; } return t; };
  assert.ok(time(0) >= 60); assert.ok(time(4) < 1.6); assert.ok(time(1) > 5 && time(1) < 6);
  const g = game(2); g.trigger('jam'); g.act('p0', { a: 'pull', on: true }); g.player('p0').on = false; run(g, 5); assert.ok(g.jam < 0.01, 'a player who dropped out is not holding anything');
});
test('hanging up on Greg is right, on anyone else it is not', () => {
  const g = game(1); g.startCall(g.player('p0'), { place: null, trouble: 'greg', line: 0 }, null); run(g, 5); g.act('p0', { a: 'hangup' }); assert.equal(g.burned, 0); assert.equal(g.points, 25);
  const tr = { place: 'shrimp', trouble: 'stuck', line: 0 }; g.startCall(g.player('p0'), tr, null); g.act('p0', { a: 'hangup' }); run(g, 4); assert.ok(g.player('p0').ring); g.act('p0', { a: 'answer' }); g.act('p0', { a: 'hangup' }); assert.equal(g.burned, 1);
});
test('a card about Greg wastes a truck or burns for free', () => {
  const tr = { place: null, trouble: 'greg', line: 0 }, g = game(1), c = card(g, 'p0', tr); g.act('p0', { a: 'place', id: 'bus' }); g.act('p0', { a: 'tap', id: 'k0' }); g.act('p0', { a: 'send' }); run(g, 3); assert.ok(!g.items.includes(c)); assert.equal(g.helped, 0);
  const d = card(g, 'p0', tr); d.left = 0; run(g, 18); assert.ok(!g.items.includes(d)); assert.equal(g.burned, 0);
});
test('calling Greg back works too', () => { const g = game(1), c = card(g, 'p0', { place: null, trouble: 'greg', line: 0 }); g.act('p0', { a: 'grab', id: c.id }); g.act('p0', { a: 'drop', to: { t: 'phone' } }); assert.ok(g.player('p0').call); g.act('p0', { a: 'hangup' }); assert.equal(c.loc.t, 'pad'); });
test('a written line can be taken back before the second one', () => { const g = game(1); g.startCall(g.player('p0'), { place: 'shrimp', trouble: 'stuck', line: 0 }, null); const c = g.player('p0').call; c.t = 9; g.act('p0', { a: 'pick', i: 3 }); g.act('p0', { a: 'pick', i: 3 }); assert.deepEqual(c.picked, []); });
test('searched places are remembered on the card', () => { const g = game(1), c = card(g, 'p0'); g.act('p0', { a: 'place', id: 'bus' }); g.act('p0', { a: 'tap', id: 'k2' }); g.act('p0', { a: 'send' }); run(g, 3); assert.deepEqual(c.ruled, ['bus']); });
test('using a tool with no card says why', () => { const g = game(1); g.fx.length = 0; g.act('p0', { a: 'place', id: 'bus' }); assert.match(g.fx[0].text, /CARD ON YOUR DESK/); });
test('the most wanted deal is bought, no votes buys nothing', () => {
  const g = game(3); g.finish(true); assert.equal(g.offer.length, 2); const [a, b] = g.offer; g.act('p0', { a: 'vote', id: b }); g.act('p1', { a: 'vote', id: b }); g.act('p2', { a: 'vote', id: a }); g.act('p2', { a: 'vote', id: 'nonsense' }); g.start(); assert.deepEqual(g.deals, [b]);
  g.finish(true); assert.ok(!g.offer.includes(b)); g.start(); assert.deepEqual(g.deals, [b]); g.finish(false); assert.deepEqual(g.offer, []);
});
test('the hired raccoon swallows fires and stays', () => {
  const g = game(1, { deals: ['coon'] }), r = g.items.find(i => i.kind === 'raccoon'), c = card(g, 'p0'); for (const k of g.items) if (k.kind === 'key') k.loc = { t: 'hook' };
  c.fire = 1; c.loc = { t: 'belt', p: r.loc.p }; r.hungry = 0; g.tick(0.05); assert.equal(c.loc.t, 'raccoon'); for (let i = 0; i < 5; i++) g.act('p0', { a: 'tap', id: r.id }); assert.equal(c.loc.t, 'belt'); assert.equal(c.fire, null); assert.ok(g.items.includes(r));
});
test('no deal, throw or jam ever loses anything', () => {
  for (let seed = 0; seed < 90; seed++) {
    const rand = rng(seed + 500), n = 1 + seed % 6, g = new Game(rand); for (let i = 0; i < n; i++) g.addPlayer('p' + i, 'P' + i);
    g.night = 2 + seed % 7; g.deals = DEALS.filter(() => rand() < .5).map(d => d.id); g.start(); const keys = 8 + (g.deal('spare') ? 2 : 0), mugs = (n > 3 ? 2 : 1) + (g.deal('decaf') ? 1 : 0);
    const bots = g.players.map(p => new Bot(g, p.id, { rand, pace: 1, slip: .2 }));
    while (g.phase === 'night') {
      g.tick(0.05); bots.forEach(b => b.tick(0.05)); g.fx.length = 0;
      if (rand() < .02) { const o = g.pick(g.players).id, it = g.items.find(i => i.kind !== 'raccoon' && g.reach(i, o) && rand() < .3); if (it) toss(g, o, it.id, g.pick(g.players).id); if (rand() < .3) g.act(o, { a: 'hangup' }); }
      assert.equal(g.items.filter(i => i.kind === 'key').length, keys); assert.equal(g.items.filter(i => i.kind === 'mug').length, mugs);
      for (const o of g.players) assert.ok(g.items.filter(i => i.loc.t === 'pad' && i.loc.o === o.id).length <= 1);
      for (const i of g.items) assert.ok(i.loc.t !== 'belt' || (i.loc.p >= 0 && i.loc.p < n));
    }
    g.players.forEach(p => JSON.stringify(g.snapshot(p.id)));
  }
});
test('Greg\'s lines fit, and no answer leaks', () => {
  for (const l of GREG.talk) assert.ok(l.length <= 50, l); for (const d of DEALS) assert.ok(d.good && d.bad); assert.equal(new Set(ALL_KEYS.map(k => k.id)).size, 10);
  const g = game(2), c = card(g, 'p0', { place: null, trouble: 'greg', line: 0 }); assert.ok(c); assert.ok(!/greg/i.test(JSON.stringify(g.snapshot('p1').items.map(i => ({ ...i, lines: 0 })))));
});
test('callers say where they are and use the rulebook\'s words', () => {
  for (const p of PLACES) for (const l of p.lines) assert.ok(l.includes(p.name.split(' ').pop().replace(/S$/, '')), `${p.name}: ${l}`);
  const word = { stuck: 'STUCK', blaze: 'ON FIRE', goose: 'GOOSE', fight: 'FIGHT', theft: 'STOLE', faint: 'PASSED OUT', badpark: 'CAR', runaway: 'CARTS', bite: 'BIT', leak: 'WATER', noise: 'WEIRD NOISE', lost: 'LOST' };
  for (const t of TROUBLES) for (const [l] of t.lines) assert.ok(l.includes(word[t.id]), `${t.name}: ${l}`);
});
