// A practice shift next to Dot, who is going home soon. It runs the real game on the player's own
// device; this file only decides what happens next, what Dot says and what is worth pressing.
import { Game } from './sim.js';

const ME = 'you', DOT = 'dot';
const CALL = ['MY HOROSCOPE SAID STAY HOME', 'MY COUSIN IS INSIDE THE CLAW MACHINE', "I'M RIGHT UNDER THE BIG SHRIMP", 'MY PHONE IS ON TWO PERCENT'];
const does = (a, k, v) => h => h.do?.a === a && (k == null || h.do[k] === v);
const tab = t => h => h.tab === t;
const thing = id => h => h.item === id;

// say: what Dot says. at: what to point at, best first. ok: which presses count. no: her answer to the rest.
// hers: the card is on its way to Dot, hands off. think: seconds before pointing, where finding it is the lesson. pad: the card has to be on your desk.
const STEPS = [
  { say: "I'M DOT. I GO HOME SOON. THAT PHONE IS YOURS, PICK IT UP",
    enter: g => { g.player(ME).ring = { t: 0, hops: 0, truth: { place: 'shrimp', trouble: 'stuck', line: 0 } }; g.emit('ring', { o: ME }); },
    at: () => [does('answer')], ok: m => m.a === 'answer', no: 'PHONE FIRST. IT WILL NOT STOP',
    done: g => g.player(ME).call },
  { say: 'YOU CAN ONLY WRITE DOWN TWO LINES. TAP WHERE THEY ARE AND WHAT IS WRONG', think: 8,
    enter: g => { g.player(ME).call.lines = [...CALL]; },
    at: g => [2, 1].filter(i => !g.player(ME).call?.picked.includes(i)).map(i => does('pick', 'i', i)),
    ok: m => m.a === 'pick' && (m.i === 1 || m.i === 2), no: 'A DRIVER CANNOT USE THAT. WHERE ARE THEY? WHAT IS WRONG?',
    done: (g, p) => { p.card ||= g.items.find(i => i.kind === 'card'); return p.card; } },
  { say: 'THAT MADE A CARD. FIND THEM ON YOUR MAP AND TAP THE SPOT', think: 7, pad: true,
    at: () => [does('place', 'id', 'shrimp'), tab('map')], ok: m => m.a === 'place' && m.id === 'shrimp', no: 'READ THE CARD AGAIN. WHAT ARE THEY STANDING UNDER?',
    done: (g, p) => p.card.place },
  { say: 'WHO SHOULD GO? ONLY I HAVE THE RULEBOOK. PASS ME THE CARD', pad: true,
    at: () => [does('next')], ok: m => m.a === 'next', no: 'THE BIG BUTTON WITH MY NAME ON IT',
    done: (g, p) => p.card.loc.t === 'belt' },
  { say: 'THE STRIP UP TOP IS THE WHOLE BELT. THE WHITE BIT IS YOUR CARD', hers: true, at: () => [], ok: () => false, no: 'LET IT GO. IT IS ON ITS WAY TO ME',
    done: (g, p) => p.dotTakes() },
  { who: null, say: 'DOT FELL ASLEEP ON YOUR CARD. TAP HER NAME UP TOP TO WAKE HER', at: () => [does('poke')], ok: m => m.a === 'poke', no: 'SHE CANNOT HEAR YOU. RING HER BELL',
    done: (g, p) => p.poked },
  { say: "I'M UP! A STUCK PERSON GETS THE FIRE TRUCK. TAP THE CARD WHEN IT COMES BACK",
    enter: (g, p) => { p.after(1.3, () => g.act(DOT, { a: 'svc', s: 'fire' })); p.after(2.4, () => g.act(DOT, { a: 'next' })); },
    at: (g, p) => [thing(p.card.id)], ok: (m, g, p) => m.a === 'tap' && m.id === p.card.id, no: 'WAIT FOR THE CARD, THEN TAP IT',
    done: (g, p) => p.onMyPad() },
  { say: 'YOUR KEYS OPENED BY THEMSELVES. TAP THE ONE THAT MATCHES THE STAMP', pad: true,
    at: () => [thing('k2'), tab('keys')], ok: m => m.a === 'tap' && (m.id === 'k2' || m.id === 'k3'), no: 'MATCH THE STAMP. A FLAME NEEDS A FLAME KEY',
    done: (g, p) => p.card.keys.length },
  { say: 'PLACE, STAMP, KEY. A WHOLE CARD TURNS THE BIG BUTTON RED. SEND IT', pad: true,
    at: () => [does('send'), tab('keys')], ok: m => m.a === 'send', no: 'IT IS READY. PRESS SEND',
    done: (g, p) => p.card.loc.t === 'out' },
  { say: 'THERE THEY GO. THE KEY RIDES THE BELT BACK WHEN THE TRUCK IS DONE', at: () => [], ok: () => false, no: 'GIVE THE TRUCK A SECOND',
    done: (g, p) => g.helped === 1 && p.age > 4 },
  { say: 'SOME NIGHTS THE TOOLS MOVE. NOW YOU HAVE THE RULEBOOK. TAP THE CARD I SENT',
    enter: (g, p) => { g.rot = 1; g.say('EVERYONE SWAP TOOLS'); p.card = p.make({ place: 'horse', trouble: 'fight', line: 0 }, ["I'M SITTING ON A VERY SMALL HORSE", 'TWO DADS ARE SWINGING OVER ONE PARKING SPOT'], { place: 'horse' }); },
    at: (g, p) => [thing(p.card.id)], ok: (m, g, p) => m.a === 'tap' && m.id === p.card.id, no: 'THE CARD. IT COMES AROUND AGAIN IF YOU MISS IT',
    done: (g, p) => p.onMyPad() },
  { say: 'FIND THEIR PROBLEM IN THE BOOK. STAMP EVERYONE IT LISTS', think: 9, pad: true,
    at: (g, p) => ['police', 'medic'].filter(s => !p.card.svcs.includes(s)).map(s => does('svc', 's', s)),
    ok: (m, g, p) => m.a === 'svc' && ['police', 'medic'].includes(m.s) && !p.card.svcs.includes(m.s), no: 'TWO DADS, ONE PARKING SPOT. LOOK UP FIST FIGHT',
    done: (g, p) => p.card.svcs.length === 2 },
  { say: 'I HAVE THE KEYS NOW. PASS IT OVER', pad: true, at: () => [does('next')], ok: m => m.a === 'next', no: 'THE BIG BUTTON WITH MY NAME ON IT',
    done: (g, p) => p.card.loc.t === 'belt' },
  { say: 'GOT IT. WATCH YOUR END OF THE BELT, THERE IS ONE MORE', hers: true, at: () => [], ok: () => false, no: 'ONE SECOND',
    done: (g, p) => {
      if (!p.took && p.dotTakes()) { p.took = true; p.after(0.8, () => g.act(DOT, { a: 'tap', id: 'k0' })); p.after(1.5, () => g.act(DOT, { a: 'tap', id: 'k4' })); p.after(2.3, () => g.act(DOT, { a: 'send' })); }
      return g.helped === 2;
    } },
  { say: 'OOPS. I SAT ON THAT ONE TOO LONG. TAP YOUR COFFEE TO THROW IT ON THE FIRE',
    enter: (g, p) => { p.card = p.make({ place: 'bus', trouble: 'badpark', line: 2 }, ["I MISSED THE LAST 14. I'M ON THE BENCH", 'THERE IS A MINIVAN IN THE SHOE STORE'], { place: 'bus', svcs: ['tow'], fire: 1, notes: [{ n: 3, ink: 1 }] }); p.mug.loc = { t: 'slot', o: ME, i: 0 }; g.emit('ignite', { id: p.card.id }); },
    at: (g, p) => [thing(p.mug.id)], ok: (m, g, p) => m.a === 'tap' && (m.id === p.mug.id || m.id === p.card.id) && g.reach(p.card, ME), no: 'WHEN THE FIRE IS ON YOUR BELT, TAP THE COFFEE',
    done: (g, p) => p.card.fire == null },
  { say: 'SAVED. COFFEE SMEARS A STAMP, SO SOMEBODY HAS TO STAMP IT AGAIN', at: () => [], ok: () => false, no: 'THAT IS ALL I KNOW', done: (g, p) => p.age > 4.5 },
];

