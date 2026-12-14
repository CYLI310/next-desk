// Draws thousands of random screens on a pretend canvas, for every player count and screen shape. It cannot
// tell whether they look right, only that drawing one never throws.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const ctx = () => new Proxy({}, { get: (t, k) => k in t ? t[k] : k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(4) }) : () => ({ data: [] }), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ width: 1, height: 1, style: {}, getContext() { return this.c ||= ctx(); }, setAttribute() {} });
globalThis.document = { createElement: canvas }; globalThis.Path2D = class {};

// The site serves public/ and shared/ side by side, so put them together the same way.
const dir = mkdtempSync(join(tmpdir(), 'nd-draw-')), root = new URL('..', import.meta.url).pathname;
cpSync(join(root, 'public'), dir, { recursive: true }); cpSync(join(root, 'shared'), join(dir, 'shared'), { recursive: true }); writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
const load = f => import(pathToFileURL(join(dir, f)));
const { View } = await load('view.js'), { Game } = await load('shared/sim.js'), { Practice } = await load('shared/practice.js'), { DEALS, MODES, LEVELS, TWISTS, LIVES } = await load('shared/content.js');
const { Bot, rng } = await import('./bot.js');
const SIZES = [[390, 844], [320, 568], [1280, 800], [844, 390], [768, 1024]], safe = { t: 47, r: 0, b: 34, l: 0 };

test('no moment of any night fails to draw', () => {
  let drawn = 0;
  for (let seed = 0; seed < 36; seed++) {
    const rand = rng(seed + 9), n = 1 + seed % 6, g = new Game(rand); for (let i = 0; i < n; i++) g.addPlayer('p' + i, 'P' + i);
    const can = MODES.filter(m => m.need <= n); g.rules = { mode: can[(seed / 6 | 0) % can.length].id, level: LEVELS[seed % 3].id, len: 170, lives: LIVES[seed % 3].id, twists: TWISTS.filter(() => rand() < .25).map(t => t.id) };
    g.night = 1 + seed % 8; g.deals = DEALS.filter(() => rand() < .4).map(d => d.id); g.start();
    const v = new View(canvas()); v.resize(...SIZES[seed % 5], safe); for (const s of v.warm(g.snapshot('p0').players)) v.night({ ...s, at: 0 }, 0, 0, null);
    const bots = g.players.slice(1).map(p => new Bot(g, p.id, { rand })), me = 'p0'; let t = 0;
    while (g.phase === 'night' && t < 150) {
      g.tick(0.05); t += 0.05; bots.forEach(b => b.tick(0.05)); g.fx.splice(0).forEach(f => v.event(f)); if (g.phase !== 'night' || rand() > .25) continue;
      v.night({ ...g.snapshot(me), at: t }, t, .05, { x: rand() * v.W, y: rand() * v.H, touch: rand() < .5 }); drawn++;
      const h = v.hits[Math.floor(rand() * v.hits.length)]; if (!h || rand() > .5) continue;
      if (h.pull) g.act(me, { a: 'pull', on: rand() < .8 }); else if (h.tab) v.tab = h.tab; else if (h.do) g.act(me, h.do); else if (h.item) { if (rand() < .5) g.act(me, { a: 'tap', id: h.item }); else { g.act(me, { a: 'grab', id: h.item }); const q = v.hits[Math.floor(rand() * v.hits.length)]; v.aim = { to: { t: q.zone, id: q.id }, box: q, label: 'TEST' }; v.night({ ...g.snapshot(me), at: t }, t, .05, { x: 50, y: 50 }); g.act(me, { a: 'drop', to: { t: q.zone, i: q.i, id: q.id ?? q.item, x: rand() } }); v.aim = null; } }
    }
  }
  assert.ok(drawn > 10000, String(drawn));
});
test('every step of the practice shift draws', () => {
  for (const size of SIZES) { const p = new Practice('ANA'), v = new View(canvas()); v.resize(...size, safe); for (let t = 0; t < 400 && !p.ended; t += .05) { p.tick(.05); const s = { ...p.snapshot(), at: t }; v.night(s, t, .05, null); if (Math.round(t * 20) % 8) continue; for (const f of s.coach.at) { const h = [...v.hits].reverse().find(f); if (h) { if (h.tab) v.tab = h.tab; else p.act(h.do || { a: 'tap', id: h.item }); break; } } } assert.ok(p.ended, 'the pointer leads to the end at ' + size); }
});
