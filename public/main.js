import { setDPR, forget, canvas, label, title, C } from './ink.js';
import { View, inBox, calm } from './view.js';
import { INKS, DEALS, MODES, LEVELS, LENGTHS, LIVES, TWISTS, CREWS } from './shared/content.js';
import * as snd from './sound.js';
import { dial, hosting } from './net.js';
import { Practice } from './shared/practice.js';

// Inside the iOS and Android apps. Plugins are there only when the app registered them.
const APP = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins : null, SITE = 'https://cyli310.github.io/next-desk/';
const $ = id => document.getElementById(id), muteBtn = $('mute'), ui = $('ui'), cv = $('game'), view = new View(cv);
let prac = null, learned = false, warming = null, warmFor = '', ws = null, snap = null, screen = '', room = null, pointer = null, down = null, err = '', tries = 0, idleY = null, lastRadio = null, quitting = false, connecting = false, hello = false, more = false, shown = '', curtain = false, held = null, known = new Set();
const save = { get: k => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch { } } };

let shape = '';
const measure = () => { const s = getComputedStyle($('safe')); return [innerWidth, innerHeight, Math.min(3, window.devicePixelRatio || 1), ...['Top', 'Right', 'Bottom', 'Left'].map(k => parseFloat(s['padding' + k]) || 0)]; };
// Phones report the notch and the pixel ratio a moment after launch, with no resize event.
const recheck = () => {
  if (blank()) { forget(); warmFor = ''; resize(); redo = true; } else if (measure().join() !== shape) resize();
  if (redo && document.activeElement?.tagName !== 'INPUT') { redo = false; screen = ''; show(); }
};
// iOS can restart its graphics process at any time, which wipes every canvas already drawn and tells nobody.
// So keep one painted square. It is copied before it is read, because a canvas that gets read may move to safer memory.
let square = null, redo = false; const probe = canvas(1, 1).getContext('2d', { willReadFrequently: true });
function blank() {
  const lost = square && (probe.clearRect(0, 0, 1, 1), probe.drawImage(square, 0, 0, 1, 1), !probe.getImageData(0, 0, 1, 1).data[3]);
  if (!square || lost) { square = canvas(64, 64); const g = square.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 64, 64); } return lost;
}
function resize() {
  const m = measure(), [w, h, dpr, t, r, b, l] = m; shape = m.join(); setDPR(dpr); view.resize(w, h, { t, r, b, l }); setMute(snd.muted);
  if (document.activeElement?.tagName !== 'INPUT') { screen = ''; show(); }
}