export class Practice {
  constructor(name = 'YOU') {
    const g = this.g = new Game(); g.addPlayer(ME, name); g.addPlayer(DOT, 'DOT'); g.start();
    g.nextCall = g.nextEvent = g.len = Infinity; g.banner = null; g.fx.length = 0;
    this.mug = g.item('m0'); this.mug.loc = { t: 'out' };
    this.jobs = []; this.nextCard = 1; this.poked = this.ended = false; this.enter(0);
  }
  get step() { return STEPS[this.i]; }
  enter(i) { this.i = i; this.age = 0; this.scold = 0; this.nudged = false; this.took = false; if (i >= STEPS.length) this.ended = true; else this.step.enter?.(this.g, this); }
  after(dt, fn) { this.jobs.push({ t: dt, fn }); }
  onMyPad() { return this.g.padCard(ME) === this.card; }
  make(truth, lines, o) {
    const c = { id: 'c9' + this.nextCard++, kind: 'card', truth, lines, place: null, svcs: [], done: [], keys: [], notes: [], ruled: [], left: 60, life: 80, fire: null, heat: 0, tries: 0, loc: { t: 'belt', p: 1.85 }, ...o };
    this.g.items.push(c); return c;
  }
  // Dot picks the card up once it is well onto her side.
  dotTakes() { const l = this.card.loc; if (l.t === 'belt' && l.p > 1.3 && l.p < 1.85) this.g.act(DOT, { a: 'tap', id: this.card.id }); return this.g.padCard(DOT) === this.card; }

