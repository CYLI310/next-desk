// Plays the GitHub Pages build between separate throwaway Chrome profiles, through the real PeerJS broker.
//   npm run test:p2p                    tests the local build
//   npm run test:p2p -- https://…       tests a published copy
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname } from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import WebSocket from 'ws';

const root = new URL('..', import.meta.url).pathname, CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const nap = t => new Promise(r => setTimeout(r, t));
let url = process.argv[2], web = null;
if (!url) {
  execFileSync(join(root, 'build.sh')); const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
  web = http.createServer((q, r) => { const p = q.url.split('?')[0].replace(/^\/next-desk\//, '/').replace(/\/$/, '/index.html'); try { const b = readFileSync(join(root, '_site', p)); r.setHeader('content-type', T[extname(p)] || 'application/octet-stream'); r.end(b); } catch { r.statusCode = 404; r.end(); } }).listen(0);
  await nap(50); url = `http://localhost:${web.address().port}/next-desk/`;
}
const open = [];
async function browser(hash = '', met = true) {
  const dir = mkdtempSync(join(tmpdir(), 'nd-')), proc = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--mute-audio',
    // Every browser here is on one machine. Loopback keeps VPNs and firewalls out of the result.
    '--allow-loopback-in-peer-connection', '--disable-features=WebRtcHideLocalIpsWithMdns', '--window-size=1100,700', 'about:blank']);
  const ws = new WebSocket(await new Promise((ok, no) => { let s = ''; proc.stderr.on('data', d => { s += d; const m = s.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); proc.on('exit', () => no(new Error('Chrome did not start: ' + s))); }));
  await new Promise(r => ws.on('open', r)); let id = 0; const wait = new Map(); ws.on('message', d => { const m = JSON.parse(d); if (m.id) { wait.get(m.id)?.(m); wait.delete(m.id); } });
  const cmd = (method, params = {}, sessionId) => new Promise((ok, no) => { wait.set(++id, m => m.error ? no(new Error(m.error.message)) : ok(m.result)); ws.send(JSON.stringify({ id, method, params, sessionId })); });
  await cmd('Browser.grantPermissions', { permissions: ['audioCapture', 'videoCapture'] }); // without it Chrome offers no loopback address
  const b = { cmd, kill: async () => { proc.kill('SIGKILL'); await nap(300); rmSync(dir, { recursive: true, force: true, maxRetries: 5 }); } }; open.push(b);
  b.tab = async to => { const { targetId } = await cmd('Target.createTarget', { url: 'about:blank' }), { sessionId } = await cmd('Target.attachToTarget', { targetId, flatten: true });
    await cmd('Page.enable', {}, sessionId); if (met) await cmd('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('nd-met', '1') } catch {}` }, sessionId); if (to !== 'about:blank') await cmd('Page.navigate', { url: to }, sessionId);
    return { targetId, sessionId, run: async fn => { const r = await cmd('Runtime.evaluate', { expression: fn, awaitPromise: true, returnByValue: true }, sessionId); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; } }; };
  b.page = await b.tab(url + '?p2p&debug' + hash); b.run = b.page.run; for (let i = 0; i < 100 && !await b.run(`!!(window.nd && ${met ? "document.querySelector('#name')" : 'true'})`).catch(() => false); i++) await nap(200);
  await b.run(`window.nap=t=>new Promise(r=>setTimeout(r,t)); window.clk=r=>[...document.querySelectorAll('button')].find(b=>r.test(b.ariaLabel)).click(); window.until=async(f,t=20000)=>{const e=Date.now()+t; while(Date.now()<e){ try{ if(f()) return true }catch{} await nap(40);} return false}; 1`); return b;
}
const enter = (b, name) => b.run(`(async()=>{document.querySelector('#name').value='${name}'; clk(/^JOIN/); await until(()=>nd.snap||document.querySelector('.err')); return document.querySelector('.err')?.textContent||nd.snap.players.map(p=>p.name).join()})()`);
const ok = t => console.log('ok  ' + t);
try {
  const z = await browser('#QQQQ', false); assert.ok(await z.run(`until(()=>nd.snap?.coach, 9000)`)); await z.run(`nd.send({a:'skip'}); nap(300)`);
  assert.equal(await z.run(`document.querySelector('#code')?.value`), 'QQQQ'); await z.run(`location.reload()`); await nap(5000); assert.equal(await z.run(`!!nd.snap`), false); await z.kill(); ok('a first visit goes straight to practice, once, and an invitation survives it');
  const a = await browser(); const code = await a.run(`(async()=>{document.querySelector('#name').value='ANA'; clk(/OPEN A ROOM/); await until(()=>nd.snap); return location.hash})()`); assert.match(code, /^#[A-Z]{4}$/); ok('opens a room');
  const b = await browser(code), c = await browser(code); assert.equal(await enter(b, 'BO'), 'ANA,BO'); assert.equal(await enter(c, 'CY'), 'ANA,BO,CY'); ok('two friends join by link');
  const rules = `JSON.stringify(nd.snap.rules)`; await b.run(`nd.send({a:'rules',r:{mode:'endless'}}); nap(400)`); assert.match(await b.run(rules), /shift/);
  await a.run(`[...document.querySelectorAll('button.pick')].find(b=>/^HARD/.test(b.ariaLabel)).click(); nap(600)`); assert.match(await c.run(rules), /hard/); ok('the first desk picks the rules and friends see them');
  await b.run(`nd.send({a:'start'}); until(()=>nd.snap.phase==='night')`);
  // The owner looks at another tab. The night must not slow down.
  const other = await a.tab('about:blank'); await a.cmd('Target.activateTarget', { targetId: other.targetId });
  const r = await b.run(`(async()=>{await nap(1500); const l=nd.snap.left,t=performance.now(); let n=0,last=0,gap=0,g=performance.now(); while(performance.now()-t<6000){ if(nd.snap.at!==last){last=nd.snap.at;n++;gap=Math.max(gap,performance.now()-g);g=performance.now()} await nap(4);} return {seconds:l-nd.snap.left,real:(performance.now()-t)/1000,perSecond:n/6,longestGapMs:Math.round(gap)}})()`);
  assert.ok(Math.abs(r.seconds - r.real) < .5, JSON.stringify(r)); assert.ok(r.perSecond > 11, JSON.stringify(r)); ok(`full speed with the owner's tab hidden (${r.perSecond.toFixed(1)} updates a second, longest gap ${r.longestGapMs} ms)`);
  assert.ok(await b.run(`nd.send({a:'grab',id:'k0'}); until(()=>1)`)); await b.run(`nd.send({a:'poke',to:nd.snap.players[2].id})`);
  await b.run(`location.reload()`); await nap(1500); await b.run(`(async()=>{const e=Date.now()+15000; while(!(window.nd&&nd.snap)&&Date.now()<e) await new Promise(r=>setTimeout(r,50)); return 1})()`);
  assert.equal(await b.run(`nd.snap.players.map(p=>p.name+p.on).join()`), 'ANAtrue,BOtrue,CYtrue'); ok('a friend reloads and gets the same desk back');
  await c.kill(); assert.ok(await b.run(`(async()=>{const e=Date.now()+30000; while(nd.snap.players.length>2&&Date.now()<e) await new Promise(r=>setTimeout(r,100)); return nd.snap.players.length===2&&nd.snap.phase==='night'})()`)); ok('a friend vanishing frees their desk and the night goes on');
  await a.run(`nd.send({a:'leave'}); 1`); // what the LEAVE button sends first
  await a.kill(); const end = await b.run(`(async()=>{const e=Date.now()+60000; while(!document.querySelector('.err')&&Date.now()<e) await new Promise(r=>setTimeout(r,100)); return document.querySelector('.err')?.textContent})()`); assert.match(end || '', /left|way back/); ok(`the owner vanishing is explained: "${end}"`);
} finally { for (const b of open) await b.kill().catch(() => {}); web?.close(); }
process.exit(0);
