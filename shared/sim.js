// The whole game, with no network and no graphics in it.
import { SERVICES, SERVICE_NAME, PLACES, TROUBLES, FILLER, DECOY, WRONG, KEYS, SPARES, GREG, DEALS, NOTES, MAX_PLAYERS, MAX_BURNED } from './content.js';

const NIGHT_LEN = 170;
const BURN_TIME = 11;
const SLOTS = 3;
const FLIGHT = 0.8;        // seconds a thrown thing is in the air
const ARM = 7;             // seconds before the same player can throw again
const PULL = 1.4;          // seconds to clear a jam when everyone holds the belt
const place = id => PLACES.find(p => p.id === id);
const trouble = id => id === 'greg' ? GREG : TROUBLES.find(t => t.id === id);

// Which tools sit on which desk. More players, more torn-up tools.
const LAYOUTS = {
  1: [['map', 'book', 'keys']],
  2: [['map', 'keys'], ['book']],
  3: [['map'], ['book'], ['keys']],
  4: [['map'], ['keys0'], ['book'], ['keys1']],
  5: [['map0'], ['keys0'], ['book'], ['map1'], ['keys1']],
  6: [['map0'], ['keys0'], ['book0'], ['map1'], ['keys1'], ['book1']],
};
const EVENTS = [
  { k: 'raccoon', night: 1 }, { k: 'reverse', night: 1 }, { k: 'fast', night: 1 },
  { k: 'memo', night: 2 }, { k: 'swap', night: 2, players: 2 },
  { k: 'dark', night: 2 }, { k: 'jam', night: 2 }, { k: 'flood', night: 3 },
];

export class Game {
  constructor(rand = Math.random) {
    this.rand = rand;
    this.phase = 'lobby';
    this.players = [];
    this.night = 1;
    this.fx = [];
    this.nextId = 1;
    this.total = 0;
    this.deals = []; this.offer = []; // what City Hall paid for, and what it would pay for next
    this.resetBook();
    this.clear();
  }

  pick(a) { return a[Math.floor(this.rand() * a.length)]; }
  shuffle(a) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  emit(k, o = {}) { this.fx.push({ k, ...o }); }
  resetBook() { this.book = Object.fromEntries(TROUBLES.map(t => [t.id, [...t.need]])); this.changed = []; }

  clear() {
    this.t = 0; this.items = []; this.burned = 0; this.points = 0; this.helped = 0;
    this.dir = 1; this.fast = 0; this.dark = 0; this.rot = 0; this.nextCall = 2; this.nextEvent = 26;
    this.pending = null; this.lastEvent = null; this.log = []; this.timers = []; this.won = false; this.jam = null;
    for (const p of this.players) { p.ring = null; p.call = null; p.deeds = {}; p.rang = -1; p.poked = -9; p.prac = false; p.threw = -99; p.pull = false; p.vote = null; }
  }

  // ---- players ----
  player(id) { return this.players.find(p => p.id === id); }
  seat(id) { return this.players.findIndex(p => p.id === id); }
  addPlayer(id, name) {
    if (this.players.length >= MAX_PLAYERS) return null;
    let ink = 0; while (this.players.some(p => p.ink === ink)) ink++;
    const p = { id, name, ink, ring: null, call: null, deeds: {}, hand: null, on: true, rang: -1, poked: -9, threw: -99, pull: false, vote: null };
    this.players.push(p);
    if (this.phase === 'night') { this.rot = 0; this.say(`${name} PULLED UP A CHAIR. TOOLS MOVED`); }
    return p;
  }
  removePlayer(id) {
    const i = this.seat(id); if (i < 0) return;
    const p = this.players[i];
    for (const it of this.items) if (it.loc.o === id) this.toBelt(it, i + this.rand());
    if (p.call?.card) this.toBelt(p.call.card, i + 0.5);
    const ring = p.ring;
    this.players.splice(i, 1);
    const n = this.n;
    for (const it of this.items) if (it.loc.t === 'belt') it.loc.p = mod(it.loc.p, n);
    if (this.players.length && this.phase === 'night') {
      const free = this.players.find(q => !q.ring && !q.call);
      if (ring && free) free.ring = ring;
      this.rot = 0; this.say(`${p.name} LEFT THEIR DESK. TOOLS MOVED`);
    }
  }
  get n() { return Math.max(1, this.players.length); }
  tools(id) { const i = this.seat(id); return i < 0 ? [] : LAYOUTS[this.n][mod(i + this.rot, this.n)]; }
  has(id, fn) { return this.tools(id).some(t => t.startsWith(fn)); }
  covers(id, fn, half) { return this.tools(id).some(t => t === fn || t === fn + half); }
  deed(id, k, v = 1) { const p = this.player(id); if (p) p.deeds[k] = (p.deeds[k] || 0) + v; }

