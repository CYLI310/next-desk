// node test/balance.js [pace] [slip=0.15] [key=value ...]  — how do competent bots get on?
//   A pace of 3.5 with slip=0.15 is close to a person who has to read. 1.3 is somebody who never hesitates.
//   deals=decaf,coon  level=easy|normal|hard  mode=shift|endless|potato|crews  twists=dark,dry  len=90|170|300  lives=3|5|8
import { Game } from '../shared/sim.js'; import { cleanRules, MODES } from '../shared/content.js'; import { Bot, rng } from './bot.js';
const pace = +process.argv[2] || 1.3, runs = 60, o = Object.fromEntries(process.argv.slice(3).map(a => a.split('='))), list = v => (v || '').split(',').filter(Boolean);
const rules = cleanRules({ mode: o.mode, level: o.level, len: +o.len || 170, lives: +o.lives || 5, twists: list(o.twists) }), mode = MODES.find(m => m.id === rules.mode), avg = a => a.reduce((x, y) => x + y, 0) / a.length;
for (const n of [1, 2, 3, 4, 5, 6]) {
  if (n < mode.need) continue; let row = `${n}p `;
  for (const night of rules.mode === 'endless' ? [1] : [1, 2, 3, 5, 8]) {
    const wins = [], helped = [], burned = [], lasted = [], gap = [];
    for (let r = 0; r < runs; r++) {
      const rand = rng(r * 97 + n * 7 + night), g = new Game(rand);
      for (let i = 0; i < n; i++) g.addPlayer('p' + i, 'P' + i);
      g.night = night; g.deals = list(o.deals); g.rules = rules; g.start();
      const bots = g.players.map(p => new Bot(g, p.id, { pace, rand, slip: +o.slip || 0.07 }));
      while (g.phase === 'night' && g.t < 3000) { g.tick(0.05); bots.forEach(b => b.tick(0.05)); g.fx.length = 0; }
      wins.push(+g.won); helped.push(g.helped); burned.push(g.burned); lasted.push(g.t); const pts = g.players.map(p => g.score(p)); gap.push(Math.max(...pts) - Math.min(...pts));
    }
    const win = String(Math.round(avg(wins) * 100)).padStart(3);
    row += rules.mode === 'endless' ? `lasts ${Math.round(avg(lasted))}s (${Math.round(Math.min(...lasted))}-${Math.round(Math.max(...lasted))}) help ${avg(helped).toFixed(1)}` : mode.versus ? ` | r${night} help ${avg(helped).toFixed(1)} burn ${avg(burned).toFixed(1)} gap ${Math.round(avg(gap))}` : ` | n${night} win ${win}% burn ${avg(burned).toFixed(1)}`;
  }
  console.log(row);
}
