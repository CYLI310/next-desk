// Draws one player's stretch of the machine and reports what can be pressed.
import { C, SVC_INK, DPR, text, block, measure, fit, wordStamp, canvas, hash, stamp } from './ink.js';
import { icon, keyArt, slab, sprite, truck } from './art.js';
import { PLACES, TROUBLES, SERVICES, SERVICE_NAME, NOTES, INKS, MAX_BURNED, CREWS, KEYS, ALL_KEYS } from './shared/content.js';

const mod = (a, n) => ((a % n) + n) % n;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const inBox = (b, x, y, m = 0) => b && x >= b.x - m && x <= b.x + b.w + m && y >= b.y - m && y <= b.y + b.h + m;
const CARD = 1.42, lerp = (a, b, t) => a + (b - a) * t;
const out = t => 1 - (1 - t) ** 3, over = t => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2; // over: arrives, goes a little past, settles
export const calm = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// coach: room for Dot's instructions during the practice shift.
export function layout(W, H, safe, coach) {
  const x = safe.l, w = W - safe.l - safe.r, y = safe.t, h = H - safe.t - safe.b, tall = h > w * .95;
  const L = { W, H, x, y, w, h, tall, belt: { x: 0, w: W } };
  const box = (x, y, w, h) => ({ x, y, w, h });
  if (tall) {
    const u = clamp(h / 800, .74, 1.35); L.u = u; let t = y;
    L.strip = box(x, t, w, 50 * u); t += 50 * u; const r = (coach ? 84 : 36) * u; L.radio = box(x, t, w, r); t += r;
    L.belt = box(0, t, W, 120 * u); t += 126 * u;
    const padH = 172 * u, padW = Math.min(w * .68, padH * 1.75);
    L.pad = box(x + 10, t + 4, padW, padH); L.phone = box(x + 10 + padW, t, w - padW - 10, padH * .98);
    t += padH + 12 * u; L.slots = box(x + 8, t, w - 16, 66 * u); t += 72 * u; L.acts = box(x + 8, t, w - 16, 48 * u); t += 56 * u;
    L.tool = box(x, t, w, y + h - t);
    L.call = box(x + 6, L.pad.y - 2, w - 12, L.acts.y + L.acts.h - L.pad.y + 4);
  } else {
    const u = clamp(h / 720, .54, 1.5); L.u = u; let t = y;
    const s = Math.max(30, 48 * u); L.strip = box(x, t, w * .56, s); L.radio = box(x + w * .56, t, w * .44, s); t += s; if (coach) { const r = Math.max(40, 62 * u); L.strip.w = w; L.radio = box(x, t, w, r); t += r; }
    const bh = Math.max(74, 142 * u); L.belt = box(0, t, W, bh); t += bh + 6 * u;
    const rest = y + h - t, left = w * .47, ah = Math.max(38, 54 * u), sh = Math.max(46, 92 * u), padH = rest - ah - sh - 26 * u;
    const padW = Math.min(left * .74, padH * 2.1);
    L.pad = box(x + 14, t + 5, padW, padH); L.phone = box(x + 14 + padW, t, left - padW - 14, padH);
    L.slots = box(x + 12, t + padH + 12 * u, left - 12, sh); L.acts = box(x + 12, t + padH + sh + 18 * u, left - 12, ah);
    L.tool = box(x + left + 16, t, w - left - 16, rest);
    L.call = box(x + 8, t, left, rest - 6);
  }
  return L;
}

export class View {
  constructor(cv) { this.cv = cv; this.ctx = cv.getContext('2d'); this.hits = []; this.pos = new Map(); this.seen = new Map(); this.tab = null; this.light = null; this.roll = 0; this.shake = 0; this.aim = null; this.nudge = -9; this.tabKey = ''; this.dropAt = null; this.down = null; this.reset(); }
  // Everything that is only remembered for the sake of movement.
  reset() { this.seen.clear(); this.pos.clear(); this.spots = new Map(); this.was = new Map(); this.acts = []; this.queue = []; this.frames = 0; this.toolKey = ''; this.toolAt = this.tabAt = this.callAt = this.lostAt = this.knockAt = this.darkAt = -9; this.lost = null; this.tabWas = null; }
  resize(W, H, safe) { this.safe = safe; this.W = W; this.H = H; this.cv.width = W * DPR; this.cv.height = H * DPR; this.cv.style.width = W + 'px'; this.cv.style.height = H + 'px'; this.L = layout(W, H, safe, this.coached); this.bg = null; this.dark = null; this.spots.clear(); }
  hit(box, o) { this.hits.push({ ...box, ...o }); }
  at(x, y) { for (let i = this.hits.length - 1; i >= 0; i--) if (inBox(this.hits[i], x, y, this.hits[i].m || 0)) return this.hits[i]; return null; }
  me(s) { return s.players.find(p => p.id === s.you); }
  seat(s) { return s.players.findIndex(p => p.id === s.you); }
  versus(s) { const m = s.rules?.mode; return m === 'potato' || m === 'crews' ? m : null; }
  who(s, fn) { const me = this.me(s), v = this.versus(s); return s.players.filter(p => p.id !== s.you && v !== 'potato' && (!v || p.crew === me.crew) && p.tools.some(t => t.startsWith(fn))).map(p => p.name).join(' OR '); }
  nextTo(s, d) { return s.players[mod(this.seat(s) + d, s.players.length)]; }

  dirOf(s) { if (s.v) this.dir = Math.sign(s.v); return this.dir || 1; }
  pad(s) { return s.items.find(i => i.l.t === 'pad' && i.l.o === s.you); }
  // Which of this player's tools a card is waiting for, if any. Those cards glow.
  wants(s, it) {
    if (it.k !== 'card' || it.fire != null) return null; const me = this.me(s), has = f => me.tools.some(t => t.startsWith(f)), asked = it.svcs.some(x => !it.done.includes(x));
    return !it.place && has('map') ? 'map' : !asked && has('book') ? 'book' : it.place && asked && has('keys') ? 'keys' : null;
  }
  // A parked card this player cannot help with is only losing time.
  stray(s) {
    const c = s.players.length > 1 && s.items.find(i => i.k === 'card' && i.fire == null && i.l.t === 'slot' && i.l.o === s.you); if (!c) return '';
    const who = this.who(s, !c.place ? 'map' : c.svcs.some(x => !c.done.includes(x)) ? 'keys' : 'book'); return who ? `YOUR PARKED CARD NEEDS ${who}. TAP IT, THEN PASS IT ON` : '';
  }
  // Stamps on the card that no key answers yet.
  lacking(it) { const got = it.keys.map(k => ALL_KEYS.find(q => q.id === k).svc); return it.svcs.filter(x => !it.done.includes(x) && !got.includes(x)); }
  whole(s, it) { return this.wants(s, it) === 'keys' && !this.lacking(it).length; }
  // A card that lands on the desk opens the tool it needs. Stamping never turns the page, there may be a second stamp to find.
  turnPage(s, tools) {
    const c = this.pad(s), w = c && this.wants(s, c), key = c ? `${c.id}|${c.place || ''}|${w}` : ''; if (key === this.tabKey) return;
    const [id, place] = this.tabKey.split('|'), stamped = c && id === c.id && place === (c.place || ''); this.tabKey = key; if (w && tools.includes(w) && !(stamped && w === 'keys')) this.tab = w;
  }
  plateOf(s, id) { const b = this.L.strip, i = s.players.findIndex(p => p.id === id), w = b.w / s.players.length; return { x: b.x + (Math.max(0, i) + .5) * w, y: b.y + b.h / 2 }; }

  // The lot under sodium lamps: painted bays and tyre marks on orange.
  ground() {
    if (this.bg) return this.bg;
    const c = canvas(this.W * DPR, this.H * DPR), g = c.getContext('2d'); g.scale(DPR, DPR); g.fillStyle = C.ground; g.fillRect(0, 0, this.W, this.H);
    const S = 420, tile = stamp('lot', S, S, C.groundDark, g => {
      g.lineWidth = 7; g.beginPath(); for (let i = 0; i < 6; i++) { const x = 22 + i * 74; g.moveTo(x + 18, 24); g.lineTo(x - 4, 178); g.moveTo(x - 6, 236); g.lineTo(x + 15, 392); } g.moveTo(0, 206); g.lineTo(S, 203); g.stroke();
    }, 1.5);
    for (let y = -60; y < this.H; y += S - 14) for (let x = -((y / 9) % 60) - 40; x < this.W; x += S - 8) g.drawImage(tile, x, y, S, S);
    return this.bg = c;
  }
  clear() { const g = this.ctx; g.setTransform(DPR, 0, 0, DPR, 0, 0); g.drawImage(this.ground(), 0, 0, this.W, this.H); }

  fresh(key, now) { let t = this.seen.get(key); if (t == null) { if (this.seen.size > 600) this.seen.clear(); this.seen.set(key, t = now); } return now - t; }
  // A stamp comes down big, then bites.
  slam(key, now, fn) { const a = this.fresh(key, now), g = this.ctx, k = a < .13 ? 1.9 - a / .13 * .98 : a < .2 ? .92 + (a - .13) : 1; g.save(); if (k !== 1) g.scale(k, k); fn(); g.restore(); }

  beltArt(b, now, dt, v, o = {}) {
    const g = this.ctx, u = b.h / 120; this.roll += v * this.W * dt;
    const lip = 19 * u; g.fillStyle = C.ink; slab(g, b.x - 10, b.y, b.w + 20, b.h, 5, 1.5); g.fill();
    const y0 = b.y + lip, h = b.h - lip - 9 * u; g.fillStyle = '#3f2147'; g.fillRect(b.x, y0, b.w, h);
    g.save(); g.beginPath(); g.rect(b.x, y0, b.w, h); g.clip();
    const step = 92 * u, lean = (v || this.dir || 1) > 0 ? 20 * u : -20 * u; g.strokeStyle = '#5b3063'; g.lineWidth = 9 * u; g.lineJoin = 'miter'; g.beginPath();
    for (let x = mod(this.roll, step) - step * 2; x < b.w + step; x += step) { g.moveTo(x, y0 - 4); g.lineTo(x + lean, y0 + h / 2); g.lineTo(x, y0 + h + 4); }
    g.stroke(); g.restore();
    // The two drums the belt turns on are mostly on the neighbours' screens.
    if (!o.noDrums) for (const cx of [b.x - b.h * .24, b.x + b.w + b.h * .24]) {
      g.save(); g.translate(cx, b.y + b.h * .56); g.rotate(this.roll / (b.h * .5)); g.drawImage(stamp('drum', b.h * 1.05, b.h * 1.05, C.lamp, (g, w) => {
        const r = w / 2; g.translate(r, r); g.beginPath(); g.arc(0, 0, r * .95, 0, 7); g.fill(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = r * .13;
        for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(r * .3, 0); g.lineTo(r * .78, 0); g.stroke(); } g.beginPath(); g.arc(0, 0, r * .14, 0, 7); g.fill();
      }), -b.h * .525, -b.h * .525, b.h * 1.05, b.h * 1.05); g.restore();
    }
    return { lip, y: y0, h, u };
  }

