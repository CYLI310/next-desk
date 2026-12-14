// One room: who is connected, who dropped, the clock, and what gets sent. Runs in server.js for a
// hosted game and in the room owner's browser for a peer-to-peer one, so it uses nothing from either.
// A socket here is anything with send(object) and close(code).
import { Game } from './sim.js';

const GRACE = 20;          // seconds a dropped player keeps their desk; half that during a night
const LETTERS = 'ABCDEFGHJKMNPQRSTVWXYZ';
const random = n => globalThis.crypto.getRandomValues(new Uint32Array(n));
const token = () => [...random(4)].map(x => x.toString(16).padStart(8, '0')).join('');
export const newCode = () => [...random(4)].map(x => LETTERS[x % LETTERS.length]).join('');
export const cleanName = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9 .!?'-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 10) || 'NOBODY';

export class Room {
  constructor(code) { this.code = code; this.game = new Game(); this.socks = new Map(); this.away = new Map(); this.empty = 0; this.beat = 0; this.bots = []; }

  // Seats a socket. Returns the player id, or null if there was no room.
  join(sock, m) {
    const back = typeof m.token === 'string' && this.game.players.find(p => p.token === m.token);
    let p = back;
    if (back) { back.on = true; this.away.delete(back.id); const old = this.socks.get(back.id); this.socks.set(back.id, sock); if (old && old !== sock) old.close(4001); }
    else {
      p = this.game.addPlayer('p' + token().slice(0, 8), cleanName(m.name));
      if (!p) { sock.send({ e: 'error', text: 'That room is full. Six desks is all the belt fits.' }); return null; }
      p.token = token(); this.socks.set(p.id, sock);
    }
    sock.budget = 60; sock.pid = p.id; sock.send({ e: 'joined', code: this.code, token: p.token, you: p.id }); return p.id;
  }
  message(sock, m) {
    if (!m || typeof m !== 'object' || --sock.budget < 0 || this.socks.get(sock.pid) !== sock) return;
    if (m.a === 'start') return this.game.start();
    if (m.a === 'leave') { this.socks.delete(sock.pid); this.game.removePlayer(sock.pid); return; }
    this.game.act(sock.pid, m);
  }
  drop(sock) {
    if (this.socks.get(sock.pid) !== sock) return;
    this.socks.delete(sock.pid); const p = this.game.player(sock.pid); if (!p) return;
    p.on = false; this.away.set(p.id, this.game.phase === 'night' ? GRACE / 2 : GRACE);
  }
  // About 30 times a second. Every second beat is sent; menus need far fewer.
  tick(dt) {
    this.beat++;
    for (const [id, left] of this.away) if (left - dt <= 0) { this.away.delete(id); this.game.removePlayer(id); } else this.away.set(id, left - dt);
    if (!this.socks.size) { this.empty += dt; return; }
    this.empty = 0; for (const s of this.socks.values()) s.budget = Math.min(60, s.budget + dt * 40);
    this.game.tick(dt); this.bots.forEach(b => b.tick(dt));
    if (this.beat % 2) return;
    const fx = this.game.fx.splice(0); if (this.game.phase !== 'night' && this.beat % 10 && !fx.length) return;
    for (const [id, s] of this.socks) s.send({ e: 's', s: this.game.snapshot(id), fx });
  }
}
