// Difficulty, ways to play and twists.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../shared/sim.js';
import { Bot, rng } from './bot.js';
import { MODES, LEVELS, TWISTS, RULES, cleanRules } from '../shared/content.js';

const room = (n, rules = {}, seed = 1) => { const g = new Game(rng(seed)); for (let i = 0; i < n; i++) g.addPlayer('p' + i, 'P' + i); g.act('p0', { a: 'rules', r: rules }); return g; };
const quiet = g => { g.start(); g.nextCall = g.nextEvent = 1e9; return g; };
const run = (g, s) => { for (let i = 0; i < s * 20; i++) g.tick(0.05); };
function card(g, o, truth = { place: 'shrimp', trouble: 'stuck', line: 0 }) { g.startCall(g.player(o), truth, null); g.player(o).call.t = 9; g.act(o, { a: 'pick', i: 0 }); g.act(o, { a: 'pick', i: 1 }); return g.items.filter(i => i.kind === 'card').at(-1); }

test('only the first desk picks the rules, only in the lobby, and nonsense is ignored', () => {
  const g = room(2, { mode: 'potato', level: 'hard', len: 90, lives: 3, twists: ['dark', 'nope', 'dark'] });
  assert.deepEqual(g.rules, { mode: 'potato', level: 'hard', len: 90, lives: 3, twists: ['dark'] });
  g.act('p1', { a: 'rules', r: { mode: 'shift' } }); assert.equal(g.rules.mode, 'potato');
  for (const r of [null, 7, { mode: {}, level: [], len: '90', lives: 1e9, twists: 'dark' }]) g.act('p0', { a: 'rules', r });
  assert.deepEqual(g.rules, { mode: 'potato', level: 'hard', len: 90, lives: 3, twists: ['dark'] });
  g.start(); g.act('p0', { a: 'rules', r: { mode: 'shift' } }); assert.equal(g.rules.mode, 'potato');
  assert.deepEqual(cleanRules(null), RULES);
});
test('a mode will not start without enough players', () => {
  const g = room(3, { mode: 'crews' }); assert.equal(g.short, 1); g.start(); assert.equal(g.phase, 'lobby');
  g.addPlayer('p3', 'P3'); g.start(); assert.equal(g.phase, 'night');
});
test('back to the lobby starts a new run', () => {
  const g = quiet(room(2)); g.finish(true); g.deals = ['thick']; g.act('p1', { a: 'lobby' }); assert.equal(g.phase, 'report', 'only the first desk');
  g.act('p0', { a: 'lobby' }); assert.equal(g.phase, 'lobby'); assert.equal(g.night, 1); assert.deepEqual(g.deals, []); assert.deepEqual(g.tools('p0'), ['map', 'keys']);
});
test('the endless night ends only by burning, and gets worse each minute', () => {
  const g = quiet(room(2, { mode: 'endless', len: 90 })); run(g, 400); assert.equal(g.phase, 'night'); assert.equal(g.night, 7);
  assert.equal(g.snapshot('p0').left, null); for (let i = 0; i < 5; i++) g.burn('x'); assert.equal(g.phase, 'report'); assert.ok(g.snapshot('p0').best >= 399); assert.deepEqual(g.offer, []);
  g.start(); assert.equal(g.night, 1);
});
test('not my card: everyone has every tool and the last one to touch a burning card pays', () => {
  const g = quiet(room(3, { mode: 'potato' })), c = card(g, 'p0'); for (const p of g.players) assert.deepEqual(g.tools(p.id), ['map', 'book', 'keys']);
  assert.equal(c.last, 'p0'); g.act('p0', { a: 'next' }); assert.equal(c.last, 'p0', 'the belt does not take the blame');
  c.loc = { t: 'pad', o: 'p0' }; g.act('p0', { a: 'grab', id: c.id }); g.act('p0', { a: 'drop', to: { t: 'friend', id: 'p2' } }); run(g, 1); assert.equal(c.last, 'p2');
  c.left = 0; run(g, 18); assert.equal(g.player('p2').pts, -75); assert.equal(g.player('p0').pts, 0); assert.equal(g.phase, 'night');
  for (let i = 0; i < 12; i++) g.burn('x', 'p1'); assert.equal(g.phase, 'night', 'burning does not end a round');
});
test('not my card: whoever sends the truck gets the points and the round', () => {
  const g = quiet(room(2, { mode: 'potato', len: 90 })); card(g, 'p1'); g.act('p1', { a: 'place', id: 'shrimp' }); g.act('p1', { a: 'tap', id: 'k2' }); g.act('p1', { a: 'send' }); run(g, 3);
  assert.ok(g.player('p1').pts > 100); run(g, 90); assert.equal(g.phase, 'report'); assert.equal(g.player('p1').wins, 1); assert.equal(g.player('p0').wins, 0); assert.deepEqual(g.offer, []);
});
test('a drawn round is nobody\'s', () => { const g = quiet(room(2, { mode: 'potato', len: 90 })); run(g, 91); assert.deepEqual(g.players.map(p => p.wins), [0, 0]); });
test('two crews: each has a full set of tools, before and after a swap', () => {
  for (const n of [4, 5, 6]) { const g = quiet(room(n, { mode: 'crews' })); for (let turn = 0; turn < 4; turn++) { for (const side of [0, 1]) { const has = g.players.filter(p => p.crew === side).flatMap(p => g.tools(p.id)); assert.deepEqual(has.map(t => t.replace(/\d/, '')).sort(), ['book', 'keys', 'map'], `${n} players, crew ${side}`); } g.trigger('swap'); } }
});
test('two crews: points are shared inside a crew, and an empty crew ends the round', () => {
  const g = quiet(room(4, { mode: 'crews' })); g.award('p0', 50); assert.equal(g.score(g.player('p1')), 50); assert.equal(g.score(g.player('p2')), 0);
  g.removePlayer('p2'); assert.equal(g.phase, 'night'); assert.deepEqual(g.tools('p3').length, 3); g.removePlayer('p3'); assert.equal(g.phase, 'report');
});
test('a late arrival joins the smaller crew', () => { const g = quiet(room(5, { mode: 'crews' })); g.addPlayer('late', 'LATE'); assert.equal(g.player('late').crew, 1); });
test('twists do what they say', () => {
  let g = quiet(room(3, { twists: ['dry'] })); assert.ok(!g.items.some(i => i.kind === 'mug'));
  g = quiet(room(3, { twists: ['dark'] })); run(g, 60); assert.ok(g.snapshot('p0').dark);
  g = quiet(room(3, { twists: ['quick'] })); assert.ok(g.speed > 1.7 * quiet(room(3)).speed);
  g = quiet(room(3, { twists: ['desks'] })); const was = g.tools('p0').join(); run(g, 46); assert.notEqual(g.tools('p0').join(), was);
  g = quiet(room(3, { twists: ['coons'] })); const coons = () => g.items.filter(i => i.kind === 'raccoon'); assert.equal(coons().length, 3); const r = coons()[0]; for (let i = 0; i < 5; i++) g.tap(r, 'p0'); assert.equal(coons().length, 2); run(g, 10); assert.equal(coons().length, 3);
  g = quiet(room(3, { twists: ['greg'] })); let gregs = 0; for (let i = 0; i < 600; i++) gregs += g.newCaller().trouble === 'greg'; assert.ok(gregs > 150 && gregs < 260, String(gregs));
});
test('every mix of rules plays to the end with everything accounted for', () => {
  let seed = 0; for (const m of MODES) for (const l of LEVELS) for (let n = m.need; n <= 6; n++) {
    const rand = rng(++seed), g = room(n, { mode: m.id, level: l.id, len: 90, lives: 3, twists: TWISTS.filter(() => rand() < .4).map(t => t.id) }, seed); g.start(); const bots = g.players.map(p => new Bot(g, p.id, { rand })), keys = g.items.filter(i => i.kind === 'key').length;
    while (g.phase === 'night' && g.t < 1800) { g.tick(0.05); bots.forEach(b => b.tick(0.05)); g.fx.length = 0; if (g.t % 10 < 0.05) { JSON.stringify(g.snapshot('p0')); assert.equal(g.items.filter(i => i.kind === 'key').length, keys); for (const i of g.items) if (i.loc.t === 'belt') assert.ok(Number.isFinite(i.loc.p)); } }
    assert.equal(g.phase, 'report', `${m.id} ${l.id} ${n}`);
  }
});