  // ---- nights ----
  start() {
    if (this.phase === 'night' || !this.players.length) return;
    const deal = this.phase === 'report' && this.won && this.settleVote();
    if (this.phase === 'report' && this.won) this.night++;
    else if (this.phase === 'report') this.total -= this.points;
    this.clear();
    this.phase = 'night';
    this.len = NIGHT_LEN;
    for (const k of KEYS) this.items.push({ id: k.id, kind: 'key', svc: k.svc, half: k.half, loc: { t: 'hook' } });
    if (this.deal('spare')) for (const k of SPARES) this.items.push({ id: k.id, kind: 'key', svc: k.svc, half: k.half, loc: { t: 'hook' } });
    if (this.deal('coon')) this.raccoon(true);
    for (let i = 0; i < (this.n > 3 ? 2 : 1) + (this.deal('decaf') ? 1 : 0); i++) this.items.push({ id: 'm' + i, kind: 'mug', loc: { t: 'belt', p: this.rand() * this.n } });
    this.say(deal ? `NIGHT ${this.night}. YOU GOT ${deal.name}` : `NIGHT ${this.night}`);
  }
  deal(id) { return this.deals.includes(id); }
  // Most votes wins, ties are drawn. If nobody votes, nothing is bought.
  settleVote() {
    const votes = this.offer.map(id => this.players.filter(p => p.vote === id).length), top = Math.max(0, ...votes);
    if (!top) return null;
    const id = this.pick(this.offer.filter((_, i) => votes[i] === top)); this.deals.push(id);
    return DEALS.find(d => d.id === id);
  }
  finish(won) {
    this.phase = 'report'; this.won = won; this.total += this.points; this.jam = null;
    this.offer = won ? this.shuffle(DEALS.filter(d => !this.deal(d.id))).slice(0, 2).map(d => d.id) : [];
    for (const p of this.players) { p.vote = null; p.pull = false; }
    this.emit(won ? 'won' : 'lost');
  }
  say(text) { this.banner = { text, at: this.t, id: this.nextId++ }; this.emit('banner', { text }); }
  radio(text, good) { this.log.push({ text, good }); this.emit('radio', { text, good }); }
  later(dt, fn) { this.timers.push({ at: this.t + dt, fn }); }

  // ---- things on desks ----
  item(id) { return this.items.find(i => i.id === id); }
  toBelt(it, p) { it.loc = { t: 'belt', p: mod(p, this.n) }; }
  padCard(o) { return this.items.find(i => i.loc.t === 'pad' && i.loc.o === o); }
  slotItem(o, i) { return this.items.find(x => x.loc.t === 'slot' && x.loc.o === o && x.loc.i === i); }
  freeSlot(o) { for (let i = 0; i < SLOTS; i++) if (!this.slotItem(o, i)) return i; return -1; }
  // Put something on a desk, wherever there is room; the belt always has room.
  settle(it, o) {
    if (it.kind === 'card' && !this.padCard(o)) { it.loc = { t: 'pad', o }; return; }
    const s = this.freeSlot(o);
    if (s >= 0) it.loc = { t: 'slot', o, i: s }; else this.toBelt(it, this.seat(o) + 0.5);
  }
  reach(it, o) {
    const l = it.loc, i = this.seat(o);
    if (l.t === 'belt') { const d = mod(l.p - i + 0.5, this.n) - 0.5; return this.n === 1 || (d > -0.15 && d < 1.15); }
    if (l.t === 'hook') return this.covers(o, 'keys', it.half);
    return (l.t === 'slot' || l.t === 'pad' || l.t === 'hand') && l.o === o;
  }
  attach(key, card) { if (card.keys.length >= 6) return false; key.loc = { t: 'card', c: card.id }; card.keys.push(key.id); this.emit('clink'); return true; }
  pour(mug, card, o) {
    card.fire = null; card.heat = 0; card.left = Math.max(card.left, 25);
    const marks = [...(card.place ? ['place'] : []), ...card.svcs];
    if (marks.length && this.deal('decaf')) { card.place = null; card.svcs = []; }
    else if (marks.length) { const m = this.pick(marks); if (m === 'place') card.place = null; else card.svcs = card.svcs.filter(s => s !== m); }
    card.wet = true; mug.loc = { t: 'out' };
    this.later(12, () => this.toBelt(mug, this.rand() * this.n));
    this.deed(o, 'doused'); this.emit('splash', { id: card.id, o });
  }
  takeToPad(card, o) {
    const old = this.padCard(o), from = card.loc;
    card.loc = { t: 'pad', o };
    if (old && old !== card) {
      if (from.t === 'slot') old.loc = { ...from };
      else this.settleAway(old, o);
    }
    this.emit('paper', { o });
  }
  settleAway(it, o) { const s = this.freeSlot(o); if (s >= 0) it.loc = { t: 'slot', o, i: s }; else this.toBelt(it, this.seat(o) + 0.5); }
  passOn(it, o) {
    if (it.fire != null && this.n > 1) this.deed(o, 'hotPotato');
    this.deed(o, 'passed');
    this.toBelt(it, this.seat(o) + (this.dir > 0 ? 0.8 : 0.2)); this.emit('paper', { o });
  }

