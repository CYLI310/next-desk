// A player that knows the rules and makes human-sized mistakes. Used by the tests and by scripts/playtest.js.
import { PLACES, TROUBLES } from '../shared/content.js';
const half = (list, id) => list.find(x => x.id === id).half;

export class Bot {
  constructor(game, id, { pace = 1.3, slip = 0.07, rand = Math.random } = {}) { Object.assign(this, { game, id, pace, slip, rand, wait: rand() * pace }); }
  tick(dt) { this.wait -= dt; if (this.wait > 0) return; this.wait = this.pace * (0.7 + this.rand() * 0.6); this.move(); }
  do(m) { this.game.act(this.id, m); }
  move() {
    const g = this.game, o = this.id, p = g.player(o); if (!p || g.phase !== 'night') return;
    if (g.jam != null) { if (!p.pull) this.do({ a: 'pull', on: true }); return; }
    const near = g.items.filter(i => g.reach(i, o)), pad = g.padCard(o), slip = this.rand() < this.slip;
    const coon = near.find(i => i.kind === 'raccoon' && (!i.staff || i.ate.length > 1)); if (coon) return this.do({ a: 'tap', id: coon.id });
    const hot = near.find(i => i.kind === 'card' && i.fire != null);
    if (hot && near.some(i => i.kind === 'mug')) return this.do({ a: 'tap', id: hot.id });
    if (p.call) {
      if (p.call.truth.trouble === 'greg') { if (g.shown(p.call) >= 2) this.do({ a: 'hangup' }); return; }
      const tr = p.call.truth, good = p.call.lines.slice(0, g.shown(p.call)).map((l, i) => i).filter(i => !p.call.picked.includes(i) &&
        (PLACES.find(x => x.id === tr.place).lines.includes(p.call.lines[i]) || TROUBLES.find(x => x.id === tr.trouble).lines[tr.line][0] === p.call.lines[i]));
      if (good.length) this.do({ a: 'pick', i: slip ? 0 : good[0] });
      return;
    }
    if (p.ring) return this.do({ a: 'answer' });
    const need = c => (g.book[c.truth.trouble] || ['medic']).filter(s => !c.done.includes(s));
    const wantPlace = c => c.truth.place && !c.place && g.covers(o, 'map', half(PLACES, c.truth.place));
    const wantSvc = c => c.truth.place && !need(c).every(s => c.svcs.includes(s)) && g.covers(o, 'book', half(TROUBLES, c.truth.trouble));
    const lacking = c => need(c).filter(s => !c.keys.some(k => g.item(k).svc === s));
    const ready = c => c.place && need(c).every(s => c.svcs.includes(s));
    const keyFor = c => near.find(i => i.kind === 'key' && lacking(c).includes(i.svc));
    const wantKeys = c => ready(c) && g.has(o, 'keys') && (!lacking(c).length || keyFor(c));
    const wants = c => wantPlace(c) || wantSvc(c) || wantKeys(c);
    if (pad) {
      if (pad.fire != null && g.versus && g.t - p.threw > g.arm) { const foe = g.players.find(q => g.side(q) !== g.side(p)); this.do({ a: 'grab', id: pad.id }); return this.do({ a: 'drop', to: { t: 'friend', id: foe.id } }); }
      if (pad.fire != null) return this.do({ a: 'next' });
      if (wantPlace(pad)) return this.do({ a: 'place', id: slip ? PLACES[Math.floor(this.rand() * 8)].id : pad.truth.place });
      if (wantSvc(pad)) return this.do({ a: 'svc', s: need(pad).find(s => !pad.svcs.includes(s)) });
      if (ready(pad) && g.has(o, 'keys')) {
        if (!lacking(pad).length) return this.do({ a: 'send' });
        const k = keyFor(pad); if (k) return this.do({ a: 'tap', id: k.id });
      }
      return this.do({ a: 'next' });
    }
    const c = near.filter(i => i.kind === 'card' && i.fire == null && wants(i) && !(g.versus && i.left < 6)).sort((a, b) => a.left - b.left)[0];
    if (c) return this.do({ a: 'tap', id: c.id });
    const k = near.find(i => i.kind === 'key' && i.loc.t !== 'hook' && g.covers(o, 'keys', i.half));
    if (k) return this.do({ a: 'tap', id: k.id });
    const junk = near.find(i => i.loc.t === 'slot' && i.kind !== 'mug'); if (junk) this.do({ a: 'tap', id: junk.id });
  }
}
export function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
