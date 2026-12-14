// node test/balance.js [pace] [deal,deal]  — how often do competent bots survive each night?
import { Game } from '../shared/sim.js'; import { Bot, rng } from './bot.js';
const pace = +process.argv[2] || 1.3, runs = 60, deals = (process.argv[3] || '').split(',').filter(Boolean);
for (const n of [1, 2, 3, 4, 5, 6]) {
  let row = `${n}p `;
  for (const night of [1, 2, 3, 5, 8]) {
    let wins = 0, helped = 0, burned = 0;
    for (let r = 0; r < runs; r++) {
      const rand = rng(r * 97 + n * 7 + night), g = new Game(rand);
      for (let i = 0; i < n; i++) g.addPlayer('p' + i, 'P' + i);
      g.night = night; g.deals = deals; g.start();
      const bots = g.players.map(p => new Bot(g, p.id, { pace, rand }));
      while (g.phase === 'night') { g.tick(0.05); bots.forEach(b => b.tick(0.05)); g.fx.length = 0; }
      wins += g.won; helped += g.helped; burned += g.burned;
    }
    row += ` | n${night} win ${String(Math.round(wins / runs * 100)).padStart(3)}% help ${(helped / runs).toFixed(1)} burn ${(burned / runs).toFixed(1)}`;
  }
  console.log(row);
}