  // Anything that fits in a hand can be thrown at a friend's name. It skips the belt, but coffee is coffee.
  toss(it, from, to) {
    const p = this.player(from), wait = ARM - (this.t - p.threw);
    if (wait > 0) { this.emit('nope', { o: from, text: `YOUR ARM NEEDS ${Math.ceil(wait)} MORE SECONDS` }); return this.settle(it, from); }
    if (it.fire != null) this.deed(from, 'hotPotato');
    p.threw = this.t; this.deed(from, 'threw'); this.emit('throw', { o: from, to });
    const loc = it.loc = { t: 'air', o: from, to, id: this.nextId++ };
    this.later(FLIGHT, () => { if (it.loc === loc) this.land(it, from, to); });
  }
  land(it, from, to) {
    if (!this.player(to)) return this.toBelt(it, this.rand() * this.n);
    const pad = this.padCard(to), here = i => i.kind === 'card' && i.loc.o === to && (i.loc.t === 'pad' || i.loc.t === 'slot');
    this.emit('catch', { o: to });
    if (it.kind === 'mug') {
      const hot = this.items.find(i => here(i) && i.fire != null), hit = hot || pad;
      if (!hit) return this.settleAway(it, to);
      if (!hot) this.emit('nope', { o: to, text: `${this.player(from)?.name || 'SOMEONE'} THREW COFFEE ON YOUR CARD` });
      return this.pour(it, hit, from);
    }
    if (it.kind === 'key') {
      if (pad && pad.svcs.includes(it.svc) && !pad.keys.some(k => this.item(k).svc === it.svc) && this.attach(it, pad)) return;
      if (this.covers(to, 'keys', it.half)) { it.loc = { t: 'hook' }; return; }
      return this.settleAway(it, to);
    }
    this.settle(it, to);
  }