  act(m) {
    if (this.ended || !m || typeof m !== 'object') return;
    const g = this.g, s = this.step, card = this.card, mine = card && m.id === card.id;
    if (m.a === 'hand') return;
    if (m.a === 'drop') { // a drag may only end where nothing can go wrong
      const held = g.items.find(x => x.loc.t === 'hand' && x.loc.o === ME); if (!held) return;
      const t = m.to?.t, key = held.kind === 'key', fine = key ? ['pad', 'on', 'hook'] : held.kind === 'mug' ? ['pad', 'on'] : ['pad', 'slot', 'belt'];
      if (fine.includes(t)) g.act(ME, m);
      if (held.loc.t === 'hand' || (key && held.loc.t !== 'card') || (held === this.mug && held.loc.t !== 'out')) held.loc = key ? { t: 'hook' } : held === this.mug ? { t: 'slot', o: ME, i: 0 } : { t: 'belt', p: 0.3 };
      return;
    }
    const tap = { a: 'tap', id: m.id };
    // The working card can always be picked back up, whatever the step.
    if (mine && !s.hers && (m.a === 'tap' || m.a === 'grab') && card.fire == null && g.reach(card, ME)) return g.act(ME, m);
    if (s.ok(m.a === 'grab' ? tap : m, g, this) && (!s.pad || this.onMyPad())) { if (m.a === 'poke') this.poked = true; return g.act(ME, m); }
    this.scold = 4; this.nudged = true; g.emit('nope', { o: ME });
  }

  tick(dt) {
    if (this.ended) return; const g = this.g; this.age += dt; this.scold = Math.max(0, this.scold - dt);
    for (const j of this.jobs) j.t -= dt; const due = this.jobs.filter(j => j.t <= 0); this.jobs = this.jobs.filter(j => j.t > 0); due.forEach(j => j.fn());
    // Nothing runs out here: phones keep ringing, callers stay on the line, fuses and fires hold.
    const p = g.player(ME); if (p.ring) p.ring.t = 0; if (p.call) p.call.t = Math.min(p.call.t, 5);
    for (const c of g.items) if (c.kind === 'card') { if (c.fire == null) c.left = Math.max(c.left, 40); else c.fire = Math.min(c.fire, 5); }
    g.tick(dt);
    if (this.step.done(g, this)) this.enter(this.i + 1);
  }
  snapshot() {
    const g = this.g, s = this.step || STEPS.at(-1), lost = s.pad && !this.onMyPad();
    return { ...g.snapshot(ME), coach: { id: this.i, who: s.who === null ? null : 'DOT', text: this.scold > 0 ? s.no : lost ? 'TAP THE CARD TO PUT IT BACK ON YOUR DESK' : s.say,
      at: lost ? [thing(this.card.id)] : this.age > (s.think || 0.6) || this.nudged ? s.at(g, this) : [] } };
  }
}
export { STEPS };