  fuse(x, y, w, f, sec, now, th = 5) {
    const g = this.ctx, e = x + w * clamp(f, 0, 1), low = sec <= 15;
    g.lineCap = 'round'; g.strokeStyle = C.cardShade; g.lineWidth = th * .5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + w, y); g.stroke();
    g.strokeStyle = low ? SVC_INK.fire : C.ink; g.lineWidth = th; g.beginPath(); g.moveTo(x, y); g.lineTo(e, y); g.stroke();
    const r = th * (low ? 2.6 : 1.7) * (1 + .25 * Math.sin(now * 23)); g.fillStyle = low ? SVC_INK.fire : C.ground; g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 + now * 5, q = i % 2 ? r * .45 : r; g.lineTo(e + Math.cos(a) * q, y + Math.sin(a) * q); } g.fill();
  }
  flames(x, y, w, h, f, now, id) {
    const g = this.ctx, n = Math.max(3, Math.round(w / 34)), lit = id && !this.calm ? Math.max(.05, over(clamp(this.fresh('lit' + id, now) / .35, 0, 1))) : 1;
    for (let i = 0; i < n; i++) {
      const s = h * lit * (.55 + f * .45) * (.75 + .3 * Math.sin(now * 11 + i * 2.1)), cx = x + (i + .5) * w / n, flip = Math.sin(now * 8 + i * 3) > 0 ? 1 : -1;
      for (const [k, col, q] of [[1, '#d01f2b', 64], [.56, '#ffd24a', 40]]) { g.save(); g.translate(cx, y + h * .98 - s * k / 2); g.scale(flip * s * k / q, s * k / q); g.drawImage(sprite('flame', q, col), -q / 2, -q / 2, q, q); g.restore(); }
    }
  }

  miniCard(it, x, y, h, now, glow) {
    const g = this.ctx, w = h * CARD, r = (hash(it.id.length * 7 + +it.id.slice(1) * 13) - .5) * .12;
    g.save(); g.translate(x, y - (glow && now - this.nudge < .9 ? Math.abs(Math.sin((now - this.nudge) * 10)) * h * .12 : 0)); g.rotate(r);
    if (glow) for (const [q, col] of [[h * .15 + 1, C.ink], [h * (.105 + Math.sin(now * 5) * .022), '#ffd24a']]) { g.fillStyle = col; slab(g, -w / 2 - q, -h / 2 - q, w + q * 2, h + q * 2, it.id); g.fill(); }
    g.fillStyle = 'rgba(20,5,25,.45)'; slab(g, -w / 2 + 4, -h / 2 + 5, w, h, it.id); g.fill();
    g.fillStyle = it.wet ? '#e3d3c4' : C.card; slab(g, -w / 2, -h / 2, w, h, it.id); g.fill(); this.blame(this.snap, it, -w / 2, -h / 2, h * .3);
    this.fuse(-w / 2 + 8, -h / 2 + 8, w - 16, it.f, it.s, now, 4);
    const p = h * .5;
    if (it.place) this.slam(it.id + it.place, now, () => icon(g, it.place, -w / 2 + p * .62, h * .1, p, C.ink));
    else { text(g, '?', -w / 2 + p * .62, h * .1 - p * .34, p * .68, C.groundDark, { align: 'center', weight: 1.2 }); }
    const list = [...it.done, ...it.svcs.filter(s => !it.done.includes(s))];
    if (!list.length) text(g, '? ?', w * .2, h * .02, h * .24, C.groundDark, { align: 'center', weight: 1.1 });
    list.slice(0, 4).forEach((s, i) => { const q = h * (list.length > 2 ? .29 : .36), cx = w * .06 + (i % 2) * q * 1.08 + q / 2, cy = list.length > 2 ? -h * .07 + (i >> 1) * q * 1.06 : h * .02; g.globalAlpha = it.done.includes(s) ? .28 : 1; icon(g, s, cx, cy, q, SVC_INK[s]); g.globalAlpha = 1; });
    it.keys.forEach((k, i) => keyArt(g, ALL_KEYS.find(q => q.id === k).svc, w / 2 - 3 - i * h * .2, h * .42, h * .42, .2 + i * .1));
    it.notes.forEach((n, i) => { const q = wordStamp(NOTES[n.n], h * .17, INKS[n.ink]); g.save(); g.translate(-w * .05 + i * 10, h * (i ? -.16 : .34)); g.rotate(-.16 + i * .3); this.slam(it.id + n.n + n.ink, now, () => { g.fillStyle = C.card; g.fillRect(-q.w / 2, -q.h / 2, q.w, q.h); g.drawImage(q.c, -q.w / 2, -q.h / 2, q.w, q.h); }); g.restore(); });
    if (it.fire != null) this.flames(-w / 2 - 4, -h * .75, w + 8, h * 1.15, it.fire, now, it.id);
    g.restore(); return w;
  }
  thing(it, x, y, h, now, glow) {
    if (it.k === 'card') return this.miniCard(it, x, y, h, now, glow);
    if (it.k === 'key') { if (glow) { const g = this.ctx; g.strokeStyle = '#ffd24a'; g.lineWidth = 5; g.beginPath(); g.ellipse(x, y, h * .56, h * (.56 + Math.sin(now * 5) * .03), 0, 0, 7); g.stroke(); } keyArt(this.ctx, it.svc, x, y, h * .92, (hash(+it.id[1] * 9) - .5) * .5); return h * .75; }
    if (it.k === 'mug') { this.plate(x, y, h * .46); icon(this.ctx, 'mug', x, y, h * .82, '#5a2c14'); return h * .85; }
    if (it.k === 'raccoon') {
      const g = this.ctx, b = Math.abs(Math.sin(now * 9)) * h * .09, s = h * (1.12 + it.ate * .12); g.fillStyle = C.lamp; g.beginPath(); g.ellipse(x, y - b, s * .45, s * .46, 0, 0, 7); g.fill();
      const sl = now - (this.seen.get('hit' + it.id) ?? -9), sq = sl < .22 && !this.calm ? Math.sin(sl / .22 * Math.PI) : 0; if (sq) { g.strokeStyle = '#ffd24a'; g.lineWidth = h * .07; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.28 + it.hits; g.moveTo(x + Math.cos(a) * s * .6, y - b + Math.sin(a) * s * .6); g.lineTo(x + Math.cos(a) * s * (.62 + sq * .25), y - b + Math.sin(a) * s * (.62 + sq * .25)); } g.stroke(); } g.save(); g.translate(x, y - b); g.scale(1 + sq * .28, 1 - sq * .34); icon(g, 'raccoon', 0, 0, s, C.ink, Math.sin(now * 13) * (.05 + it.hits * .06)); g.restore(); if (!it.staff || it.ate) text(g, String(5 - it.hits), x + s * .42, y - s * .55, h * .28, '#fff', { weight: 1.5 });
      if (it.staff) { const q = wordStamp('STAFF', h * .17, SVC_INK.fire); g.save(); g.translate(x, y + h * .44); g.rotate(-.06); g.fillStyle = C.card; g.fillRect(-q.w / 2, -q.h / 2, q.w, q.h); g.drawImage(q.c, -q.w / 2, -q.h / 2, q.w, q.h); g.restore(); } return s;
    }
  }
  plate(x, y, r) { const g = this.ctx; g.fillStyle = C.card; g.beginPath(); g.ellipse(x, y, r, r * .97, 0, 0, 7); g.fill(); }

  // ---- movement ----
  // Nothing jumps. A thing that changes place travels there from wherever it was last drawn, in a low arc.
  glide(id, zone, x, y, h, now, born) {
    let q = this.spots.get(id); if (!q) this.spots.set(id, q = { zone, t: -9, ...(born && { t: now + (born.wait || 0), from: born, len: born.len }) });
    else if (q.zone !== zone) { q.from = { x: q.x, y: q.y, h: q.h }; q.zone = zone; q.t = now; q.len = .26; }
    const a = this.calm ? 1 : clamp((now - q.t) / (q.len || .26), 0, 1); q.seen = this.frames;
    if (a < 1 && q.from) { const e = q.from.drop ? (a < .62 ? (a / .62) ** 2 : 1 - Math.sin((a - .62) / .38 * Math.PI) * .13) : over(a); q.x = lerp(q.from.x, x, e); q.y = lerp(q.from.y, y, e) - (q.from.drop ? 0 : Math.sin(a * Math.PI) * 14 * this.L.u); q.h = lerp(q.from.h, h, Math.min(1, e)); }
    else { q.x = x; q.y = y; q.h = h; } return q;
  }
  // What the rules say just happened. Timed from the next drawing.
  event(f) { if (this.queue.length < 20) this.queue.push(f); }
  act(k, now, o) { if (!this.calm && this.acts.length < 24) this.acts.push({ k, t: now, ...o }); }
  // Compare with the last drawing: what burned, what was saved, who ran away.
  notice(s, now) {
    this.frames++; this.calm = calm(); const L = this.L, me = s.you, gone = new Set(this.was.keys());
    for (const f of this.queue.splice(0)) {
      if (f.k === 'chute') this.act(f.o === me ? 'drive' : 'pass', now, { o: f.o, svcs: f.svcs?.length ? f.svcs : ['police'] });
      if (f.k === 'solved') this.act(f.o === me ? 'sorted' : 'tick', now, { o: f.o, pts: f.pts });
      if (f.k === 'thunk' && f.o === me) this.knockAt = now;
    }
    for (const it of s.items) {
      const w = this.was.get(it.id); gone.delete(it.id); if (!w) continue; const q = this.spots.get(it.id);
      if (w.fire != null && it.fire == null) { this.seen.delete('lit' + it.id); if (q) this.act('douse', now, { x: q.x, y: q.y, h: q.h }); } if (it.hits > w.hits) this.seen.set('hit' + it.id, now);
    }
    for (const id of gone) { const w = this.was.get(id), q = this.spots.get(id); if (!q) continue; if (w.fire != null) this.act('ash', now, { x: q.x, y: q.y, h: q.h, to: s.burned - 1, id }); else if (w.k === 'raccoon') this.act('flee', now, { x: q.x, y: q.y, h: q.h }); }
    this.was.clear(); for (const it of s.items) this.was.set(it.id, { k: it.k, fire: it.fire, hits: it.hits }); for (const [id, q] of this.spots) if (q.seen < this.frames - 1) this.spots.delete(id);
    if (this.lost != null && s.burned > this.lost) this.lostAt = now; this.lost = s.burned; if (!s.call) this.callOn = false; else { if (!this.callOn) this.callIn = now; this.callOn = true; this.callAt = now; }
    if (!s.dark) this.darkOn = false; else if (!this.darkOn) { this.darkOn = true; this.darkAt = now; }
    this.acts = this.acts.filter(a => now - a.t < (a.k === 'drive' ? 3.2 : 1.1));
  }
  // Fast things are printed again and again with less ink each time.
  trail(n, gap, at, draw) { const g = this.ctx; for (let i = n; i >= 1; i--) { g.globalAlpha = .34 * (1 - i / (n + 1)); draw(at(i * gap), true); } g.globalAlpha = 1; draw(at(0)); }
  road() { const L = this.L, h = 70 * L.u; return { h, y: L.pad.y + L.pad.h - h * .3, x: L.pad.x + L.pad.w * .34 }; }
  // Backs up a hand's width, then goes.
  along(a, i) { const q = this.road(), r = { x: q.x - i * q.h * 1.55, h: q.h }, t = a - .16 - i * .09; return t < 0 ? r.x : t < .2 ? r.x - Math.sin(t / .2 * Math.PI / 2) * r.h * .28 : r.x - r.h * .28 + ((t - .2) / .62) ** 2.4 * (this.W - r.x + r.h * 3); }
  // Rubber left on the lot, under everything else.
  marks(now) {
    const g = this.ctx, r = this.road(); for (const a of this.acts) if (a.k === 'drive') { const t = now - a.t, x = Math.min(this.W + 20, this.along(t, 0) - r.h * .5), x0 = r.x - r.h * .6; if (x < x0 + 20) continue;
      g.globalAlpha = .75 * clamp((3.1 - t) / 1.4, 0, 1); g.strokeStyle = C.ash; g.lineCap = 'butt'; for (const [dy, w, j] of [[.3, 7, 0], [.44, 6, 3]]) { g.lineWidth = w * this.L.u; g.setLineDash([11, 3, 17, 4]); g.lineDashOffset = j * 5; g.beginPath(); g.moveTo(x0, r.y + r.h * dy); g.lineTo(x, r.y + r.h * (dy - .02)); g.stroke(); } g.setLineDash([]); g.globalAlpha = 1; }
  }
  drawActs(s, now) {
    const g = this.ctx, u = this.L.u, r = this.road(), rnd = (i, k) => hash(i * 37 + k * 101) - .5;
    for (const a of this.acts) {
      const t = now - a.t;
      if (a.k === 'drive') a.svcs.forEach((v, i) => {
        const at = d => this.along(t - d, i), x = at(0), grow = clamp((t - i * .12) / .16, 0, 1); if (!grow || x > this.W + r.h * 2) return; const fast = t - i * .09 > .42;
        this.trail(fast ? 3 : 0, .055, at, q => truck(g, v, q, r.y, r.h * (grow < 1 ? .4 + over(grow) * .6 : 1), q / (r.h * .14), Math.sin(now * 38 + i) * 1.6));
        if (t < .3 && !i) { const k = t / .3; g.save(); g.translate(x - r.h * .25, lerp(r.y - r.h * 1.15, r.y - r.h * .1, k * k)); g.rotate(k * .5); g.scale(1 - k * .75, 1 - k * .75); g.fillStyle = C.card; slab(g, -r.h * .7, -r.h * .5, r.h * 1.4, r.h, 5); g.fill(); g.strokeStyle = C.ink; g.lineWidth = 3; g.stroke(); g.restore(); }
        if (fast) for (let j = 0; j < 4; j++) { const k = (now * 3 + j / 4) % 1; g.globalAlpha = (1 - k) * .8; g.fillStyle = C.lamp; g.beginPath(); g.arc(x - r.h * (.9 + k * .8), r.y + r.h * (.38 - k * .3 + rnd(j, 1) * .12), r.h * (.06 + k * .13), 0, 7); g.fill(); } g.globalAlpha = 1;
      });
      if (a.k === 'pass' || a.k === 'tick') { const p = this.plateOf(s, a.o), b = this.L.strip, w = b.w / s.players.length; if (t > 1) continue; g.save(); g.beginPath(); g.rect(p.x - w / 2 + 2, b.y, w - 4, b.h); g.clip();
        if (a.k === 'pass') truck(g, a.svcs[0], p.x - w * .7 + w * 1.6 * t ** 1.5, p.y + b.h * .06, b.h * .62, t * 20); else { const k = t < .16 ? 2 - t / .16 : 1; icon(g, 'check', p.x, p.y, b.h * .72 * k, SVC_INK.medic); } g.restore(); }
      if (a.k === 'sorted' && t < 1.05) { const P = this.L.pad, q = wordStamp('SORTED', 25 * u, SVC_INK.medic), k = t < .12 ? 2 - t / .12 : t > .85 ? 1 - (t - .85) * 4 : 1; g.save(); g.translate(P.x + P.w * .56, P.y + P.h * .3); g.rotate(-.1); g.scale(k, k); g.fillStyle = C.card; slab(g, -q.w / 2, -q.h / 2, q.w, q.h, 9); g.fill(); g.drawImage(q.c, -q.w / 2, -q.h / 2, q.w, q.h); if (a.pts) { const z = 19 * u, n = `+${Math.round(a.pts * out(clamp(t / .5, 0, 1)))}`, w = measure(n, z) + 16; g.fillStyle = C.ink; slab(g, q.w * .5 - w * .6, q.h * .3, w, z * 1.7, 4); g.fill(); text(g, n, q.w * .5 - w * .6 + 8, q.h * .3 + z * .36, z, '#9df0b4', { weight: 1.3 }); } g.restore(); }
      if (a.k === 'ash') {
        const w = a.h * CARD; const C7 = a.h > 90 ? 8 : 5, R5 = a.h > 90 ? 5 : 3; for (let i = 0; i < C7 * R5; i++) { const k = clamp((t - (i % C7) * .028 - rnd(i, 9) * .06) / .8, 0, 1), z = a.h / R5 * (1.12 + rnd(i, 4) * .5) * (1 - k); if (z < 1) continue; const x = a.x + ((i % C7) - (C7 - 1) / 2) / C7 * w + rnd(i, 2) * w * .5 * k + Math.sin(now * 5 + i) * 5 * k, y = a.y + ((i / C7 | 0) - (R5 - 1) / 2) / R5 * a.h - k * a.h * (.5 + rnd(i, 3) * .7) + k * k * a.h * .25; g.save(); g.translate(x, y); g.rotate(rnd(i, 5) * 8 * k); g.fillStyle = k < .07 ? C.card : k < .24 ? '#d01f2b' : i % 3 ? C.ink : C.ash; slab(g, -z / 2, -z / 2, z, z * .8, i, z * .16); g.fill(); g.restore(); }
        const c = this.lamps?.[a.to], k = clamp(t / .62, 0, 1); if (c && k < 1) { const at = d => { const e = clamp(k - d, 0, 1) ** 1.6; return [lerp(a.x, c.x, e), lerp(a.y, c.y, e) - Math.sin(e * Math.PI) * 30 * u, lerp(Math.min(a.h * .8, 80 * u), c.q, e)]; }; this.trail(3, .05, at, ([x, y, z]) => icon(g, 'flame', x, y, z, '#ff5a3c')); }
      }
      if (a.k === 'douse') { const k = clamp(t / .55, 0, 1); for (let i = 0; i < 16; i++) { const v = -2.7 + i * .145 + rnd(i, 7) * .2, d = a.h * (.5 + rnd(i, 8) * .5) * out(k) * 1.5, z = Math.min(a.h * .09, 6 * u) * (1 - k) + .5; g.fillStyle = i % 3 ? '#5a2c14' : '#8a4a22'; g.beginPath(); g.ellipse(a.x + Math.cos(v) * d * 1.3, a.y + Math.sin(v) * d + k * k * a.h * .9, z, z * 1.5, v, 0, 7); g.fill(); }
        g.strokeStyle = C.card; g.lineCap = 'round'; for (let i = 0; i < 4; i++) { const q = clamp((t - .1 - i * .07) / .8, 0, 1); if (!q || q === 1) continue; g.globalAlpha = 1 - q; g.lineWidth = Math.min(a.h * .07, 6 * u) * (1 - q * .6); const x = a.x + (i - 1.5) * a.h * .34, y = a.y - q * a.h * .8, z = a.h * .16; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + z, y - z, x, y - z * 2); g.quadraticCurveTo(x - z, y - z * 3, x, y - z * 4); g.stroke(); } g.globalAlpha = 1; }
      if (a.k === 'flee' && t < .8) { const at = d => { const k = clamp((t - d) / .75, 0, 1); return [a.x + (a.x > this.W / 2 ? 1 : -1) * k * this.W * .6, a.y - Math.sin(k * 2.6) * a.h * 1.9 + k * k * a.h * .7, k * 9]; }; this.trail(3, .05, at, ([x, y, q], ghost) => { g.fillStyle = C.lamp; g.beginPath(); g.ellipse(x, y, a.h * .5, a.h * .5, 0, 0, 7); g.fill(); if (!ghost) icon(g, 'raccoon', x, y, a.h, C.ink, q); }); }
    }
  }
  // The rubber stamp itself: down, bite, and away again.
  rubber(key, now, x, y, z, col) {
    const a = this.fresh('rub' + key, now); if (a > .34 || this.calm) return; const g = this.ctx, up = a < .07 ? 1 - a / .07 : a < .13 ? 0 : out((a - .13) / .21), w = z * 1.16;
    g.save(); g.translate(x + up * z * .5, y - up * z * 1.5); g.rotate(up * .3); g.globalAlpha = a < .16 ? 1 : 1 - (a - .16) / .18; g.fillStyle = col; slab(g, -w / 2, z * .2, w, z * .24, 3, 1.5); g.fill(); g.fillStyle = '#8a4a22'; slab(g, -w * .46, -z * .06, w * .92, z * .28, 4, 1.5); g.fill(); slab(g, -z * .11, -z * .6, z * .22, z * .56, 6, 1.5); g.fill(); g.beginPath(); g.ellipse(0, -z * .72, z * .25, z * .21, 0, 0, 7); g.fill(); g.restore();
  }

  // ---- whole screen ----
  night(s, now, dt, pointer) {
    if (!!s.coach !== !!this.coached) { this.coached = !!s.coach; this.L = layout(this.W, this.H, this.safe, this.coached); this.pos.clear(); this.spots.clear(); }
    const g = this.ctx, L = this.L, u = L.u; this.snap = s; this.notice(s, now); this.hits = []; this.clear(); this.marks(now); g.save(); if (this.calm) this.shake = 0;
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt); g.translate((hash(now * 60 | 0) - .5) * this.shake * 13, (hash((now * 60 | 0) + 5) - .5) * this.shake * 10); }
    const me = this.me(s), seat = this.seat(s), n = s.players.length;
    const tools = me.tools.map(t => t.replace(/\d/, '')); if (!tools.includes(this.tab)) this.tab = tools[0]; this.turnPage(s, tools);
    const padCard = this.pad(s), short = padCard && this.wants(s, padCard) === 'keys' ? this.lacking(padCard) : [], free = v => s.items.some(i => i.k === 'key' && i.svc === v && i.l.t === 'hook');
    this.glows = it => it.k === 'card' ? !s.coach && !!this.wants(s, it) : it.k === 'key' && short.includes(it.svc) && !free(it.svc);
    this.strip(s, now); if (s.coach) this.coachLine(s, now); else this.radioLine(s, now);

    const b = this.beltArt(L.belt, now, dt, s.v); this.hit(L.belt, { zone: 'belt' });
    const dir = this.dirOf(s), back = dir > 0 ? -1 : 1, from = this.nextTo(s, back), to = this.nextTo(s, -back), ts = 10.5 * b.u, ty = L.belt.y + 5 * b.u;
    if (n > 1) {
      const A = `FROM ${from.name}`, B = `TO ${to.name}`, l = dir > 0 ? A : `< ${B}`, r = dir > 0 ? `${B} >` : A;
      text(g, l, L.x + 10, ty, ts, '#ffd9a0', { weight: 1.2 }); text(g, r, L.x + L.w - 10, ty, ts, '#ffd9a0', { align: 'right', weight: 1.2 });
    } else text(g, dir > 0 ? 'COMES BACK AROUND >' : '< COMES BACK AROUND', L.x + L.w / 2, ty, ts, '#ffd9a0', { align: 'center', weight: 1.2 });

    // Tools, then desk, then whatever rides the belt.
    this.tool(s, now, tools); this.desk(s, now);
    const held = [], air = [], ih = b.h * .74, by = b.y + b.h / 2;
    for (const it of s.items) {
      if (it.l.t === 'hand') { if (it.l.o === s.you) held.push(it); continue; }
      if (it.l.t === 'air') air.push(it);
      if (it.l.t !== 'belt') { this.pos.delete(it.id); continue; }
      const v = it.k === 'raccoon' ? -s.v * .5 : s.v, target = mod(it.l.p + v * Math.min(.5, now - s.at), n);
      let p = this.pos.get(it.id); const d = p == null ? 9 : mod(target - p + n / 2, n) - n / 2; p = Math.abs(d) > .25 ? target : mod(p + v * dt + (d - v * dt) * .2, n); this.pos.set(it.id, p);
      const f = mod(p - seat + .5, n) - .5, lane = (hash(+it.id.slice(1) * 5 + it.k.length) - .5) * b.h * .16;
      const all = n === 1 ? [f, f + 1, f - 1] : [f], main = all.reduce((a, q) => Math.abs(q - .5) < Math.abs(a - .5) ? q : a);
      for (const q of all) if (q > -.3 && q < 1.3) {
        // Things that turn up in the middle of the belt were dropped there from above.
        const x = q * L.W, at = q === main ? this.glide(it.id, 'belt', x, by + lane, ih, now, q > .04 && q < .96 && { x, y: -ih, h: ih * 1.25, drop: true, len: .5, wait: this.frames < 3 ? .25 + hash(+it.id.slice(1) * 7 + 3) * .5 : 0 }) : { x, y: by + lane, h: ih }, w = this.thing(it, at.x, at.y, at.h, now, this.glows(it));
        this.hit({ x: x - w / 2, y: by - b.h / 2, w, h: b.h }, { item: it.id, kind: it.k, zone: 'belt', m: 8 });
      }
    }
    if (s.jam != null) this.jamArt(s, now);
    if (s.call) this.call(s, now); else if (me.ring) this.hit(L.phone, { do: { a: 'answer' } });
    if (s.banner && s.jam == null) this.bannerArt(s, now);
    if (s.coach && !held.length) this.point(s, now);
    for (const it of air) this.flying(s, it, ih, now);
    this.drawActs(s, now);
    g.restore();
    if (s.dark) this.blackout(s, now, pointer);
    if (held.length && pointer) this.aimArt(s, held[0], ih, now, pointer);
    for (const it of held) if (pointer) { const h = it.k === 'card' ? ih * 1.15 : ih * 1.2, x = pointer.x, y = pointer.y - (pointer.touch ? h * .35 : 0), was = this.spots.get(it.id), vx = was?.zone === 'hand' && dt ? clamp((x - was.x) / dt / 2600, -.5, .5) : 0; this.spots.set(it.id, { zone: 'hand', x, y, h, t: -9, seen: this.frames, lean: lerp(was?.lean || 0, vx, .25) });
      g.save(); g.translate(x, y); g.rotate(this.calm ? 0 : this.spots.get(it.id).lean); this.thing(it, 0, 0, h, now); g.restore(); }
    this.aimTag();
  }

  // Thrown things tumble between a name at the top and a desk. Third parties only see the belt.
  flying(s, it, h, now) {
    const a0 = clamp(this.fresh('air' + it.l.id, now) / .8, 0, 1), g = this.ctx, P = this.L.pad, desk = { x: P.x + P.w / 2, y: P.y + P.h / 2 }; let A, B, size;
    if (it.l.to === s.you) { A = this.plateOf(s, it.l.o); B = desk; size = a => .35 + a * .85; } else if (it.l.o === s.you) { A = this.dropAt || desk; B = this.plateOf(s, it.l.to); size = a => 1.1 - a * .85; } else return;
    const at = d => Math.max(0, a0 - d), X = a => A.x + (B.x - A.x) * a, Y = a => A.y + (B.y - A.y) * a - Math.sin(a * Math.PI) * this.H * .09;
    this.trail(this.calm ? 0 : 3, .07, at, (a, ghost) => { const k = size(a); g.save(); g.translate(X(a), Y(a)); g.rotate((1 - a) * (it.l.to === s.you ? -7 : 7)); g.scale(k, k); if (!ghost) this.thing(it, 0, 0, h, now); else { g.fillStyle = it.k === 'key' ? SVC_INK[it.svc] : C.card; const w = it.k === 'card' ? h * CARD : h * .6; slab(g, -w / 2, -h / 2, w, h, 5); g.fill(); } g.restore(); });
    this.spots.set(it.id, { zone: 'air', x: X(a0), y: Y(a0), h: h * size(a0), t: -9, seen: this.frames });
  }
  // While something is in the hand: where it would go, and what that would do.
  aimArt(s, it, h, now, p) {
    const g = this.ctx, ring = (b, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.setLineDash([12, 8]); g.lineDashOffset = -now * 40; slab(g, b.x + 4, b.y + 4, b.w - 8, b.h - 8, 5, 1.5); g.stroke(); g.setLineDash([]); };
    if (!s.coach) for (const q of this.hits) if (q.zone === 'friend') {
      const b = { x: q.x, y: this.L.strip.y, w: q.w, h: this.L.strip.h }, on = this.aim?.to.id === q.id, wait = Math.ceil(s.arm || 0); g.fillStyle = wait ? '#7c5a58' : on ? '#ffd24a' : C.card; slab(g, b.x + 2, b.y + 3, b.w - 4, b.h - 6, 3, 1.5); g.fill();
      const name = s.players.find(x => x.id === q.id).name, t = wait ? `WAIT ${wait}` : `THROW TO ${name}`; block(g, t, b.x + 6, b.y, Math.min(14 * this.L.u + 1, 18), b.w - 12, b.h, wait ? C.card : C.ink, { align: 'center', middle: true, min: 6, weight: 1.2 });
    }
    if (!this.aim) return; if (this.aim.box && this.aim.to.t !== 'friend') { ring(this.aim.box, C.ink, 8); ring(this.aim.box, '#ffd24a', 4); }
    const t = this.aim.label; if (!t) return; const z = clamp(13 * this.L.u + 1, 11, 18), w = measure(t, z) + 22, top = p.y - (p.touch ? h * .35 : 0) - h * .72 - z * 2, y = top < this.L.strip.y + this.L.strip.h ? p.y + h * .62 : top, x = clamp(p.x - w / 2, 4, this.W - w - 4);
    this.tag = { t, z, w, x, y };
  }
  aimTag() { const q = this.tag, g = this.ctx; if (!q) return; this.tag = null; g.fillStyle = C.ink; slab(g, q.x, q.y, q.w, q.z * 2, 8, 2); g.fill(); text(g, q.t, q.x + q.w / 2, q.y + q.z * .5, q.z, '#ffd24a', { align: 'center', weight: 1.3 }); }
  // The whole belt becomes one thing to hold. Each pair of hands shows in its owner's ink.
  jamArt(s, now) {
    const g = this.ctx, b = this.L.belt, L = this.L, me = this.me(s), hands = s.players.filter(p => p.pull), z = clamp(b.h * .2, 13, 30), k = me.pull ? 3 : 0, dx = Math.sin(now * 61) * k, w = Math.min(L.w - 24, 520), x = L.x + (L.w - w) / 2 + dx, y = b.y + b.h * .25, h = b.h * .66;
    g.fillStyle = C.ink; slab(g, x - 4, y - 4, w + 8, h + 8, 22, 2); g.fill(); g.fillStyle = me.pull ? '#ffd24a' : C.card; slab(g, x, y, w, h, 22, 2); g.fill();
    const t = me.pull ? (hands.length < s.players.length ? `KEEP HOLDING. ${hands.length} OF ${s.players.length} PULLING` : 'PULL!') : s.players.length > 1 ? 'BELT JAM! EVERYBODY HOLD HERE' : 'BELT JAM! HOLD HERE'; block(g, t, x + 12, y + h * .1, z, w - 24, h * .42, C.ink, { align: 'center', middle: true, min: 8, weight: 1.35 });
    const bx = x + 16, bw = w - 32, by = y + h * .6, bh = h * .24; g.fillStyle = C.cardShade; g.fillRect(bx, by, bw, bh); const part = bw * clamp(s.jam, 0, 1) / Math.max(1, hands.length); (hands.length ? hands : [me]).forEach((p, i) => { g.fillStyle = INKS[p.ink]; g.fillRect(bx + i * part, by, part + .5, bh); });
    this.hit(b, { pull: true, zone: 'belt' });
  }

  strip(s, now) {
    const g = this.ctx, L = this.L, b = L.strip, n = s.players.length, w = b.w / n; g.fillStyle = C.ink; g.fillRect(0, 0, b.w > L.w - 2 ? this.W : b.x + b.w, b.y + b.h);
    s.players.forEach((p, i) => {
      const x = b.x + i * w, mine = p.id === s.you, ink = INKS[p.ink]; const vs = this.versus(s); g.fillStyle = !p.on ? '#7c5a58' : vs === 'crews' ? CREWS[p.crew].fill : mine ? C.lamp : '#f2921d'; slab(g, x + 2, b.y + 3, w - 4, b.h - 6, i + 3, 1.5); g.fill(); if (vs === 'crews' && mine) { g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke(); }
      const big = b.h > 40, z = Math.min(9.5 * L.u, 12), f1 = fit(p.name, Math.min(13 * L.u + 2, 18), w - 28, 20, 6).size, ny = big ? b.y + 7 : b.y + b.h * .42 - f1 / 2;
      g.fillStyle = ink; g.beginPath(); g.arc(x + 12, ny + f1 / 2, 4.5, 0, 7); g.fill(); text(g, p.name, x + 21, ny, f1, C.ink, { weight: 1.25 });
      const t = p.on ? (s.jam != null && p.pull ? 'PULLING!' : vs === 'potato' ? `${p.pts} POINTS` : p.tools.map(t => t.replace(/\d/, '')).join(' ')) : 'GONE?'; if (big) text(g, t, x + 9, ny + f1 + 6, fit(t, z, w - 40, 20, 5).size, C.ink, { weight: 1 });
      if (p.ring) icon(g, 'phone', x + w - 15, b.y + b.h * .36, 20 + 3 * Math.sin(now * 30), SVC_INK.fire, Math.sin(now * 40) * .2);
      else if (p.busy && w < 170) icon(g, 'phone', x + w - 13, b.y + b.h * .34, 17, C.ink);
      else if (p.busy) text(g, 'ON CALL', x + w - 7, b.y + b.h * .48, Math.min(9, 8.5 * L.u), SVC_INK.fire, { align: 'right', weight: 1.1 });
      if (!mine) this.hit({ x, y: 0, w, h: b.y + b.h }, { do: { a: 'poke', to: p.id }, zone: 'friend', id: p.id });
      if (p.hand && !mine) { g.fillStyle = ink; g.beginPath(); g.arc(x + 6 + p.hand[0] * (w - 12), b.y + b.h - 6, 3.4, 0, 7); g.fill(); }
      // what sits on their desk
      const deskCards = s.items.filter(i => i.k === 'card' && i.l.o === p.id).length; for (let k = 0; k < deskCards; k++) { g.fillStyle = C.card; g.fillRect(x + w - 12 - k * 9, b.y + b.h * .72, 7, 5); }
    });
    for (const it of s.items) if (it.l.t === 'belt') {
      const x = b.x + (this.pos.get(it.id) ?? it.l.p) / n * b.w, y = b.y + b.h - 6; g.fillStyle = it.fire != null ? (Math.sin(now * 20) > 0 ? '#ffd24a' : '#d01f2b') : it.k === 'card' ? C.card : it.k === 'key' ? SVC_INK[it.svc] : C.ink;
      const r = it.fire != null ? 6 : it.k === 'card' ? 4 : 2.6; g.fillRect(x - r, y - r * .7, r * 2, r * 1.4);
    }
  }
  radioLine(s, now) {
    const g = this.ctx, L = this.L, b = L.radio; g.fillStyle = '#42204b'; g.fillRect(b.x - (L.tall ? L.x : 0), L.tall ? b.y : 0, b.w + L.x * 2, L.tall ? b.h : b.y + b.h);
    const m = s.left == null ? s.t || 0 : Math.max(0, Math.ceil(s.left)), vs = this.versus(s), tm = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`, z = b.h * .42; text(g, tm, b.x + 10, b.y + (b.h - z) / 2, z, C.lamp, { weight: 1.2 });
    const bx = b.x + b.w - 10, most = s.rules?.lives || MAX_BURNED, q = b.h * .46 * Math.min(1, 5.4 / most); let used = q * .92 * most;
    this.lamps = null; if (vs) used = this.standing(s, vs, bx, b); else { this.lamps = []; const a = now - this.lostAt - .55; for (let i = 0; i < most; i++) { const x = bx - (most - i - .5) * q * .92, y = b.y + b.h / 2, last = i === s.burned - 1, wait = last && a < 0 && !this.calm, pop = last && a >= 0 && a < .4 ? 1 + Math.sin(a / .4 * Math.PI) * .9 : 1; this.lamps[i] = { x, y, q }; icon(g, 'flame', x, y, q * pop, i < s.burned && !wait ? '#ff5a3c' : '#7a4a80'); } }
    const r = s.radio, x = b.x + 18 + measure('0:00', z) + 4, w = b.w - (x - b.x) - used - 20;
    if (r && now - r.at < 7) block(g, r.text, x, b.y + 3, Math.min(13, b.h * .36), w, b.h - 6, r.good ? '#9df0b4' : '#ffb39c', { middle: true, min: 6, weight: 1.05 });
    else text(g, s.left == null ? '' : `${vs ? 'ROUND' : 'NIGHT'} ${s.night}`, x, b.y + b.h * .34, b.h * .3, '#c79ad0');
  }

  // Against each other: where you stand, in place of the flames nobody is counting. Returns the width it took.
  standing(s, vs, right, b) {
    const me = this.me(s), g = this.ctx;
    if (vs === 'potato') { const at = 1 + s.players.filter(p => p.pts > me.pts).length, t = `${['', '1ST', '2ND', '3RD', '4TH', '5TH', '6TH'][at]} OF ${s.players.length}`, z = b.h * .34; text(g, t, right, b.y + (b.h - z) / 2, z, at === 1 ? '#ffd24a' : '#fff', { align: 'right', weight: 1.2 }); return measure(t, z) + 6; }
    const z = b.h * .34, sum = c => s.players.filter(p => p.crew === c).reduce((a, p) => a + p.pts, 0); let x = right;
    for (const c of [1 - me.crew, me.crew]) { const t = `${c === me.crew ? 'US' : 'THEM'} ${sum(c)}`, w = measure(t, z) + 14; g.fillStyle = CREWS[c].fill; slab(g, x - w, b.y + b.h * .2, w, b.h * .6, c + 4, 1.5); g.fill(); text(g, t, x - w / 2, b.y + (b.h - z) / 2, z, C.ink, { align: 'center', weight: 1.25 }); x -= w + 6; }
    return right - x;
  }
  // A corner in the ink of whoever touched this card last. They pay if it burns.
  blame(s, it, x, y, q) { const p = s && this.versus(s) && s.players.find(p => p.id === it.last); if (!p) return; const g = this.ctx; g.fillStyle = INKS[p.ink]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + q, y); g.lineTo(x, y + q); g.closePath(); g.fill(); }
  coachLine(s, now) {
    const g = this.ctx, b = this.L.radio, c = s.coach, dot = s.players.find(p => p.name === 'DOT' && p.id !== s.you); g.fillStyle = '#ffd24a'; g.fillRect(0, b.y, this.W, b.h + 2);
    const skip = { x: b.x + b.w - 62, y: b.y + b.h / 2 - 23, w: 54, h: 44 }; this.button(skip, 'SKIP', { size: 13 }); this.hit(skip, { do: { a: 'skip' }, m: 4 });
    const who = c.who ? 'DOT' : 'ZZZ', z = Math.min(17, b.h * .26), tag = measure('DOT', z) + 20; g.fillStyle = INKS[dot?.ink ?? 1]; slab(g, b.x + 8, b.y + b.h / 2 - z * .95, tag, z * 1.9, 6, 2); g.fill(); text(g, who, b.x + 8 + tag / 2, b.y + b.h / 2 - z / 2, z, '#fff', { align: 'center', weight: 1.3 });
    const x = b.x + 18 + tag, a = this.fresh('coach' + c.text, now), full = fit(c.text, clamp(b.h * .34, 13, 24), skip.x - x - 10, b.h - 8, 9), lh = full.size * 1.42; let left = Math.ceil(a * 55);
    full.lines.forEach((l, i) => { text(g, l.slice(0, Math.max(0, left)), x, b.y + (b.h - full.lines.length * lh + full.size * .42) / 2 + i * lh, full.size, C.ink, { weight: 1.15 }); left -= l.length + 1; });
  }
  // A fat arrow and a ring around the one thing to press.
  point(s, now) {
    let h = null; for (const f of s.coach.at) { h = [...this.hits].reverse().find(f); if (h) break; } if (!h) return;
    const g = this.ctx, x0 = Math.max(3, h.x), y0 = Math.max(3, h.y), x1 = Math.min(this.W - 3, h.x + h.w), y1 = Math.min(this.H - 3, h.y + h.h); if (x1 - x0 < 24) return;
    const q = 2 + Math.sin(now * 7) * 2; g.lineJoin = 'round'; for (const [w, col] of [[9, C.ink], [4.5, '#ffd24a']]) { g.strokeStyle = col; g.lineWidth = w; slab(g, x0 - q, y0 - q, x1 - x0 + q * 2, y1 - y0 + q * 2, 15, 1.5); g.stroke(); }
    if (h.do?.a === 'pick' || h.do?.a === 'poke') return; // an arrow would sit on the words
    const down = y0 > this.L.radio.y + this.L.radio.h + 46, cx = (x0 + x1) / 2, bob = Math.abs(Math.sin(now * 5)) * 9, k = Math.max(.8, Math.min(1.5, this.L.u)); g.save(); g.translate(cx, down ? y0 - 6 - bob : y1 + 6 + bob); g.scale(k, down ? k : -k);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(-21, -23); g.lineTo(-9, -22); g.lineTo(-10, -47); g.lineTo(10, -48); g.lineTo(9, -23); g.lineTo(22, -24); g.closePath(); g.fillStyle = '#ffd24a'; g.fill(); g.strokeStyle = C.ink; g.lineWidth = 4; g.stroke(); g.restore();
  }

  bays(box, n) { const g = this.ctx, w = box.w / n; g.strokeStyle = C.card; g.lineWidth = 4; g.lineCap = 'butt'; g.beginPath(); for (let i = 0; i <= n; i++) { const x = box.x + i * w; g.moveTo(x + (i % 2 ? 1 : -1), box.y); g.lineTo(x, box.y + box.h); } g.moveTo(box.x - 2, box.y + box.h); g.lineTo(box.x + box.w + 2, box.y + box.h + 1); g.stroke(); return Array.from({ length: n }, (_, i) => ({ x: box.x + i * w, y: box.y, w, h: box.h })); }
  button(box, str, o = {}) {
    const g = this.ctx, in_ = this.down && !o.off && inBox(box, this.down.x, this.down.y); g.fillStyle = C.ink; slab(g, box.x, box.y + 4, box.w, box.h, str, 1.6); g.fill(); g.fillStyle = o.off ? '#b98a5a' : o.fill || C.card; if (in_) box = { ...box, y: box.y + 4 }; slab(g, box.x, box.y, box.w, box.h - 2, str, 1.6); g.fill();
    const f = fit(str, o.size || box.h * .42, box.w - 14, box.h, 6); text(g, str, box.x + box.w / 2, box.y + (box.h - 2 - f.size) / 2, f.size, o.color || C.ink, { align: 'center', weight: 1.3 });
  }

  desk(s, now) {
    const g = this.ctx, L = this.L, u = L.u, card = s.items.find(i => i.l.t === 'pad' && i.l.o === s.you), me = this.me(s);
    // phone
    const p = L.phone, ps = Math.min(p.w * .86, p.h * .6), cx = p.x + p.w / 2 + 3, cy = p.y + p.h * .42, rg = me.ring;
    if (rg) { const k = now * 2 % 1; g.strokeStyle = SVC_INK.fire; g.lineWidth = 5 * (1 - k) + 1; g.beginPath(); g.arc(cx, cy, ps * (.5 + k * .35), 0, 7); g.stroke(); }
    // Rings in bursts, like a bell: the cradle shakes and the handset leaves it.
    const burst = rg && now % 1.1 < .62, pc = rg ? SVC_INK.fire : C.ink, hop = burst ? Math.abs(Math.sin(now * 22)) * ps * .16 : 0; icon(g, 'cradle', cx + (burst ? Math.sin(now * 60) * 2 : 0), cy, ps, pc);
    if (s.call) icon(g, 'handset', cx + ps * .3, cy - ps * .34, ps, pc, .5); else icon(g, 'handset', cx, cy - hop, ps, pc, burst ? Math.sin(now * 31) * .16 : 0);
    text(g, rg ? 'ANSWER!' : 'CALL BACK', cx, cy + ps * .58, clamp(p.w * .085, 8, 16), C.ink, { align: 'center', weight: 1.2 }); if (!rg) text(g, 'DROP A CARD', cx, cy + ps * .58 + clamp(p.w * .085, 8, 16) * 1.5, clamp(p.w * .062, 6, 11), C.ink, { align: 'center' });
    this.hit(p, { zone: 'phone' });
    // pad
    this.hit(L.pad, { zone: 'pad' });
    if (card) {
      const P = L.pad, X = P.x + P.w / 2, Y = P.y + P.h / 2, B = L.call, q = this.glide(card.id, 'pad', X, Y, P.h, now, now - this.callAt < .5 && { x: B.x + B.w / 2, y: B.y + B.h / 2, h: B.h * .8 }), k = q.h / P.h, a = now - this.knockAt, hit = !this.calm && a >= .05 && a < .25 ? Math.sin((a - .05) / .2 * Math.PI) : 0, worry = !this.calm && card.fire == null && card.s <= 5 ? Math.sin(now * 47) * 1.5 : 0;
      g.save(); g.translate(q.x + worry, q.y + hit * 5 * u); g.rotate(hit * .012); g.scale(k * (1 + hit * .012), k * (1 - hit * .03)); g.translate(-X, -Y); this.bigCard(card, P, s, now); g.restore();
    }
    else { const n = now - this.nudge < .9 && Math.sin((now - this.nudge) * 20) > 0; if (n) { g.fillStyle = '#ffd24a'; slab(g, L.pad.x, L.pad.y, L.pad.w, L.pad.h, 4); g.fill(); } g.strokeStyle = C.ink; g.lineWidth = 3; g.setLineDash([13, 9]); slab(g, L.pad.x, L.pad.y, L.pad.w, L.pad.h, 4); g.stroke(); g.setLineDash([]); if (!this.acts.some(a => a.k === 'sorted' || (a.k === 'drive' && now - a.t < .9))) block(g, 'TAP A CARD TO WORK ON IT', L.pad.x + 20, L.pad.y, 17 * u + 2, L.pad.w - 40, L.pad.h, C.ink, { align: 'center', middle: true }); }
    // bays
    this.bays(L.slots, 3).forEach((b, i) => {
      this.hit(b, { zone: 'slot', i }); const it = s.items.find(q => q.l.t === 'slot' && q.l.o === s.you && q.l.i === i);
      if (it) { const q = this.glide(it.id, 'slot' + i, b.x + b.w / 2, b.y + b.h / 2 - 2, Math.min(b.h * .86, b.w / CARD * .9), now); this.thing(it, q.x, q.y, q.h, now, this.glows(it)); this.hit(b, { item: it.id, kind: it.k, zone: 'slot', i }); }
      else text(g, 'PARK IT', b.x + b.w / 2, b.y + b.h * .5, 9 * u + 1, '#9c5406', { align: 'center' });
    });
    // notes + next
    const a = L.acts, nw = Math.min(a.w * .6, a.h * 5.2) / 4, off = !card, ink = INKS[me.ink];
    NOTES.forEach((t, i) => { const b = { x: a.x + i * nw, y: a.y, w: nw - 5, h: a.h }; const f = fit(t, a.h * .26, b.w - 8, 40, 5); this.button(b, t, { off, size: f.size, color: off ? C.ink : ink }); if (!off) this.hit(b, { do: { a: 'note', n: i } }); });
    const b = { x: a.x + nw * 4 + 3, y: a.y, w: a.w - nw * 4 - 3, h: a.h }, next = s.players.length > 1 ? this.nextTo(s, this.dirOf(s) > 0 ? 1 : -1).name : 'BELT'; const whole = card && this.whole(s, card), over = card && !s.coach && card.fire == null && !this.wants(s, card) && Math.sin(now * 6) > -.2;
    if (whole) { this.button(b, 'SEND', { fill: Math.sin(now * 8) > 0 ? '#f0323f' : '#d01f2b', color: '#fff' }); return this.hit(b, { do: { a: 'send' } }); }
    this.button(b, this.dirOf(s) > 0 ? `TO ${next} >` : `< TO ${next}`, { off, fill: over ? '#ffd24a' : C.lamp }); if (!off) this.hit(b, { do: { a: 'next' } });
  }

  bigCard(it, b, s, now) {
    const g = this.ctx, k = b.h / 172; g.fillStyle = 'rgba(42,16,48,.5)'; slab(g, b.x + 6, b.y + 7, b.w, b.h, it.id); g.fill(); g.fillStyle = it.wet ? '#eadccd' : C.card; slab(g, b.x, b.y, b.w, b.h, it.id); g.fill(); this.blame(s, it, b.x, b.y, b.h * .15);
    if (it.wet) { g.strokeStyle = '#b98a62'; g.lineWidth = 5; g.beginPath(); g.ellipse(b.x + b.w * .78, b.y + b.h * .35, b.h * .2, b.h * .19, 0, .4, 6.1); g.stroke(); }
    this.hit(b, { item: it.id, kind: 'card', zone: 'pad', big: true });
    const sz = 17 * k; this.fuse(b.x + 12, b.y + 14 * k, b.w - 42 - measure(String(it.s), sz), it.f, it.s, now, 6 * k); text(g, String(it.s), b.x + b.w - 10, b.y + 6 * k, sz, it.s <= 15 ? SVC_INK.fire : C.ink, { align: 'right', weight: 1.3 });
    const lh = b.h * .235, tx = b.x + 12, tw = b.w - 24;
    if (it.lines.length) { g.strokeStyle = '#a9bbd0'; g.lineWidth = 2; g.beginPath(); g.moveTo(tx, b.y + b.h * .175 + lh); g.lineTo(tx + tw, b.y + b.h * .17 + lh); g.stroke(); }
    if (it.lines.length) it.lines.forEach((l, i) => block(g, l, tx, b.y + b.h * .19 + i * lh, 12.5 * k, tw, lh * .84, C.ink, { min: 6, middle: true, weight: 1.05 }));
    else block(g, "NOBODY WROTE ANYTHING DOWN. DROP IT ON A PHONE", tx, b.y + b.h * .2, 14 * k, tw, lh * 2, SVC_INK.fire, { middle: true });
    if (it.lines.length === 1) block(g, 'THE REST IS MISSING. DROP IT ON A PHONE', tx, b.y + b.h * .19 + lh, 11 * k, tw, lh * .9, SVC_INK.fire, { middle: true });
    // stamped boxes
    const y = b.y + b.h * .66, h = b.h * .3, pw = b.w * .36; g.strokeStyle = C.cardShade; g.lineWidth = 2.5; g.strokeRect(tx, y, pw, h); g.strokeRect(tx + pw + 7, y, b.w - pw - 31, h);
    if (it.place) { g.save(); g.translate(tx + h * .52, y + h / 2); this.slam(it.id + it.place, now, () => icon(g, it.place, 0, 0, h * .96, C.ink, -.08)); this.rubber(it.id + it.place, now, 0, 0, h * .96, C.ink); g.restore(); block(g, PLACES.find(p => p.id === it.place).name, tx + h * 1.02, y, 10 * k, pw - h * 1.04 - 2, h, C.ink, { middle: true, min: 5, weight: 1.1 }); }
    else text(g, 'WHERE?', tx + pw / 2, y + h / 2 - 6 * k, 12 * k, C.groundDark, { align: 'center', weight: 1.2 });
    const sx = tx + pw + 7, sw = b.w - pw - 31, list = [...it.done, ...it.svcs.filter(x => !it.done.includes(x))];
    if (!list.length) text(g, 'WHO GOES?', sx + sw / 2, y + h / 2 - 6 * k, Math.min(12 * k, sw / 7), C.groundDark, { align: 'center', weight: 1.2 });
    const q = Math.min(h * .9, sw / Math.max(3, list.length)); list.forEach((v, i) => { g.save(); g.translate(sx + q * (i + .5) + 2, y + h / 2); this.slam(it.id + v + it.svcs.includes(v), now, () => { g.globalAlpha = it.done.includes(v) ? .3 : 1; icon(g, v, 0, 0, q * .92, SVC_INK[v], (hash(i + it.s * 0 + v.length) - .5) * .25); }); if (!it.done.includes(v)) this.rubber(it.id + v, now, 0, 0, q * .92, SVC_INK[v]); g.restore(); if (it.done.includes(v)) icon(g, 'check', sx + q * (i + .5), y + h / 2, q * .7, SVC_INK.medic); });
    it.keys.forEach((id, i) => { const key = ALL_KEYS.find(z => z.id === id), h2 = b.h * .31, kx = b.x + b.w - 8 - h2 * .4 - i * h2 * .72, ky = b.y + b.h + h2 * .16; const at = this.glide(id, 'card', kx, ky, h2, now); keyArt(g, key.svc, at.x, at.y, at.h, .12 - i * .06 + (1 - clamp((now - at.t) / .5, 0, 1)) * Math.sin(now * 24) * .3); this.hit({ x: kx - h2 * .36, y: ky - h2 / 2, w: h2 * .72, h: h2 }, { do: { a: 'unkey', id } }); });
    it.notes.forEach((n, i) => { const w = wordStamp(NOTES[n.n], 19 * k, INKS[n.ink]); g.save(); g.translate(b.x + b.w * (i ? .3 : .74), b.y + b.h * (i ? .02 : .06)); g.rotate(i ? -.07 : .06); this.slam(it.id + n.n + n.ink, now, () => { g.fillStyle = C.card; slab(g, -w.w / 2, -w.h / 2, w.w, w.h, 3, 1); g.fill(); g.drawImage(w.c, -w.w / 2, -w.h / 2, w.w, w.h); }); g.restore(); });
    if (it.fire != null) this.flames(b.x, b.y + b.h * .42, b.w, b.h * .62, it.fire, now, it.id);
  }

  hint(s) {
    const me = this.me(s), card = s.items.find(i => i.l.t === 'pad' && i.l.o === s.you), has = f => me.tools.some(t => t.startsWith(f)), n = s.players.length;
    if (s.jam != null) return 'HOLD THE BELT UNTIL IT MOVES'; if (s.call) return s.call.picked.length ? 'WRONG LINE? TAP IT AGAIN TO CROSS IT OUT' : 'TAP TWO LINES: WHERE THEY ARE AND WHAT IS WRONG'; if (me.ring) return 'YOUR PHONE IS RINGING';
    if (!card) { const seat = this.seat(s), c = s.items.find(i => (i.l.o === s.you || (i.l.t === 'belt' && (n === 1 || mod(i.l.p - seat, n) < 1))) && this.wants(s, i)); return c ? `TAP THE GLOWING CARD. IT NEEDS YOUR ${{ map: 'MAP', book: 'RULEBOOK', keys: 'KEYS' }[this.wants(s, c)]}` : this.stray(s) || 'CARDS THAT NEED YOU WILL GLOW'; }
    if (card.fire != null) return n > 1 ? 'FIRE! TAP IT WITH COFFEE NEAR, OR PASS IT ON' : 'FIRE! TAP IT WHEN THE COFFEE COMES BY';
    if (!card.place) return has('map') ? (me.tools.includes('map') ? 'TAP THE SPOT THEY MEAN ON THE MAP' : 'TAP THE SPOT. NOT ON YOUR HALF? PASS IT ON') : `IT NEEDS A PLACE. ${this.who(s, 'map')} HAS THE MAP`;
    if (!card.svcs.some(x => !card.done.includes(x))) return has('book') ? (me.tools.some(t => t === 'book') ? 'FIND THE PROBLEM IN THE BOOK, STAMP WHO GOES' : 'FIND THE PROBLEM. NOT ON YOUR PAGE? PASS IT ON') : `WHO SHOULD GO? ${this.who(s, 'book')} HAS THE BOOK`;
    if (has('keys')) return this.whole(s, card) ? 'READY. SEND IT' : `STILL NEEDS A KEY FOR ${this.lacking(card).map(v => SERVICE_NAME[v]).join(' AND ')}`;
    return `IT NEEDS TRUCK KEYS. ${this.who(s, 'keys')} CAN SEND IT`;
  }

  tool(s, now, tools) {
    const g = this.ctx, L = this.L, T = L.tool, u = L.u; g.fillStyle = C.ink; slab(g, T.x - (L.tall ? 10 + L.x : 0), T.y, L.W - T.x + 20 + L.x, L.H - T.y + 20, 9, 2); g.fill();
    let y = T.y + 5; const hs = clamp(11 * u + 1, 9, 17), hb = s.coach ? 0 : block(g, this.hint(s), T.x + 10, y + 3, hs, T.w - 20, hs * 2.6, C.lamp, { min: 7, weight: 1.15 }); y += s.coach ? 3 : Math.max(hs, hb) + 12;
    if (tools.length > 1) { const w = (T.w - 12) / tools.length, h = Math.max(30, 36 * u); tools.forEach((t, i) => { const b = { x: T.x + 6 + i * w, y, w: w - 5, h }, on = t === this.tab; const ask = this.pad(s) && this.wants(s, this.pad(s)) === t && !on && Math.sin(now * 6) > -.3; this.button(b, t, { fill: on ? C.ground : ask ? '#ffd24a' : '#7a5580', color: on || ask ? C.ink : C.card }); this.hit(b, { tab: t }); }); y += h + 9; }
    const b = { x: T.x + 6, y, w: T.w - 12, h: T.y + T.h - y - 6 }, code = this.me(s).tools.find(t => t.startsWith(this.tab)) || '', half = /\d/.test(code) ? +code.slice(-1) : null;
    const key = this.me(s).tools.join(); if (key !== this.toolKey) { if (this.toolKey) this.toolAt = now; this.toolKey = key; this.tabWas = this.tab; } else if (this.tab !== this.tabWas) { this.tabAt = now; this.tabSide = tools.indexOf(this.tab) > tools.indexOf(this.tabWas) ? 1 : -1; this.tabWas = this.tab; }
    const up = this.calm ? 1 : clamp((now - this.toolAt) / .45, 0, 1), side = this.calm ? 1 : clamp((now - this.tabAt) / .17, 0, 1); if (up === 1 && side === 1) return this[this.tab](s, b, half, now);
    g.save(); g.beginPath(); g.rect(T.x - 4, y - 2, T.w + 8, this.H - y + 2); g.clip(); g.translate((1 - out(side)) * this.tabSide * T.w * .3 || 0, (1 - over(up)) * b.h); this[this.tab](s, b, half, now); g.restore();
  }
  map(s, b, half) {
    const g = this.ctx, list = PLACES.filter(p => half == null || p.half === half), wide = b.w / b.h, cols = list.length === 8 ? (wide > .85 ? 4 : 2) : wide > 2.6 ? 4 : 2, rows = list.length / cols, w = b.w / cols, h = b.h / rows, card = s.items.find(i => i.l.t === 'pad' && i.l.o === s.you);
    g.strokeStyle = C.ground; g.lineWidth = 3.5; g.lineCap = 'butt'; g.beginPath(); // painted bays between the landmarks
    for (let r = 0; r < rows; r++) for (let x = b.x + 4; x < b.x + b.w; x += 24) { const y = b.y + (r + 1) * h - 3, o = hash(r * 50 + x) * 4; g.moveTo(x + 6, y - 9 - o); g.lineTo(x, y); } g.globalAlpha = .4; g.stroke(); g.globalAlpha = 1;
    list.forEach((p, i) => {
      const cx = b.x + (i % cols + .5) * w, y = b.y + (i / cols | 0) * h, f = fit(p.name, clamp(h * .12, 8, 17), w - 8, h * .26, 6), th = f.lines.length * f.size * 1.35, sz = Math.min(w * .78, h - th - 14), on = card?.place === p.id;
      if (on) { g.fillStyle = C.ground; slab(g, b.x + (i % cols) * w + 2, y + 1, w - 4, h - 6, i + 60); g.fill(); }
      icon(g, p.id, cx, y + sz / 2 + 3 + (i % 2) * 2, sz, on ? C.ink : C.lamp, (hash(i + 4) - .5) * .12); f.lines.forEach((l, k) => text(g, l, cx, y + sz + 7 + k * f.size * 1.35, f.size, on ? C.ink : C.card, { align: 'center', weight: 1.1 }));
      if (card?.ruled?.includes(p.id)) { g.strokeStyle = SVC_INK.fire; g.lineWidth = Math.max(5, sz * .09); g.lineCap = 'round'; const q = sz * .36, my = y + sz / 2 + 3; g.beginPath(); g.moveTo(cx - q, my - q * .9); g.lineTo(cx + q, my + q); g.moveTo(cx + q * .95, my - q); g.lineTo(cx - q, my + q * .92); g.stroke(); }
      this.hit({ x: b.x + (i % cols) * w, y, w, h }, { do: { a: 'place', id: p.id }, zone: 'tool' });
    });
  }
  book(s, b, half) {
    const g = this.ctx, card = s.items.find(i => i.l.t === 'pad' && i.l.o === s.you), bh = clamp(b.h * .25, 46, 96), bw = b.w / 5, list = TROUBLES.filter(t => half == null || t.half === half);
    SERVICES.forEach((v, i) => { const q = { x: b.x + i * bw, y: b.y, w: bw - 5, h: bh }, on = card?.svcs.includes(v); g.fillStyle = on ? C.ground : C.card; slab(g, q.x, q.y, q.w, q.h, v, 1.6); g.fill(); const z = clamp(bh * .15, 8, 13), is = Math.min(q.w * .8, bh - z - 15); icon(g, v, q.x + q.w / 2, q.y + is / 2 + 5, is, SVC_INK[v]); text(g, SERVICE_NAME[v], q.x + q.w / 2, q.y + bh - z - 5, fit(SERVICE_NAME[v], z, q.w - 4, 30, 5).size, C.ink, { align: 'center', weight: 1.15 }); this.hit(q, { do: { a: 'svc', s: v } }); });
    const y = b.y + bh + 8, h = b.h - bh - 8, cols = list.length > 6 ? 2 : 1, rows = list.length / cols, rh = h / rows, cw = b.w / cols;
    g.fillStyle = '#dbe6f3'; slab(g, b.x, y, b.w - 4, h, 31, 1.5); g.fill(); if (cols === 2) { g.fillStyle = C.ink; g.fillRect(b.x + cw - 3, y, 2.5, h); }
    list.forEach((t, i) => {
      const x = b.x + (i / rows | 0) * cw, yy = y + (i % rows) * rh, need = s.book[t.id], q = Math.min(rh * .82, cw * .16, 46), neu = s.changed.includes(t.id); if (i % rows) { g.strokeStyle = '#a9bbd0'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + 6, yy); g.lineTo(x + cw - 10, yy - 1); g.stroke(); }
      if (neu) { g.fillStyle = '#ffd24a'; slab(g, x + 3, yy + 2, cw - 10, rh - 4, i, 1); g.fill(); }
      block(g, t.name, x + 8, yy, clamp(rh * .36, 8, 18), cw - need.length * q - 24, rh, C.ink, { middle: true, min: 6.5, weight: 1.1 }); need.forEach((v, k) => icon(g, v, x + cw - 10 - q * (need.length - k - .5), yy + rh / 2, q * .95, SVC_INK[v]));
    });
  }
  keys(s, b, half, now) {
    const g = this.ctx, card = s.items.find(i => i.l.t === 'pad' && i.l.o === s.you), wide = b.w > b.h * 1.25, sw = wide ? b.w * .27 : b.w, sh = wide ? b.h : b.h * .3, kb = wide ? { x: b.x, y: b.y, w: b.w - sw - 10, h: b.h } : { x: b.x, y: b.y, w: b.w, h: b.h - sh - 8 };
    const list = ALL_KEYS.filter(k => (half == null || k.half === half) && (KEYS.includes(k) || s.items.some(i => i.id === k.id))), cols = { 10: 5, 6: 3 }[list.length] || 4, rows = Math.ceil(list.length / cols), need = card && this.wants(s, card) === 'keys' ? this.lacking(card) : null, w = kb.w / cols, h = kb.h / rows; this.hit(kb, { zone: 'hook' }); g.fillStyle = C.lamp; slab(g, kb.x, kb.y, kb.w, kb.h, 81, 2); g.fill();
    list.forEach((k, i) => {
      const cx = kb.x + (i % cols + .5) * w, y = kb.y + (i / cols | 0) * h, it = s.items.find(q => q.id === k.id), home = it?.l.t === 'hook', sz = Math.min(h * .8, w * 1.15); g.fillStyle = C.ink; g.beginPath(); g.arc(cx, y + 8, 4.5, 0, 7); g.fill();
      if (home) { const yes = need?.includes(k.svc); g.globalAlpha = need && !yes ? .35 : 1; if (yes) { g.fillStyle = '#ffd24a'; slab(g, cx - w * .46, y + 3, w * .92, h - 8, i, 2); g.fill(); } const at = this.glide(k.id, 'hook', cx, y + sz / 2 + 10 - (yes ? Math.abs(Math.sin(now * 4 + i)) * 3 : 0), sz, now), sw2 = now - at.t; keyArt(g, k.svc, at.x, at.y, at.h, (i % 2 ? -.05 : .06) + (sw2 < 1.2 && !this.calm ? Math.sin(sw2 * 15) * .4 * (1 - sw2 / 1.2) : 0)); g.globalAlpha = 1; this.hit({ x: cx - w / 2, y, w, h }, { item: k.id, kind: 'key', zone: 'hook' }); }
      else { g.globalAlpha = .5; icon(g, k.svc, cx, y + h * .44, sz * .42, C.ink); g.globalAlpha = 1; text(g, card?.keys.includes(k.id) ? 'ON IT' : it ? 'LOOSE' : 'OUT', cx, y + h * .44 + sz * .28, clamp(h * .1, 7, 13), C.ink, { align: 'center' }); }
    });
    const q = wide ? { x: b.x + b.w - sw, y: b.y + 4, w: sw, h: sh - 8 } : { x: b.x, y: b.y + b.h - sh, w: sw, h: sh - 4 }, ok = card && card.place && card.keys.length && card.fire == null;
    g.fillStyle = '#7d1118'; slab(g, q.x, q.y + 6, q.w, q.h, 71, 2); g.fill(); g.fillStyle = ok ? '#f0323f' : '#8d5a62'; slab(g, q.x, q.y, q.w, q.h - 3, 72, 2); g.fill(); const f = fit('SEND', Math.min(q.h * .5, 56), q.w - 20); text(g, 'SEND', q.x + q.w / 2, q.y + q.h / 2 - f.size / 2 - 2, f.size, '#fff', { align: 'center', weight: 1.5 });
    this.hit(q, { do: { a: 'send' }, zone: 'chute' });
  }

  call(s, now) {
    const g = this.ctx, L = this.L, b = L.call, c = s.call, open = this.calm ? 1 : clamp((now - this.callIn) / .24, 0, 1); if (open < 1) { const k = Math.max(.08, over(open)), px = L.phone.x + L.phone.w / 2, py = L.phone.y + L.phone.h * .42; g.save(); g.translate(px, py); g.scale(k, k); g.translate(-px, -py); this.callArt(s, now); return g.restore(); } this.callArt(s, now);
  }
  callArt(s, now) {
    const g = this.ctx, L = this.L, b = L.call, c = s.call; g.fillStyle = SVC_INK.fire; slab(g, b.x, b.y, b.w, b.h, 44, 3); g.fill(); this.hit(b, { zone: 'none' });
    const hh = clamp(b.h * .13, 26, 52); icon(g, 'phone', b.x + hh * .75, b.y + hh * .6, hh * .95, '#ffffff', Math.sin(now * 16) * .05); const uw = s.coach ? 0 : Math.max(86, hh * 2.6), ub = { x: b.x + b.w - uw - 10, y: b.y + 7, w: uw, h: hh - 6 }; if (uw) { this.button(ub, 'HANG UP', { size: Math.min(15, hh * .34) }); this.hit(ub, { do: { a: 'hangup' }, zone: 'none', m: 4 }); }
    const z = fit('WRITE DOWN TWO', hh * .46, b.w - hh * 1.6 - uw - 20, hh * .5).size; text(g, c.picked.length ? 'ONE MORE' : 'WRITE DOWN TWO', b.x + hh * 1.45, b.y + hh * .36, z, '#fff', { weight: 1.3 });
    g.fillStyle = '#ffd24a'; g.fillRect(b.x + 10, b.y + hh + 3, (b.w - 20) * clamp(c.left, 0, 1), 5);
    const y = b.y + hh + 14, rh = (b.h - hh - 20) / 4;
    c.lines.forEach((l, i) => { const a = this.fresh(`call${l}${s.you}`, now), q = { x: b.x + 9, y: y + i * rh, w: b.w - 18, h: rh - 6 }, on = c.picked.includes(i), shown = l.slice(0, Math.ceil(a * 60)); g.fillStyle = C.ink; slab(g, q.x, q.y + 3, q.w, q.h, i + 20, 1.5); g.fill(); const in_ = this.down && inBox(q, this.down.x, this.down.y); if (in_) q.y += 3; g.fillStyle = on ? C.lamp : '#fff'; slab(g, q.x, q.y, q.w, q.h, i + 20, 1.5); g.fill(); if (!on) this.seen.delete('ink' + i + l);
      const f = fit(l, clamp(rh * .34, 10, 21), q.w - 24, q.h - 4, 7); let left = shown.length; f.lines.forEach((ln, k) => { text(g, ln.slice(0, Math.max(0, left)), q.x + 12, q.y + (q.h - f.lines.length * f.size * 1.42 + f.size * .42) / 2 + k * f.size * 1.42, f.size, C.ink, { weight: 1.1 }); const pw = measure(ln, f.size); if (on) { const p = this.calm ? 1 : clamp(this.fresh('ink' + i + l, now) / .22 - k * .5, 0, 1), y1 = q.y + (q.h - f.lines.length * f.size * 1.42 + f.size * .42) / 2 + k * f.size * 1.42 + f.size * 1.2; if (p) { g.strokeStyle = INKS[this.me(s).ink]; g.lineWidth = Math.max(2, f.size * .16); g.lineCap = 'round'; g.beginPath(); g.moveTo(q.x + 11, y1); g.quadraticCurveTo(q.x + 12 + pw * p * .5, y1 - 2.5, q.x + 12 + pw * p, y1 + 1); g.stroke(); } } left -= ln.length + 1; }); this.hit(q, { do: { a: 'pick', i }, zone: 'none' }); });
  }
  bannerArt(s, now) {
    const g = this.ctx, b = this.L.belt, a = this.fresh('ban' + s.banner.id, now), f = fit(s.banner.text, 27 * this.L.u + 3, this.W - 60, b.h * .42, 11), lh = f.size * 1.42, h = f.lines.length * lh + 20, y = s.call ? this.L.call.y - h - 4 : b.y + b.h - h * .45;
    g.save(); g.translate(this.W / 2, y + h / 2); g.rotate(-.03); const k = a < .12 ? 2 - a / .12 : 1; g.scale(k, k); const w = Math.max(...f.lines.map(l => measure(l, f.size))) + 44; g.fillStyle = '#ffd24a'; slab(g, -w / 2, -h / 2, w, h, 12, 4); g.fill(); g.strokeStyle = C.ink; g.lineWidth = 5; g.stroke(); f.lines.forEach((l, i) => text(g, l, 0, -h / 2 + 14 + i * lh, f.size, C.ink, { align: 'center', weight: 1.4 })); g.restore();
  }
  blackout(s, now, p) {
    const c = this.darkC ||= canvas(1, 1); if (c.width !== this.cv.width || c.height !== this.cv.height) { c.width = this.cv.width; c.height = this.cv.height; } const d = c.getContext('2d'), L = this.L; d.setTransform(DPR, 0, 0, DPR, 0, 0); d.globalCompositeOperation = 'source-over'; d.clearRect(0, 0, this.W, this.H); d.fillStyle = 'rgba(14,4,20,.965)'; d.fillRect(0, 0, this.W, this.H);
    d.globalCompositeOperation = 'destination-out'; const r = Math.min(this.W, this.H) * .24, hole = (x, y, r) => { for (const [k, a] of [[1, .5], [.78, 1]]) { d.fillStyle = `rgba(0,0,0,${a})`; d.beginPath(); d.ellipse(x, y, r * k, r * k * .94, 0, 0, 7); d.fill(); } };
    const q = p || { x: this.W / 2, y: L.pad.y + L.pad.h / 2 }; hole(q.x, q.y, r); if (this.me(s).ring && Math.sin(now * 14) > 0) hole(L.phone.x + L.phone.w / 2, L.phone.y + L.phone.h * .42, L.phone.w * .5);
    for (const i of s.items) if (i.fire != null && (i.l.o === s.you || i.l.t === 'belt')) { const f = i.l.t === 'belt' ? (mod((this.pos.get(i.id) ?? i.l.p) - this.seat(s) + .5, s.players.length) - .5) * this.W : L.pad.x + L.pad.w / 2; hole(f, i.l.t === 'belt' ? L.belt.y + L.belt.h / 2 : L.pad.y + L.pad.h / 2, r * (.6 + .08 * Math.sin(now * 17))); }
    const a = now - this.darkAt; this.ctx.globalAlpha = this.calm ? 1 : a < .07 ? .8 : a < .22 ? .15 : a < .34 ? .9 : a < .5 ? .35 : 1; this.ctx.drawImage(c, 0, 0, this.W, this.H); this.ctx.globalAlpha = 1;
  }

  // Cut every stamp this room will need while people wait in the lobby, one screen per frame.
  *warm(players) {
    const tools = [...new Set(players.flatMap(p => p.tools))], book = Object.fromEntries(TROUBLES.map(t => [t.id, t.need])), you = 'me';
    const base = { night: 1, you, left: 100, v: .17, burned: 1, changed: [], book, at: 0, radio: null, banner: null };
    const crew = (t, o) => [{ id: you, name: 'YOU', ink: 0, on: true, tools: [t], ...o }, ...players.slice(1).map((p, i) => ({ id: 'x' + i, name: 'X', ink: i + 1, on: true, tools: [] }))];
    const card = (id, place, l, o = {}) => ({ id, k: 'card', l, lines: ['A', 'B'], place, svcs: [], done: [], keys: [], notes: [], f: .5, s: 30, fire: null, ...o });
    for (const t of tools) { yield { ...base, players: crew(t, {}), items: [] }; yield { ...base, players: crew(t, { ring: true }), items: KEYS.map(k => ({ id: k.id, k: 'key', svc: k.svc, l: { t: 'hook' } })) }; }
    for (const p of PLACES) yield { ...base, players: crew(tools[0], {}), items: [card('c1', p.id, { t: 'pad', o: you }), card('c2', p.id, { t: 'belt', p: .5 }), card('c3', p.id, { t: 'slot', o: you, i: 0 })] };
    for (const v of SERVICES) truck(this.ctx, v, -999, -999, 70 * this.L.u);
    for (const v of SERVICES) yield { ...base, players: crew(tools[0], {}), items: [card('c1', null, { t: 'pad', o: you }, { svcs: [v], keys: [KEYS.find(k => k.svc === v).id], fire: .5 }), card('c2', null, { t: 'belt', p: .5 }, { svcs: [v] }), { id: KEYS.find(k => k.svc === v).id, k: 'key', svc: v, l: { t: 'belt', p: .3 } }] };
    yield { ...base, players: crew(tools[0], {}), items: [{ id: 'm0', k: 'mug', l: { t: 'belt', p: .5 } }, { id: 'r1', k: 'raccoon', hits: 0, ate: 0, l: { t: 'belt', p: .2 } }], call: { lines: ['A'], picked: [], left: 1 } };
  }

  // Behind the menus: the machine running with nobody at the desks.
  idle(now, dt, y = null) {
    this.snap = null; this.hits = []; this.clear(); const g = this.ctx, h = clamp(this.H * .17, 80, 170), b = { x: 0, y: y ?? this.H * .3, w: this.W, h }, a = this.beltArt(b, now, dt, .05), gap = h * 1.65, n = Math.ceil(this.W / gap) + 2;
    const cast = [{ id: 'c1', k: 'card', place: 'shrimp', svcs: ['fire'], done: [], keys: [], notes: [{ n: 0, ink: 0 }], f: .7, s: 44, fire: null }, { id: 'k2', k: 'key', svc: 'fire' }, { id: 'r1', k: 'raccoon', ate: 1, hits: 0 }, { id: 'c2', k: 'card', place: 'gorilla', svcs: ['police', 'medic'], done: [], keys: [], notes: [], f: .1, s: 3, fire: .5 }, { id: 'm0', k: 'mug' }, { id: 'c3', k: 'card', place: null, svcs: [], done: [], keys: [], notes: [{ n: 1, ink: 1 }], f: .9, s: 60, fire: null }, { id: 'k7', k: 'key', svc: 'critter' }];
    const off = this.roll, first = Math.floor(-off / gap) - 1; for (let i = first; i <= first + n + 1; i++) this.thing(cast[mod(i, cast.length)], i * gap + off, a.y + a.h / 2, a.h * .76, now);
  }
}
export { inBox };