  // ---- what players can do ----
  act(o, m) {
    const p = this.player(o);
    if (!p || !m || typeof m !== 'object') return;
    if (m.a === 'hand') { p.hand = [clamp(+m.x || 0, 0, 1), clamp(+m.y || 0, 0, 1)]; return; }
    if (m.a === 'prac') { p.prac = !!m.on && this.phase !== 'night'; return; }
    if (m.a === 'poke') { const q = this.player(m.to); if (q && q !== p && Math.abs(this.t - p.poked) > 0.6) { p.poked = this.t; this.emit('poke', { from: o, to: q.id }); } return; }
    if (m.a === 'vote') { if (this.phase === 'report' && this.offer.includes(m.id)) p.vote = p.vote === m.id ? null : m.id; return; }
    if (this.phase !== 'night') return;
    if (m.a === 'pull') { p.pull = !!m.on && this.jam != null; return; }
    const pad = this.padCard(o);
    if (!pad && ['place', 'svc', 'note', 'next', 'send'].includes(m.a)) return this.emit('nope', { o, text: 'PUT A CARD ON YOUR DESK FIRST' });
    switch (m.a) {
      case 'answer': return this.answer(p);
      case 'pick': return this.pickLine(p, m.i);
      case 'hangup': return this.slam(p);
      case 'tap': { const it = this.item(m.id); if (it && this.reach(it, o)) this.tap(it, o); return; }
      case 'grab': {
        const it = this.item(m.id);
        if (it && it.kind !== 'raccoon' && this.reach(it, o) && !this.items.some(x => x.loc.t === 'hand' && x.loc.o === o)) {
          it.from = it.loc.t; it.loc = { t: 'hand', o };
        }
        return;
      }
      case 'drop': {
        const it = this.items.find(x => x.loc.t === 'hand' && x.loc.o === o);
        if (it) this.drop(it, m.to && typeof m.to === 'object' ? m.to : {}, o);
        return;
      }
      case 'place': {
        const pl = place(m.id);
        if (!pad || !pl || !this.covers(o, 'map', pl.half)) return;
        pad.place = pl.id; this.deed(o, 'stamps'); this.emit('thunk', { o, id: pad.id }); return;
      }
      case 'svc': {
        if (!pad || !SERVICES.includes(m.s) || !this.has(o, 'book') || pad.done.includes(m.s)) return;
        pad.svcs = pad.svcs.includes(m.s) ? pad.svcs.filter(s => s !== m.s) : [...pad.svcs, m.s];
        this.deed(o, 'stamps'); this.emit('thunk', { o, id: pad.id }); return;
      }
      case 'note': {
        if (!pad || !NOTES[m.n]) return;
        pad.notes = [...pad.notes.filter(x => x.ink !== p.ink), { n: m.n, ink: p.ink }].slice(-2);
        this.emit('thunk', { o, id: pad.id }); return;
      }
      case 'unkey': {
        const k = this.item(m.id);
        if (!pad || !k || !pad.keys.includes(k.id)) return;
        pad.keys = pad.keys.filter(x => x !== k.id);
        if (this.covers(o, 'keys', k.half)) k.loc = { t: 'hook' }; else this.settleAway(k, o);
        this.emit('clink'); return;
      }
      case 'next': if (pad) this.passOn(pad, o); return;
      case 'send': if (pad) this.send(pad, o); return;
    }
  }

  tap(it, o) {
    const pad = this.padCard(o);
    if (it.kind === 'raccoon') {
      this.deed(o, 'shooed'); this.emit('chitter'); it.hits++;
      if (it.hits >= 5) this.raccoonLeaves(it);
    } else if (it.kind === 'card') {
      const mug = it.fire != null && this.items.find(x => x.kind === 'mug' && this.reach(x, o));
      if (mug) this.pour(mug, it, o);
      else if (it.loc.t !== 'pad') this.takeToPad(it, o);
    } else if (it.kind === 'mug') {
      const hot = [pad, ...this.items].find(x => x?.kind === 'card' && x.fire != null && this.reach(x, o));
      if (hot) this.pour(it, hot, o);
      else if (it.loc.t === 'slot') this.passOn(it, o);
      else this.settleAway(it, o);
    } else if (it.kind === 'key') {
      if (pad) this.attach(it, pad);
      else if (it.loc.t !== 'hook' && this.covers(o, 'keys', it.half)) { it.loc = { t: 'hook' }; this.emit('clink'); }
      else if (it.loc.t === 'belt') this.settleAway(it, o);
      else if (it.loc.t === 'slot') this.passOn(it, o);
    }
  }

  drop(it, to, o) {
    const seat = this.seat(o);
    const into = target => {
      if (!target || target.kind !== 'card' || target === it) return false;
      if (it.kind === 'key') return this.attach(it, target);
      if (it.kind === 'mug' && target.fire != null) { this.pour(it, target, o); return true; }
      return false;
    };
    if (to.t === 'on') { const tg = this.item(to.id); if (tg && this.reach(tg, o) && into(tg)) return; to = { t: 'belt', x: to.x }; }
    if (to.t === 'friend') { const q = this.player(to.id); return q && q.id !== o ? this.toss(it, o, q.id) : this.settle(it, o); }
    if (to.t === 'pad') {
      if (into(this.padCard(o))) return;
      if (it.kind === 'card') return this.takeToPad(it, o);
      return this.settleAway(it, o);
    }
    if (to.t === 'slot' && Number.isInteger(to.i) && to.i >= 0 && to.i < SLOTS) {
      const there = this.slotItem(o, to.i);
      if (into(there)) return;
      it.loc = { t: 'slot', o, i: to.i };
      if (there) this.settleAway(there, o);
      return this.emit('paper', { o });
    }
    if (to.t === 'hook') {
      if (it.kind === 'key' && this.covers(o, 'keys', it.half)) { it.loc = { t: 'hook' }; return this.emit('clink'); }
      return this.settle(it, o);
    }
    if (to.t === 'chute' && it.kind === 'card' && this.has(o, 'keys')) { this.takeToPad(it, o); return this.send(it, o); }
    if (to.t === 'phone' && it.kind === 'card') {
      const p = this.player(o);
      if (p.call || p.ring || it.fire != null) return this.settle(it, o);
      it.loc = { t: 'phone', o }; this.startCall(p, it.truth, it); return;
    }
    if (to.t === 'belt') {
      if (it.from !== 'belt') { if (it.fire != null && this.n > 1) this.deed(o, 'hotPotato'); this.deed(o, 'passed'); }
      this.toBelt(it, seat + clamp(+to.x || 0.5, 0.02, 0.98)); return this.emit('paper', { o });
    }
    this.settle(it, o);
  }