// What is on screen: the practice shift if one is running, otherwise the room.
const now = () => prac ? prac.snap : snap;
function practice() { prac = { game: new Practice((ui.querySelector('#name')?.value || snap?.players.find(p => p.id === snap.you)?.name || 'YOU').toUpperCase().replace(/[^A-Z0-9 .!?'-]/g, '').trim().slice(0, 10) || 'YOU'), snap: null }; const n = ui.querySelector('#name'); if (n) localStorage.setItem('nd-name', n.value); view.tab = null; view.reset(); lastRadio = null; if (snap) send({ a: 'prac', on: true }); stepPractice(0); show(); }
function stopPractice(finished) { localStorage.setItem('nd-met', '1'); prac = null; down = null; snd.ring(false); learned = finished; if (finished) { localStorage.setItem('nd-learned', '1'); snd.play('won'); } send({ a: 'prac', on: false }); screen = ''; show(); }
function stepPractice(dt) { const g = prac.game; g.tick(dt); if (g.ended) return stopPractice(true); const old = prac.snap; prac.snap = { ...g.snapshot(), at: performance.now() / 1000 }; effects(g.g.fx.splice(0), old, prac.snap); }

// ---- menus ----
const el = (tag, o = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(o)) k.startsWith('on') ? e[k] = v : k === 'class' ? e.className = v : k === 'style' ? e.style.cssText = v : e.setAttribute(k, v); e.append(...kids.filter(x => x != null)); return e; };
// Room between the safe edges, and whether it is enough for two columns side by side.
const avail = () => { const m = measure(); return innerWidth - 36 - m[4] - m[6]; }, split = () => avail() >= 620, inner = (two = split()) => Math.min(460, two ? (avail() - 22) / 2 : avail());
const btn = (t, fn, cls = '', size = 19) => el('button', { type: 'button', class: 'b ' + cls, 'aria-label': t, onclick: () => { snd.wake(); snd.play('thunk', .6); fn(); } }, label(t, size, cls.includes('go') ? C.lamp : C.ink, { weight: 1.3 }));
function show() {
  const want = prac ? 'night' : hello ? 'hello' : learned ? 'learned' : connecting && !room ? 'wait' : !room ? 'menu' + err : !snap ? 'wait' : snap.phase === 'night' ? 'night' : snap.phase === 'report' ? 'report' + snap.short + snap.players.map(p => p.id + p.on + p.vote) : 'lobby' + more + JSON.stringify(snap.rules) + snap.players.map(p => p.id + p.on + p.prac);
  // Going to work and coming back: the shop shutter drops, the room changes behind it, the shutter goes up.
  if (curtain) return; const kind = want.match(/^[a-z]+/)[0], was = shown;
  if (was && (was === 'night') !== (kind === 'night') && !calm() && !document.hidden) {
    curtain = true; view.down = null; held = was === 'night' ? lastNight : null; const c = $('shutter'); c.className = 'shut'; snd.play('shutter', .7);
    return setTimeout(() => { curtain = false; held = null; shown = ''; screen = ''; show(); requestAnimationFrame(() => { c.className = 'open'; }); }, 300);
  }
  if (want === screen) return; shown = kind; ui.classList.toggle('enter', was !== kind); if (kind !== 'lobby') known = new Set(); const at = document.activeElement?.getAttribute?.('aria-label'); screen = want; document.body.classList.toggle('playing', want === 'night'); document.body.classList.toggle('split', split()); ui.replaceChildren(); idleY = null;
  if (want === 'night') return; const scroll = ui.scrollTop;
  if (want === 'hello') welcome(); else if (want === 'learned') graduate(); else if (want.startsWith('menu')) menu(); else if (want === 'wait') ui.append(label('CONNECTING', 24)); else if (want.startsWith('lobby')) lobby(); else report(); ui.append(muteBtn); ui.scrollTop = scroll; if (at) [...ui.querySelectorAll('button')].find(b => b.getAttribute('aria-label') === at)?.focus({ preventScroll: true });
}
function gapForBelt() { const g = el('div', { style: `height:${Math.max(80, Math.min(170, innerHeight * .17)) + 18}px;width:100%;flex:none` }); requestAnimationFrame(() => { idleY = () => g.getBoundingClientRect().top + 4; }); return g; }
// The very first visit: a moment of title while the stamps get cut, then Dot's phone rings.
function welcome() { ui.append(title('WHOSE 911?', Math.min(96, (avail() - 4) / 6.6, innerHeight * .15), { weight: 1.35, maxW: avail() }), gapForBelt(), el('div', { class: 'col' }, label(PITCH, 15, C.ink, { maxW: inner(false), weight: 1.05 }), label('YOUR FIRST SHIFT IS STARTING', 22, C.ink, { maxW: inner(false), weight: 1.3 }))); }
const PITCH = '911 for one very bad parking lot. One belt runs through everybody\'s screen. Two to six friends, or alone.';
const firstTime = () => !localStorage.getItem('nd-learned');
function graduate() {
  const back = () => { learned = false; screen = ''; show(); };
  ui.append(title('DOT WENT HOME', Math.min(76, (avail() - 4) / 9), { weight: 1.35, maxW: avail() }), gapForBelt(), el('div', { class: 'two' },
    el('div', { class: 'col' }, ...(snap ? [btn('BACK TO THE ROOM', back, 'go', 20)] : [btn('TO THE REAL PHONES', back, 'go', 20)]), btn('PRACTICE AGAIN', () => { learned = false; practice(); }, '', 15)),
    el('div', { class: 'col' }, ...['She left a note. "Five burned cards and the night is over."', '"If a card came to you with the wrong lines on it, drop it on your phone and call them back."', '"You can stamp HURRY or HUH? on a card before you pass it. That is how you talk here."', '"Drop something on a friend\'s name and you throw it at them. Even coffee. Mostly coffee."', '"If it is Greg, hang up."'].map(t => label(t.replaceAll('"', ''), 14.5, C.ink, { maxW: inner(), weight: 1.05 })))));
}
function menu() {
  const name = el('input', { id: 'name', maxlength: 10, placeholder: 'YOUR NAME', 'aria-label': 'Your name', autocomplete: 'nickname', value: localStorage.getItem('nd-name') || '' });
  const code = el('input', { id: 'code', maxlength: 4, placeholder: 'ROOM CODE', 'aria-label': 'Room code', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', value: location.hash.slice(1, 5).toUpperCase() });
  const go = c => { localStorage.setItem('nd-name', name.value); connect({ code: c, name: name.value }); };
  const join = () => code.value.trim().length === 4 ? go(code.value) : code.focus();
  code.onkeydown = e => { if (e.key === 'Enter') join(); }; const big = Math.min(96, (avail() - 4) / 6.6, innerHeight * .15);
  const invited = code.value.length === 4;
  // A phone on its side has no height to spare, so the words go next to the buttons.
  const side = split() && innerHeight < 520, w = inner(side), practiceBtn = btn(firstTime() ? 'FIRST TIME? PRACTICE WITH DOT' : 'PRACTICE WITH DOT', practice, '', 15), words = [label(PITCH, 15, C.ink, { maxW: w, weight: 1.05 }), err ? el('div', { class: 'err', role: 'alert' }, err) : null];
  const ways = [name, ...(invited ? [el('div', { class: 'row' }, code, btn(`JOIN YOUR FRIENDS`, join, 'go grow')), btn('OPEN A NEW ROOM', () => go(''), 'grow')] : [btn('OPEN A ROOM', () => go(''), 'go', 22), el('div', { class: 'row', style: 'flex-wrap:nowrap' }, code, btn('JOIN', join))])];
  ui.append(title('WHOSE 911?', big, { weight: 1.35, maxW: avail() }), gapForBelt(), side ? el('div', { class: 'two' }, el('div', { class: 'col' }, ...ways), el('div', { class: 'col' }, ...words, practiceBtn)) : el('div', { class: 'col' }, ...words, ...ways, practiceBtn));
  if (!invited) ui.querySelector('.b.go').style.width = '100%';
}
// Somebody who was not here at the last look walks in from the side.
const people = () => snap.players.map(p => el('div', { class: 'who' + (known.has(p.id) ? '' : (known.add(p.id), ' new')) }, el('i', { style: `background:${INKS[p.ink]}` }), label(p.name + (p.id === snap.you ? ' - YOU' : '') + (p.on ? '' : ' - LOST SIGNAL') + (p.prac ? ' - PRACTICING' : ''), 18, C.ink, { weight: 1.2 })));
const LINK = APP ? 'SEND THE LINK' : 'COPY THE LINK';
async function share() {
  const url = `${APP ? SITE : location.origin + location.pathname + location.search}#${room.code}`; try { if (APP?.Share) return await APP.Share.share({ title: 'Whose 911?', text: `Room ${room.code}`, url }); if (navigator.share && matchMedia('(pointer:coarse)').matches) return await navigator.share({ title: 'Whose 911?', text: `Room ${room.code}`, url }); await navigator.clipboard.writeText(url); flash('LINK COPIED'); } catch (e) { if (e?.name !== 'AbortError' && !/cancel/i.test(e?.message)) prompt('Send this to your friends', url); }
}
function flash(t) { const b = ui.querySelector('#share'); if (!b) return; b.replaceChildren(label(t, 19, C.ink, { weight: 1.3 })); setTimeout(() => { if (b.isConnected) b.replaceChildren(label(LINK, 19, C.ink, { weight: 1.3 })); }, 1600); }
function lobby() {
  const s = btn(LINK, share, 'grow'); s.id = 'share'; const n = snap.players.length;
  ui.append(title(`ROOM ${room.code}`, Math.min(80, (avail() - 4) / 7.6, innerHeight * .13), { weight: 1.35, maxW: avail() }), gapForBelt(), el('div', { class: 'two' },
    el('div', { class: 'col' }, ...people(), hosting ? label(`This room runs on your device. Keep ${APP ? 'the app' : 'this page'} open until you are all done.`, 13.5, C.ink, { maxW: inner(), weight: 1.1 }) : null, el('div', { class: 'row' }, s, startBtn(n > 1 ? 'START THE NIGHT' : 'START ALONE')), el('div', { class: 'row' }, btn(firstTime() ? 'FIRST TIME? PRACTICE' : 'PRACTICE', practice, 'grow', 15), btn('LEAVE', leave, '', 14))),
    el('div', { class: 'col' }, ...rulesUI())));
}
const startBtn = (t, size = 19) => { if (!snap.short) return btn(t, () => send({ a: 'start' }), 'go grow', size); const b = btn(`NEEDS ${snap.short} MORE PLAYER${snap.short > 1 ? 'S' : ''}`, () => {}, 'grow off', 15); b.disabled = true; return b; };
// What to play. The first desk picks, everybody sees it change.
function rulesUI() {
  const r = snap.rules, boss = snap.players[0], mine = boss.id === snap.you; if (!r) return []; const set = o => send({ a: 'rules', r: o }), find = (l, id) => l.find(x => x.id === id);
  const head = t => label(t, 17, C.ink, { weight: 1.25 }), small = t => label(t, 13.5, C.ink, { maxW: inner(), weight: 1.05 });
  const card = (x, on, fn, note) => el(mine ? 'button' : 'div', { class: 'pick' + (on ? ' on' : ''), ...(mine ? { type: 'button', 'aria-pressed': String(on), 'aria-label': `${x.name}. ${x.text}`, onclick: () => { snd.wake(); snd.play('thunk', .6); fn(); } } : {}) }, label(x.name, 17, C.ink, { maxW: inner() - 40, weight: 1.3 }), el('p', {}, x.text, note ? el('b', {}, ` ${note}`) : null));
  const strip = (list, now, fn) => el('div', { class: 'strip' }, ...list.map(x => el('button', { type: 'button', class: 'pick' + (x.id === now ? ' on' : ''), 'aria-pressed': String(x.id === now), 'aria-label': x.name, onclick: () => { snd.wake(); snd.play('thunk', .6); fn(x.id); } }, label(x.name, 16, C.ink, { maxW: inner() / 3 - 30, weight: 1.3 }))));
  const mode = find(MODES, r.mode), level = find(LEVELS, r.level), on = TWISTS.filter(t => r.twists.includes(t.id));
  if (!mine) return [head(`${boss.name} PICKS THE RULES`), card(mode, true), small(`${level.name}. ${level.text}`), small(`${r.mode === 'endless' ? '' : find(LENGTHS, r.len).name + ' on the clock. '}${mode.versus ? '' : find(LIVES, r.lives).name + ' burned cards and it is over.'}`), ...on.map(t => card(t, true))];
  return [head('WHAT KIND OF NIGHT?'), ...MODES.map(m => card(m, m.id === r.mode, () => set({ mode: m.id }), m.need > 1 ? `${m.need} or more players.` : '')),
    head('HOW HARD?'), strip(LEVELS, r.level, v => set({ level: v })), small(level.text),
    btn(more ? 'FEWER RULES' : `MORE RULES${on.length ? ` - ${on.length} TWIST${on.length > 1 ? 'S' : ''} ON` : ''}`, () => { more = !more; show(); }, '', 15),
    ...(more ? [...(r.mode === 'endless' ? [] : [head('HOW LONG?'), strip(LENGTHS, r.len, v => set({ len: v }))]), ...(mode.versus ? [] : [head('HOW MANY CARDS CAN BURN?'), strip(LIVES, r.lives, v => set({ lives: v }))]),
      head('TWISTS. TURN ON ANY'), ...TWISTS.map(t => card(t, r.twists.includes(t.id), () => set({ twists: r.twists.includes(t.id) ? r.twists.filter(x => x !== t.id) : [...r.twists, t.id] })))] : []),
    ...(!split() ? [el('div', { class: 'row' }, startBtn(snap.players.length > 1 ? 'START THE NIGHT' : 'START ALONE'))] : [])];
}
const DEEDS = { burnt: n => `PAID FOR ${n} BURNED CARD${n > 1 ? 'S' : ''}`, hotPotato: n => `PASSED ON ${n} BURNING CARD${n > 1 ? 'S' : ''}`, doused: n => `WASTED ${n} COFFEE${n > 1 ? 'S' : ''} ON FIRES`, shooed: n => `SLAPPED THE RACCOON ${n} TIME${n > 1 ? 'S' : ''}`, sent: n => `SENT ${n} TRUCK RUN${n > 1 ? 'S' : ''}`, calls: n => `TOOK ${n} CALL${n > 1 ? 'S' : ''}`, stamps: n => `STAMPED ${n} TIME${n > 1 ? 'S' : ''}`, threw: n => `THREW ${n} THING${n > 1 ? 'S' : ''} AT FRIENDS`, gregs: n => `HUNG UP ON GREG${n > 1 ? ` ${n} TIMES` : ''}`, pulled: n => `FREED THE BELT${n > 1 ? ` ${n} TIMES` : ''}`, passed: n => `PUSHED ${n} THING${n > 1 ? 'S' : ''} NEXT DOOR` };
function deedOf(id) { const all = snap.deeds, mine = all.find(d => d.id === id)?.d || {}; let best = null, top = -1; for (const k in DEEDS) { if (!mine[k]) continue; const sum = all.reduce((a, d) => a + (d.d[k] || 0), 0), v = mine[k] / sum + (k === 'hotPotato' ? .3 : k === 'doused' || k === 'gregs' || k === 'threw' ? .15 : k === 'passed' ? -.3 : 0); if (v > top) { top = v; best = k; } } return best ? DEEDS[best](mine[best]) : 'WATCHED THE BELT GO BY'; }
// City Hall's catalogue. Squares in each player's ink show who wants what.
function catalogue() {
  if (!snap.offer?.length) return []; const mine = snap.players.find(p => p.id === snap.you)?.vote;
  return [label(snap.players.length > 1 ? 'CITY HALL WILL PAY FOR ONE OF THESE. VOTE' : 'CITY HALL WILL PAY FOR ONE OF THESE', 17, C.ink, { maxW: avail() - 4, weight: 1.2 }), el('div', { class: 'two deals' }, ...snap.offer.map(id => {
    const d = DEALS.find(x => x.id === id); return el('button', { type: 'button', class: 'deal' + (mine === id ? ' on' : ''), 'aria-pressed': String(mine === id), 'aria-label': `${d.name}. ${d.good} But: ${d.bad}`, onclick: () => { snd.wake(); snd.play('thunk', .6); send({ a: 'vote', id }); } },
      label(d.name, 19, C.ink, { maxW: inner() - 40, weight: 1.3 }), el('p', {}, d.good), el('p', { class: 'bad' }, d.bad), el('span', { class: 'votes' }, ...snap.players.filter(p => p.vote === id).map(p => el('i', { style: `background:${INKS[p.ink]}` }))));
  }))];
}
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
// What the report says at the top, and on the button, for each way of playing.
function verdict() {
  const mode = snap.rules?.mode, rows = [];
  if (mode === 'endless') return { title: `${clock(snap.lasted)} OF THAT`, line: `${snap.helped} HELPED BEFORE IT ALL BURNED. LONGEST SO FAR ${clock(snap.best)}`, again: 'GO AGAIN', rows };
  if (mode !== 'potato' && mode !== 'crews') return { title: snap.won ? `NIGHT ${snap.night} DONE` : 'ALL BURNED UP', line: `${snap.helped} HELPED. ${snap.burned} LOST. ${snap.points} POINTS, ${snap.total} SO FAR`, again: snap.won ? `NIGHT ${snap.night + 1}` : `TRY NIGHT ${snap.night} AGAIN`, rows };
  const sides = mode === 'crews' ? CREWS.map((c, i) => ({ name: c.name, fill: c.fill, who: snap.players.filter(p => p.crew === i) })).filter(c => c.who.length) : snap.players.map(p => ({ name: p.name, fill: INKS[p.ink], who: [p] }));
  for (const s of sides) { s.pts = s.who.reduce((a, p) => a + p.pts, 0); s.wins = Math.max(...s.who.map(p => p.wins)); } sides.sort((a, b) => b.pts - a.pts);
  return { title: sides.length < 2 || sides[0].pts > sides[1].pts ? `${sides[0].name} WINS` : 'NOBODY WINS', line: `ROUND ${snap.night}. ${snap.helped} HELPED, ${snap.burned} BURNED`, again: `ROUND ${snap.night + 1}`,
    rows: sides.map(s => el('div', { class: 'who' }, el('i', { style: `background:${s.fill}` }), label(`${s.name}: ${s.pts} POINTS${s.wins ? `, ${s.wins} ROUND${s.wins > 1 ? 'S' : ''} WON` : ''}`, 19, C.ink, { maxW: inner() - 30, weight: 1.25 }))) };
}
function report() {
  const v = verdict(), big = Math.min(72, (avail() - 4) / Math.max(8.2, v.title.length * .72)), boss = snap.players[0].id === snap.you;
  ui.append(el('div', { class: 'col wide' }, v.title.length < 19 ? title(v.title, big, { weight: 1.35, maxW: avail() }) : label(v.title, big, C.ink, { weight: 1.35 }), label(v.line, 17, C.ink, { maxW: avail() - 4, weight: 1.15 }), ...v.rows,
    ...catalogue(), el('div', { class: 'row' }, startBtn(v.again, 22), snap.rules && boss ? btn('CHANGE THE RULES', () => send({ a: 'lobby' }), '', 14) : null, btn('LEAVE', leave, '', 14)),
    el('div', { class: 'two' }, el('div', { class: 'col' }, ...snap.players.map(p => el('div', { class: 'who' }, el('i', { style: `background:${INKS[p.ink]}` }), label(`${p.name} ${deedOf(p.id)}`, 14.5, C.ink, { maxW: inner() - 30, weight: 1.1 })))), el('div', { class: 'log' }, ...snap.log.map(l => el('p', { class: l.good ? 'good' : '' }, l.text))))));
}

// ---- network ----
function send(m) { if (prac && m.a !== 'prac') return m.a === 'skip' ? stopPractice(false) : m.a === 'leave' || m.a === 'start' ? null : prac.game.act(m); if (ws?.readyState === 1) ws.send(m); }
function leave() { quitting = true; send({ a: 'leave' }); ws?.close(); ws = null; room = snap = null; save.set('nd-room', null); history.replaceState(null, '', location.pathname + location.search); err = ''; screen = ''; show(); }
function connect(j) {
  if (connecting) return; connecting = true; quitting = false; err = ''; const s = ws = dial(j); show();
  s.onopen = () => { connecting = false; s.send({ a: 'join', ...j }); };
  s.onmessage = e => {
    if (s !== ws) return; const m = e.data;
    if (m.e === 'error') { err = m.text; connecting = false; room = snap = null; save.set('nd-room', null); quitting = true; s.close(); show(); }
    else if (m.e === 'joined') { tries = 0; room = { code: m.code, token: m.token, name: j.name }; save.set('nd-room', hosting ? null : JSON.stringify(room)); history.replaceState(null, '', '#' + m.code); if (hosting) keepAwake(); show(); }
    else if (m.e === 's') { const old = snap; snap = { ...m.s, at: performance.now() / 1000, radio: lastRadio }; if (snap.phase === 'night') { if (prac) stopPractice(false); learned = false; } if (!prac) effects(m.fx, old, snap); show(); }
  };
  s.onclose = e => {
    connecting = false; if (s !== ws || quitting) return; snd.ring(false);
    if (e.code === 4001) { room = snap = null; err = 'You opened this desk in another tab.'; return show(); }
    if (room && tries++ < 12) { snap = null; show(); setTimeout(() => connect({ ...room }), Math.min(4000, 400 * tries)); }
    else { room = snap = null; tries = 0; err = 'The server is not answering.'; show(); }
  };
}
function effects(fx, old, snap) {
  const me = snap.you;
  for (const f of fx) {
    view.event(f);
    const mine = f.o === me || f.to === me || f.o == null; if (f.k === 'poke' && f.to !== me) { if (f.from === me) snd.play('clink', .6); continue; } if (f.k === 'nope' && !mine) continue;
    snd.play(f.k, mine ? 1 : .22);
    if (f.k === 'poke') { view.shake = .4; buzz(80); const p = snap.players.find(p => p.id === f.from); lastRadio = { text: `${p?.name || 'SOMEONE'} RINGS YOUR BELL!`, good: true, at: performance.now() / 1000 }; }
    if (f.k === 'radio') lastRadio = { text: f.text, good: f.good, at: performance.now() / 1000 }; if (f.k === 'nope') { lastRadio = { text: f.text, good: false, at: performance.now() / 1000 }; view.shake = .2; view.nudge = performance.now() / 1000; }
    if (f.k === 'event' && f.e === 'jam') { snd.play('jam'); view.shake = .5; buzz([90, 40, 90]); } if (f.k === 'unjam') { view.shake = .3; buzz(60); } if (f.k === 'catch' && f.o === me) { view.shake = .15; buzz(40); }
    if (f.k === 'ash') view.shake = .45; if (f.k === 'thunk' && mine) { view.shake = Math.max(view.shake, .09); buzz(12); }
  }
  snap.radio = lastRadio; const ph = snap.phase === 'night', meP = snap.players.find(p => p.id === me); snd.ring(ph && !!meP?.ring); if (ph && meP?.ring && !old?.players?.find(p => p.id === me)?.ring) buzz([60, 60, 60]);
  const a = snap.call?.lines.length || 0, b = old?.call?.lines.length || 0; if (a > b) snd.mumble(snap.call.lines[a - 1]); if (ph && old?.phase !== 'night') { lastRadio = snap.radio = null; view.reset(); keepAwake(); }
}
const buzz = p => { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(p); };
let lock = null; async function keepAwake() { try { lock = await navigator.wakeLock?.request('screen'); } catch { } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && (hosting || now()?.phase === 'night')) keepAwake(); });

// ---- hands ----
let handAt = 0, lastNight = null; const night = () => now()?.phase === 'night';
const point = e => ({ x: e.clientX, y: e.clientY, touch: e.pointerType !== 'mouse' });
cv.addEventListener('pointerdown', e => { if (!night() || down) return; snd.wake(); e.preventDefault(); pointer = point(e); try { cv.setPointerCapture(e.pointerId); } catch { } const h = view.at(pointer.x, pointer.y); down = { id: e.pointerId, x: pointer.x, y: pointer.y, h, drag: false }; view.down = { x: pointer.x, y: pointer.y }; if (h?.pull) send({ a: 'pull', on: true }); });
cv.addEventListener('pointermove', e => {
  if (!night()) return; if (down && e.pointerId !== down.id) return; pointer = point(e); const t = performance.now(); if (t - handAt > 120) { handAt = t; send({ a: 'hand', x: +(pointer.x / innerWidth).toFixed(2), y: +(pointer.y / innerHeight).toFixed(2) }); }
  if (down && !down.drag && down.h?.item && down.h.kind !== 'raccoon' && Math.hypot(pointer.x - down.x, pointer.y - down.y) > 9) { down.drag = true; view.down = null; send({ a: 'grab', id: down.h.item }); }
  if (down?.drag) aim();
});
function release(e, cancel) {
  if (!down || e.pointerId !== down.id) return; const d = down; down = null; view.down = null; if (!night()) return; pointer = point(e);
  view.aim = null; if (d.h?.pull) return send({ a: 'pull', on: false });
  if (d.drag) { view.dropAt = { x: pointer.x, y: pointer.y }; return send({ a: 'drop', to: cancel ? { t: 'belt', x: .5 } : target(pointer.x, pointer.y, d.h.item).to }); }
  if (cancel) return; const h = d.h; if (!h || !inBox(view.at(pointer.x, pointer.y) === h ? h : { x: d.x - 25, y: d.y - 25, w: 50, h: 50 }, pointer.x, pointer.y)) return;
  if (h.tab) { view.tab = h.tab; snd.play('paper'); } else if (h.item) { if (!h.big || now().items.find(i => i.id === h.item)?.fire != null) send({ a: 'tap', id: h.item }); } else if (h.do) send(h.do);
}
cv.addEventListener('pointerup', e => release(e)); cv.addEventListener('pointercancel', e => release(e, true)); cv.addEventListener('contextmenu', e => e.preventDefault());
// Where something let go here would end up, and the box to light up.
function target(x, y, id) {
  const b = view.L.belt, belt = { to: { t: 'belt', x: x / view.W }, box: b };
  for (let i = view.hits.length - 1; i >= 0; i--) {
    const h = view.hits[i]; if (!inBox(h, x, y, h.m || 0) || h.item === id) continue;
    if (h.zone === 'belt') return h.item && h.kind === 'card' ? { to: { t: 'on', id: h.item, x: x / view.W }, box: h } : belt;
    if (h.zone === 'slot') return { to: { t: 'slot', i: h.i }, box: h }; if (h.zone === 'friend') return { to: { t: 'friend', id: h.id }, box: h };
    if (['pad', 'phone', 'hook', 'chute'].includes(h.zone)) return { to: { t: h.zone }, box: h };
  }
  return y < b.y + b.h + 10 ? belt : { to: { t: 'none' }, box: null };
}
function aim() {
  const s = now(), it = s?.items?.find(i => i.id === down.h.item); if (!it) return view.aim = null; const a = target(pointer.x, pointer.y, it.id), to = a.to, at = to.t === 'pad' ? view.pad(s) : to.t === 'on' ? s.items.find(i => i.id === to.id) : to.t === 'slot' ? s.items.find(i => i.l.t === 'slot' && i.l.o === s.you && i.l.i === to.i) : null, card = at?.k === 'card' && at.id !== it.id ? at : null;
  if (to.t === 'on' && (it.k === 'card' || (it.k === 'mug' && card?.fire == null))) a.box = view.L.belt;
  const me = s.players.find(p => p.id === s.you), verb = { belt: 'BACK ON THE BELT', on: 'BACK ON THE BELT', pad: 'WORK ON IT', slot: 'PARK IT', phone: it.fire != null || me.ring ? '' : 'CALL THEM BACK', chute: me.tools.some(t => t.startsWith('keys')) ? 'SEND IT' : '', friend: s.arm > 0 ? 'YOUR ARM NEEDS A REST' : `THROW IT TO ${s.players.find(p => p.id === to.id)?.name}` };
  if (it.k === 'mug') { Object.assign(verb, { pad: 'KEEP IT', slot: 'KEEP IT', phone: '', chute: '' }); if (card?.fire != null) verb[to.t] = 'PUT OUT THE FIRE'; else if (to.t === 'friend' && !(s.arm > 0)) verb.friend = verb.friend.replace('IT TO', 'COFFEE AT'); }
  if (it.k === 'key') Object.assign(verb, { pad: card ? 'PUT IT ON THE CARD' : 'KEEP IT', slot: card ? 'PUT IT ON THE CARD' : 'KEEP IT', on: 'PUT IT ON THE CARD', hook: 'HANG IT UP', phone: '', chute: '' });
  view.aim = { ...a, label: verb[to.t] || '' };
}
addEventListener('keydown', e => { if (!night() || e.repeat || e.metaKey || e.ctrlKey) return; snd.wake(); const n = +e.key; if (now().call && n >= 1 && n <= 4) send({ a: 'pick', i: n - 1 }); else if (e.code === 'Space') { e.preventDefault(); send({ a: 'answer' }); } else if (e.key === 'Enter' || e.key === 'ArrowRight') send({ a: 'next' }); else if (e.key.toLowerCase() === 's') send({ a: 'send' }); else if (e.key.toLowerCase() === 'h' && now().call) send({ a: 'hangup' }); else if (e.key.toLowerCase() === 'b') send({ a: 'pull', on: true }); else if (e.key.toLowerCase() === 'm') setMute(!snd.muted); });
addEventListener('keyup', e => { if (night() && e.key.toLowerCase() === 'b') send({ a: 'pull', on: false }); });
function setMute(v) { snd.mute(v); muteBtn.replaceChildren(label(v ? 'SOUND OFF' : 'SOUND ON', 11, C.ink, { weight: 1.2 })); muteBtn.setAttribute('aria-label', v ? 'Turn sound on' : 'Turn sound off'); } muteBtn.onclick = () => { snd.wake(); setMute(!snd.muted); }; setMute(snd.muted);

// Android's back gesture starts at the screen edge, exactly where cards get dragged. Ask twice.
let backAt = -9;
APP?.App?.addListener('backButton', () => {
  const t = performance.now() / 1000;
  if (prac) return stopPractice(false); if (learned) { learned = false; screen = ''; return show(); }
  if (!room) return APP.App.exitApp();
  if (t - backAt < 3) return leave();
  backAt = t; if (night()) { lastRadio = snap.radio = { text: 'GO BACK AGAIN TO LEAVE THE ROOM', good: false, at: t }; view.shake = .15; } else flash('BACK AGAIN LEAVES');
});
// Closing this tab would close the room for everyone in it.
addEventListener('beforeunload', e => { if (hosting?.friends()) e.preventDefault(); });
let last = performance.now() / 1000;
function frame() { const t = performance.now() / 1000, dt = Math.min(.1, t - last); last = t; if (prac) stepPractice(dt); if (held) view.night(held, t, dt, pointer); else if (night() && !curtain) view.night(lastNight = now(), t, dt, pointer); else { prepare(t); view.idle(t, dt, snap?.phase === 'report' ? innerHeight + 50 : idleY?.()); } requestAnimationFrame(frame); }
const DRILL = [{ name: 'A', ink: 0, tools: ['map', 'keys'] }, { name: 'B', ink: 1, tools: ['book'] }];
function prepare(t) {
  if (curtain || snap && snap.phase !== 'lobby') return; const who = snap ? snap.players : DRILL, key = who.map(p => p.tools).join() + innerWidth + 'x' + innerHeight; if (key !== warmFor) { warmFor = key; warming = view.warm(who); }
  const s = warming?.next().value; if (s) { view.night({ ...s, at: t }, t, 0, null); view.reset(); } else warming = null;
}
addEventListener('resize', resize); resize(); recheck(); setInterval(recheck, 400);
try { const r = JSON.parse(save.get('nd-room')); if (r?.token && (!location.hash || location.hash.slice(1) === r.code)) { room = r; show(); connect(r); } } catch { }
if (!room && !localStorage.getItem('nd-met') && firstTime()) { hello = true; screen = ''; show(); const go = () => { if (hello) { hello = false; practice(); } }; setTimeout(go, 2600); ui.addEventListener('pointerdown', () => { if (hello) { snd.wake(); go(); } }); }
frame();
if (location.hostname === 'localhost' || new URLSearchParams(location.search).has('debug')) window.nd = { view, get snap() { return now(); }, send };
