// How this browser reaches a room. dial() gives back something shaped like a WebSocket either way:
//   served by server.js        -> a real WebSocket to it
//   served as plain files      -> no server exists, so whoever opens a room runs it in their own
//                                 browser, and friends connect to that browser over WebRTC.
// PeerJS's public broker is used only to introduce two browsers; the game never passes through it.
import { Room, newCode } from './shared/room.js';

// Friends connect directly. STUN servers only tell a browser its own public address. There is no
// relay, so two strict networks (some mobile carriers, offices, schools) may not reach each other;
// to fix that, add a TURN server you have an account for to this list.
const ICE = { config: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] } };
const ID = 'next-desk-game-', QUIET = 9000, REACH = 15000;
const forced = new URLSearchParams(location.search).has('p2p');
export const hasServer = forced ? Promise.resolve(false) : fetch('./health', { cache: 'no-store' }).then(async r => r.ok && (await r.text()) === 'ok').catch(() => false);
let library = null;
const loadPeer = () => library ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = './vendor/peerjs.min.js'; s.onload = () => ok(window.peerjs.Peer); s.onerror = () => { library = null; no(new Error('load')); }; document.head.append(s); });
export let hosting = null;

export function dial(join) {
  const s = { readyState: 0, onopen: null, onmessage: null, onclose: null, closed: false, send() {}, close() { finish(); } };
  let undo = () => {};
  const finish = (code = 1000) => { if (s.closed) return; s.closed = true; s.readyState = 3; undo(); s.onclose?.({ code }); };
  const say = m => { if (!s.closed) s.onmessage?.({ data: m }); };
  const fail = text => { say({ e: 'error', text }); finish(); };
  const open = () => { if (s.closed) return; s.readyState = 1; s.onopen?.(); };
  hasServer.then(async yes => {
    if (s.closed) return;
    if (yes) {
      const ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
      s.send = m => { if (ws.readyState === 1) ws.send(JSON.stringify(m)); }; undo = () => ws.close();
      ws.onopen = open; ws.onmessage = e => say(JSON.parse(e.data)); ws.onclose = e => finish(e.code); return;
    }
    let Peer; try { Peer = await loadPeer(); } catch { return finish(); }
    if (s.closed) return;
    if (join.code) reach(Peer, String(join.code).toUpperCase().trim()); else host(Peer, 0);
  });

  // ---- running the room here ----
  function host(Peer, attempt) {
    const code = newCode(), peer = new Peer(ID + code, ICE), room = new Room(code), links = new Map(); let up = false, clock = null;
    undo = () => peer.destroy();
    peer.on('error', e => {
      if (up) return; // once the room is open, trouble with one friend must not end it for the rest
      peer.destroy(); if (e.type === 'unavailable-id' && attempt < 5) return host(Peer, attempt + 1);
      fail('Could not open a room. Check that you are online and try again.');
    });
    // The broker only matters for new arrivals; keep trying to get it back.
    peer.on('disconnected', () => { if (up && !s.closed) setTimeout(() => { if (!s.closed && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000); });
    peer.on('open', () => {
      if (up || s.closed) return; up = true; hosting = { code, friends: () => links.size };
      const me = { send: m => queueMicrotask(() => say(structuredClone(m))), close: finish };
      s.send = m => m.a === 'join' ? room.join(me, m) : room.message(me, m);
      clock = ticker(dt => { room.tick(dt); const t = performance.now(); for (const [c, l] of links) if (t - l.heard > QUIET) { c.close(); gone(c); } });
      undo = () => { for (const [c, l] of links) { l.sock.send({ e: 'error', text: 'Whoever opened the room has left, so the room is closed.' }); setTimeout(() => c.close(), 300); } links.clear(); hosting = null; clock(); setTimeout(() => peer.destroy(), 600); };
      open();
    });
    const gone = c => { const l = links.get(c); if (!l) return; links.delete(c); room.drop(l.sock); };
    peer.on('connection', c => {
      if (links.size >= 12) return c.close();
      const sock = { send: m => { if (c.open) c.send(m); }, close: code => { if (c.open) c.send({ e: 'bye', code }); setTimeout(() => c.close(), 300); } }, l = { sock, heard: performance.now(), in: false, tries: 0 };
      links.set(c, l);
      c.on('data', m => {
        l.heard = performance.now(); if (!m || typeof m !== 'object' || m.a === 'ping') return;
        if (!l.in) { if (m.a === 'join' && ++l.tries < 5) l.in = !!room.join(sock, m); return; }
        room.message(sock, m);
      });
      c.on('close', () => gone(c)); c.on('error', () => gone(c));
    });
  }

  // ---- reaching a friend's room ----
  function reach(Peer, code) {
    if (!/^[A-Z]{4}$/.test(code)) return fail('Room codes are four letters. Check the code with your friend.');
    const peer = new Peer(ICE), timers = []; let heard = 0, c = null;
    undo = () => { timers.forEach(clearInterval); setTimeout(() => peer.destroy(), 250); };
    timers.push(setTimeout(() => { if (!heard) fail(join.token ? 'Lost the way back to that room. Ask your friend if it is still open.' : 'Found no way through to that room. One of your networks may be blocking it. Try another wifi or mobile data.'); }, REACH));
    peer.on('error', e => {
      if (heard) return; // already talking directly; the broker is no longer needed
      if (e.type === 'peer-unavailable') return fail(join.token ? 'Whoever opened the room has left, so the room is closed.' : `There is no room ${code}. Check the code, and that your friend still has the game open.`);
      fail('Could not get online to look for that room. Try again.');
    });
    peer.on('open', () => {
      if (c || s.closed) return; c = peer.connect(ID + code, { reliable: true, serialization: 'json' });
      c.on('open', () => {
        heard = performance.now(); s.send = m => { if (c.open) c.send(m); }; open();
        timers.push(setInterval(() => { s.send({ a: 'ping' }); if (performance.now() - heard > QUIET) finish(1006); }, 2500));
      });
      c.on('data', m => { heard = performance.now(); if (m?.e === 'bye') return finish(m.code); say(m); });
      c.on('close', () => finish(1006));
    });
  }
  return s;
}

// A hidden tab's own timers slow to one a second, which would freeze everyone's game when the room's
// owner looks at another tab. A worker's timers keep their pace.
function ticker(fn) {
  const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 33)'], { type: 'text/javascript' })), w = new Worker(url); let last = performance.now();
  w.onmessage = () => { const now = performance.now(), dt = Math.min(0.2, (now - last) / 1000); last = now; try { fn(dt); } catch (e) { console.error(e); } };
  return () => { w.terminate(); URL.revokeObjectURL(url); };
}