  // ---- phones ----
  newCaller() {
    if (this.night >= (this.deal('party') ? 1 : 2) && this.rand() < (this.deal('party') ? 0.3 : 0.1)) return { place: null, trouble: 'greg', line: 0 };
    const live = this.items.filter(i => i.kind === 'card').map(c => c.truth.trouble);
    const pool = TROUBLES.filter(t => !live.includes(t.id));
    const t = this.pick(pool.length ? pool : TROUBLES);
    return { place: this.pick(PLACES).id, trouble: t.id, line: Math.floor(this.rand() * t.lines.length) };
  }
  ring(p) { if (p.ring || p.call) return false; p.rang = this.t; p.ring = { t: 0, hops: 0, truth: this.newCaller() }; this.emit('ring', { o: p.id }); return true; }
  answer(p) { if (!p.ring || p.call) return; const tr = p.ring.truth; p.ring = null; this.deed(p.id, 'calls'); this.startCall(p, tr, null); }
  startCall(p, truth, card) {
    const all = this.deal('party');
    if (truth.trouble === 'greg') { p.call = { t: 0, truth, card, picked: [], all, lines: this.shuffle(GREG.talk).slice(0, 4) }; return this.emit('pickup', { o: p.id }); }
    const tr = trouble(truth.trouble), pl = place(truth.place);
    const fill = this.shuffle(FILLER).slice(0, 2);
    if (this.night >= 3 && this.rand() < 0.5) fill[0] = DECOY(this.pick(PLACES.filter(x => x !== pl)).near);
    p.call = { t: 0, truth, card, picked: [], all, lines: this.shuffle([this.pick(pl.lines), tr.lines[truth.line][0], ...fill]) };
    this.emit('pickup', { o: p.id });
  }
  pickLine(p, i) {
    const c = p.call;
    if (!c || !Number.isInteger(i) || i < 0 || i >= this.shown(c)) return;
    if (c.picked.includes(i)) { c.picked = c.picked.filter(x => x !== i); return this.emit('paper', { o: p.id }); } // changed their mind
    c.picked.push(i); this.emit('scribble', { o: p.id });
    if (c.picked.length === 2) this.hangUp(p);
  }
  shown(c) { return c.all ? c.lines.length : Math.min(c.lines.length, 1 + Math.floor(c.t / 1.1)); }
  // Hanging up on purpose. Right for Greg, rude to everyone else.
  slam(p) {
    const c = p.call; if (!c) return; p.call = null; this.emit('hangup', { o: p.id });
    if (c.card) return this.settle(c.card, p.id);
    if (c.truth.trouble === 'greg') { this.points += 25; this.deed(p.id, 'gregs'); return this.radio('Greg says good night. He will call tomorrow.', true); }
    const truth = { ...c.truth, hung: (c.truth.hung || 0) + 1 };
    if (truth.hung > 1) return this.burn('We hung up on somebody twice.');
    this.radio('That was a real emergency. They are calling back.', false);
    const again = () => {
      const idle = this.shuffle(this.players.filter(q => !q.ring && !q.call));
      if (!idle.length) return this.later(1, again);
      idle[0].ring = { t: 0, hops: 0, truth }; idle[0].rang = this.t; this.emit('ring', { o: idle[0].id });
    };
    this.later(3, again);
  }
  hangUp(p) {
    const c = p.call; p.call = null;
    const lines = c.picked.map(i => c.lines[i]);
    let card = c.card;
    if (card) { card.lines = lines; this.settle(card, p.id); }
    else {
      const life = 62 + 9 * this.n - Math.min(20, (this.night - 1) * 4) + (this.deal('thick') ? 15 : 0);
      card = { id: 'c' + this.nextId++, kind: 'card', truth: c.truth, lines, place: null, svcs: [], done: [], keys: [], notes: [], left: life, life, fire: null, heat: 0, tries: 0, ruled: [], loc: { t: 'out' } };
      this.items.push(card); this.settle(card, p.id);
    }
    this.emit('hangup', { o: p.id });
  }

