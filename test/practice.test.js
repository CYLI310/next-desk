import test from 'node:test';
import assert from 'node:assert/strict';
import { Practice, STEPS } from '../shared/practice.js';
import { PLACES, SERVICES } from '../shared/content.js';
import { rng } from './bot.js';

// Every control a player could press, as the screen would offer them.
function controls(p) {
  const g = p.g, s = p.snapshot(), out = [{ do: { a: 'answer' } }, { do: { a: 'next' } }, { do: { a: 'send' } }, { do: { a: 'poke', to: 'dot' } }];
  for (let i = 0; i < 4; i++) out.push({ do: { a: 'pick', i } }, { do: { a: 'note', n: i } });
  for (const x of PLACES) out.push({ do: { a: 'place', id: x.id } }); for (const x of SERVICES) out.push({ do: { a: 'svc', s: x } });
  for (const i of s.items) if (g.reach(g.item(i.id), 'you')) out.push({ item: i.id }); return out;
}
const press = (p, h) => p.act(h.do || { a: 'tap', id: h.item });
function follow(p, limit = 240) {
  for (let t = 0; t < limit && !p.ended; t += 0.05) { p.tick(0.05); if (Math.round(t * 20) % 8) continue; const at = p.snapshot().coach.at, list = controls(p); for (const f of at) { const h = list.find(f); if (h) { press(p, h); break; } } }
  return p.ended;
}
test('following the pointer finishes the practice shift', () => { const p = new Practice('ANA'); assert.ok(follow(p)); assert.equal(p.g.helped, 2); assert.equal(p.g.burned, 0); });
test('no amount of wrong pressing or dragging gets anyone stuck', () => {
  for (let seed = 0; seed < 60; seed++) {
    const r = rng(seed), p = new Practice('ANA'); p.g.rand = r; const zones = ['belt', 'pad', 'slot', 'hook', 'phone', 'chute', 'none', 'on'];
    for (let round = 0; round < STEPS.length + 4 && !p.ended; round++) {
      for (let k = 0; k < 60 && !p.ended; k++) { const l = controls(p), h = l[Math.floor(r() * l.length)]; if (h.item && r() < .5) { p.act({ a: 'grab', id: h.item }); p.tick(0.05); p.act({ a: 'drop', to: { t: zones[Math.floor(r() * 8)], i: Math.floor(r() * 3), x: r(), id: l.find(q => q.item)?.item } }); } else press(p, h); p.tick(0.1); }
      const was = p.i; for (let t = 0; t < 40 && p.i === was && !p.ended; t += 0.4) { const l = controls(p); for (const f of p.snapshot().coach.at) { const h = l.find(f); if (h) { press(p, h); break; } } for (let q = 0; q < 8; q++) p.tick(0.05); }
      assert.ok(p.i > was || p.ended, `seed ${seed} stuck at step ${was}: ${STEPS[was]?.say}`);
    }
    assert.ok(p.ended);
  }
});
test('waiting forever costs nothing', () => { const p = new Practice(); for (let i = 0; i < 6000; i++) p.tick(0.05); assert.equal(p.i, 0); assert.equal(p.g.phase, 'night'); assert.ok(follow(p)); });