  // ---- sending trucks ----
  send(card, o) {
    if (!this.has(o, 'keys')) return;
    if (!card.place) return this.emit('nope', { o, text: 'NO PLACE STAMPED ON IT' });
    if (!card.keys.length) return this.emit('nope', { o, text: 'NO KEYS ON IT' });
    if (card.fire != null) return this.emit('nope', { o, text: "IT'S ON FIRE" });
    const svcs = [...new Set(card.keys.map(k => this.item(k).svc))], greg = card.truth.trouble === 'greg';
    const need = greg ? [] : this.book[card.truth.trouble].filter(s => !card.done.includes(s));
    const sentTo = card.place, okPlace = sentTo === card.truth.place;
    const noun = trouble(card.truth.trouble).lines[card.truth.line][1];
    const missing = okPlace ? need.filter(s => !svcs.includes(s)) : need;
    const extra = svcs.filter(s => !need.includes(s));
    this.deed(o, 'sent'); this.emit('chute', { o, id: card.id });
    for (const id of card.keys) {
      const k = this.item(id); k.loc = { t: 'out' };
      this.later(11 + this.rand() * 6 + (this.deal('spare') ? 7 : 0), () => { this.toBelt(k, this.rand() * this.n); this.emit('clink'); });
    }
    card.keys = []; card.loc = { t: 'out' };
    this.later(2.5, () => {
      if (greg) { this.items = this.items.filter(i => i !== card); this.radio(`${SERVICE_NAME[svcs[0]]} found Greg. Greg gave them soup.`, false); return this.emit('bounce'); }
      if (okPlace && !missing.length) {
        this.helped++; this.points += 100 + Math.round(Math.max(0, card.left)) - extra.length * 30;
        this.items = this.items.filter(i => i !== card);
        this.radio(extra.length ? WRONG[extra[0]](noun) + ' It still worked.' : `${cap(noun)}: sorted.`, true);
        return this.emit('solved', { o });
      }
      card.tries++; card.left = Math.max(8, card.left - 10);
      if (!okPlace) {
        card.place = null; if (!card.ruled.includes(sentTo)) card.ruled.push(sentTo);
        this.radio(`${SERVICE_NAME[svcs[0]]} searched ${place(sentTo).near.toLowerCase()}. Nobody there.`, false);
      } else {
        card.done.push(...svcs.filter(s => need.includes(s)));
        this.radio(extra.length ? WRONG[extra[0]](noun) : `${cap(noun)}: still waiting for ${missing.map(s => SERVICE_NAME[s]).join(' + ')}.`, false);
      }
      card.back = true;
      this.toBelt(card, this.rand() * this.n); this.emit('bounce');
    });
  }

  // ---- chaos ----
  raccoon(staff) { this.items.push({ id: 'r' + this.nextId++, kind: 'raccoon', staff, hits: 0, ate: [], hungry: staff ? 8 : 2, stay: staff ? 1e9 : 28, loc: { t: 'belt', p: this.rand() * this.n } }); }
  // One on the payroll coughs everything up and goes straight back to work.
  raccoonLeaves(r) {
    if (!r.staff) this.items = this.items.filter(i => i !== r);
    r.ate.forEach((id, i) => { const it = this.item(id); if (it) this.toBelt(it, r.loc.p + (i - r.ate.length / 2) * 0.16); });
    if (r.staff) { r.ate = []; r.hits = 0; r.hungry = 9; }
    this.emit('flee');
  }
  trigger(k) {
    this.lastEvent = k;
    if (k === 'raccoon') {
      this.raccoon(false);
      this.say('RACCOON ON THE BELT. TAP IT');
    } else if (k === 'reverse') { this.dir *= -1; this.say('THE BELT RUNS BACKWARD NOW'); }
    else if (k === 'fast') { this.fast = 13; this.say('SOMEBODY LEANED ON THE SPEED LEVER'); }
    else if (k === 'jam') { this.jam = 0; this.say('BELT JAM! EVERYBODY HOLD THE BELT'); }
    else if (k === 'dark') { this.dark = 13; this.say('BREAKER TRIPPED'); }
    else if (k === 'swap') { this.rot = mod(this.rot + 1 + Math.floor(this.rand() * (this.n - 1)), this.n); this.say('EVERYONE SWAP TOOLS'); }
    else if (k === 'flood') { this.players.forEach(p => this.ring(p)); this.say('EVERY PHONE AT ONCE'); }
    else if (k === 'memo') {
      const t = this.pick(TROUBLES), old = this.book[t.id].join();
      let need; do { need = this.shuffle(SERVICES).slice(0, 1 + Math.floor(this.rand() * 2)); } while (need.join() === old || need.slice().reverse().join() === old);
      this.book[t.id] = need; this.changed = [...this.changed.filter(x => x !== t.id), t.id].slice(-3);
      this.say('THE RULEBOOK JUST CHANGED');
    }
    this.emit('event', { e: k });
  }

  tick(dt) {
    if (this.phase !== 'night') return;
    this.t += dt;
    const due = this.timers.filter(x => x.at <= this.t);
    this.timers = this.timers.filter(x => x.at > this.t);
    due.forEach(x => x.fn());

    this.fast = Math.max(0, this.fast - dt); this.dark = Math.max(0, this.dark - dt);
    const v = this.speed * dt;
    for (const it of this.items) if (it.loc.t === 'belt') it.loc.p = mod(it.loc.p + v, this.n);

    // A jam clears as fast as there are hands on the belt, so one friend who is away only slows it down.
    if (this.jam != null) {
      const hands = this.players.filter(p => p.pull && p.on).length;
      this.jam = hands ? this.jam + dt * hands / this.n / PULL : Math.max(0, this.jam - dt * 0.2);
      if (this.jam >= 1) { this.jam = null; this.fast = Math.max(this.fast, 1.2); for (const p of this.players) { if (p.pull) this.deed(p.id, 'pulled'); p.pull = false; } this.emit('unjam'); }
    }

    // phones
    this.nextCall -= dt;
    if (this.nextCall <= 0 && this.t < this.len - 22) {
      const idle = this.players.filter(p => !p.ring && !p.call);
      if (idle.length) this.ring(this.shuffle(idle).sort((a, b) => a.rang - b.rang)[0]);
      const pace = [0, 21, 15.5, 12, 10, 8.8, 7.8][this.n] * Math.max(0.55, 1 - (this.night - 1) * 0.09);
      this.nextCall = pace * (0.8 + this.rand() * 0.4);
      if (this.players.some(p => p.ring?.t === 0 && p.ring.truth.trouble === 'greg')) this.nextCall *= 0.35; // Greg does not count as a call
    }
    for (const p of [...this.players]) {
      if (p.ring) {
        p.ring.t += dt;
        if (p.ring.t > 11) {
          const next = this.players[mod(this.seat(p.id) + 1, this.n)];
          if (p.ring.hops >= 1) { p.ring = null; this.burn('A caller gave up and hung up.'); }
          else if (next === p) { p.ring.hops++; p.ring.t = 0; }
          else if (!next.ring && !next.call) { next.ring = { ...p.ring, t: 0, hops: p.ring.hops + 1 }; p.ring = null; this.emit('ring', { o: next.id }); }
        }
      }
      if (p.call) { p.call.t += dt; if (p.call.t > 13) this.hangUp(p); }
    }

    // fuses and fire
    const hot = this.items.filter(i => i.kind === 'card' && i.fire != null);
    for (const c of this.items.filter(i => i.kind === 'card')) {
      const l = c.loc;
      if (l.t === 'out' || l.t === 'phone' || l.t === 'raccoon' || l.t === 'air') continue;
      if (c.fire != null) {
        c.fire += dt;
        if (c.fire > this.burnTime) {
          for (const id of c.keys) this.toBelt(this.item(id), l.t === 'belt' ? l.p : this.seat(l.o) + 0.5);
          this.items = this.items.filter(i => i !== c);
          if (c.truth.trouble === 'greg') { this.radio('That card was only Greg. Greg is fine.', true); this.emit('ash'); }
          else this.burn(`Nobody came for ${trouble(c.truth.trouble).lines[c.truth.line][1]}.`);
        }
        continue;
      }
      c.left -= dt;
      const near = hot.some(h => h !== c && (l.t === 'belt' ? h.loc.t === 'belt' && this.gap(h.loc.p, l.p) < 0.14 : h.loc.o === l.o && h.loc.t !== 'hand'));
      c.heat = near ? c.heat + dt : Math.max(0, c.heat - dt);
      if (c.left <= 0 || c.heat > 4) { c.fire = 0; c.heat = 0; this.emit('ignite', { id: c.id }); }
    }

    // raccoons
    for (const r of this.items.filter(i => i.kind === 'raccoon')) {
      r.hungry -= dt; r.stay -= dt;
      if (r.stay <= 0) { this.raccoonLeaves(r); continue; }
      if (r.hungry <= 0) {
        const food = r.ate.length < 4 && this.items.find(i => (i.kind === 'key' || (i.kind === 'card' && (r.staff ? i.fire != null : i.fire == null))) && i.loc.t === 'belt' && this.gap(i.loc.p, r.loc.p) < 0.3);
        if (food) { if (food.fire != null) { food.fire = null; food.heat = 0; food.left = 25; } food.loc = { t: 'raccoon' }; r.ate.push(food.id); r.hungry = 2.5; this.emit('gulp'); }
      }
      // It wanders against the belt so that it meets things.
      r.loc.p = mod(r.loc.p - this.speed * dt * 1.5, this.n);
    }

    // events
    this.nextEvent -= dt;
    if (this.nextEvent <= 0 && this.t < this.len - 10) {
      const can = EVENTS.filter(e => e.night <= this.night && (!e.players || this.n >= e.players) && e.k !== this.lastEvent && !(e.k === 'raccoon' && this.items.some(i => i.kind === 'raccoon')) && !(e.k === 'jam' && this.deal('grease')));
      this.trigger(this.pick(can).k);
      this.nextEvent = Math.max(13, 27 - this.night * 2.5) * (0.8 + this.rand() * 0.4);
    }
    if (this.phase === 'night' && this.t >= this.len) this.finish(true);
  }
  get burnTime() { return BURN_TIME * (this.deal('thick') ? 0.5 : 1); }
  get speed() { return this.jam != null ? 0 : this.dir * (this.fast > 0 ? 0.42 : 0.17) * (this.deal('grease') ? 1.45 : 1); }
  gap(a, b) { const d = mod(a - b, this.n); return Math.min(d, this.n - d); }
  burn(text) { this.burned++; this.radio(text, false); this.emit('ash'); if (this.burned >= MAX_BURNED) this.finish(false); }

  // ---- what each player is told ----
  snapshot(o) {
    const base = {
      phase: this.phase, night: this.night, you: o, points: this.points, total: this.total, helped: this.helped,
      players: this.players.map(p => ({ id: p.id, name: p.name, ink: p.ink, on: p.on, prac: !!p.prac, ring: !!p.ring, busy: !!p.call, hand: p.hand, pull: p.pull, vote: p.vote, tools: this.tools(p.id) })),
    };
    if (this.phase === 'lobby') return base;
    base.burned = this.burned; base.deals = this.deals;
    if (this.phase === 'report') return { ...base, won: this.won, offer: this.offer, log: this.log, deeds: this.players.map(p => ({ id: p.id, d: p.deeds })) };
    const me = this.player(o), c = me?.call;
    return {
      ...base, left: this.len - this.t, v: this.speed, dark: this.dark > 0, fast: this.fast > 0, jam: this.jam, arm: Math.max(0, ARM - (this.t - (me?.threw ?? -99))), banner: this.banner && this.t - this.banner.at < 2.6 ? this.banner : null,
      book: this.has(o, 'book') ? this.book : null, changed: this.changed,
      call: c && { lines: c.lines.slice(0, this.shown(c)), picked: c.picked, left: 1 - c.t / 13 },
      items: this.items.filter(i => i.loc.t !== 'out' && i.loc.t !== 'raccoon' && i.loc.t !== 'phone').map(i => {
        const b = { id: i.id, k: i.kind, l: i.loc.t === 'belt' ? { t: 'belt', p: +i.loc.p.toFixed(4) } : i.loc };
        if (i.kind === 'key') return { ...b, svc: i.svc, half: i.half };
        if (i.kind === 'raccoon') return { ...b, hits: i.hits, ate: i.ate.length, staff: !!i.staff };
        if (i.kind === 'card') return { ...b, lines: i.lines, place: i.place, svcs: i.svcs, done: i.done, keys: i.keys, notes: i.notes, f: +(Math.max(0, i.left) / i.life).toFixed(3), s: Math.ceil(i.left), fire: i.fire == null ? null : +(i.fire / this.burnTime).toFixed(2), wet: i.wet, back: i.back, ruled: i.ruled };
        return b;
      }),
    };
  }
}

const mod = (a, n) => ((a % n) + n) % n;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const cap = s => s[0].toUpperCase() + s.slice(1);
