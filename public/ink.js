// Rubber-stamp ink and hand lettering. Every mark in the game goes through here.
export const C = { ground: '#f2921d', groundDark: '#dd7a0c', ink: '#2a1030', card: '#f1f6fb', cardShade: '#c9d6e6', lamp: '#ffc56e', ash: '#5b3a4d' };
export const SVC_INK = { police: '#1b3fc4', fire: '#d01f2b', medic: '#07804a', tow: '#3b3344', critter: '#8e2aa6' };
export let DPR = 1;
export const forget = () => { cache.clear(); stamps.clear(); };
export const setDPR = v => { if (v === DPR) return; DPR = v; forget(); };

// [advance, strokes] on a 4 x 6 grid. Drawn by hand on purpose: legs lean, bowls do not close neatly.
const G = {
  A: [4.1, 'M0 6Q1.2 3 1.9 0Q3 2.8 4 6.1M.7 4.1L3.4 3.9'], B: [3.7, 'M.2 0L.1 6M0 .1Q3.2 -.4 3 1.6Q2.8 2.8 .3 2.8Q3.7 2.7 3.5 4.5Q3.2 6.2 0 5.9'],
  C: [3.7, 'M3.6 1Q2.6 -.4 1.2 .3Q-.2 1.4 .1 3.6Q.4 6 2.1 6Q3.2 5.9 3.7 4.9'], D: [3.8, 'M.2 .1L.1 6M0 .1Q3.8 0 3.8 2.9Q3.7 6 0 5.9'],
  E: [3.3, 'M3.2 0L.2 .1L.1 5.9L3.3 5.8M.2 2.9L2.6 2.8'], F: [3.2, 'M3.3 0L.2 .1L.1 6M.2 2.9L2.6 2.8'],
  G: [3.9, 'M3.6 1Q2.6 -.3 1.2 .3Q-.2 1.4 .1 3.6Q.5 6 2.2 6Q3.8 5.8 3.8 3.3L2.2 3.4'], H: [3.8, 'M.2 0L.1 6M3.7 0L3.8 6M.2 3.1L3.7 2.9'],
  I: [.5, 'M.3 0L.2 6'], J: [3, 'M2.8 0L2.8 4.4Q2.6 6.2 1.2 6Q.2 5.8 0 4.7'], K: [3.7, 'M.2 0L.1 6M3.4 .1L.3 3.4M1.3 2.6L3.7 6'],
  L: [3.1, 'M.2 0L.1 5.9L3.1 5.8'], M: [4.8, 'M0 6L.5 0L2.4 4.1L4.3 0L4.8 6'], N: [3.9, 'M.1 6L.2 0L3.7 6L3.8 0'],
  O: [4.1, 'M2 0Q0 .1 0 3.1Q.1 6 2.1 6Q4.1 5.9 4.1 2.9Q3.9 0 1.8 .1'], P: [3.5, 'M.2 6L.2 .1Q3.5 -.3 3.4 1.8Q3.2 3.5 .3 3.3'],
  Q: [4.2, 'M2 0Q0 .1 0 3.1Q.1 6 2.1 6Q4.1 5.9 4.1 2.9Q3.9 0 1.8 .1M2.6 4.3L4.3 6.5'], R: [3.7, 'M.2 6L.2 .1Q3.5 -.3 3.3 1.6Q3.1 3.1 .3 3.1M1.5 3.1L3.7 6'],
  S: [3.5, 'M3.3 .8Q2.4 -.2 1.2 .1Q-.1 .6 .3 1.8Q.7 2.6 2 2.9Q3.6 3.4 3.4 4.7Q3 6.1 1.5 6Q.4 5.9 0 4.9'], T: [3.8, 'M0 .1L3.9 0M1.9 .1L2 6'],
  U: [3.8, 'M.1 0L.1 3.9Q.3 6 1.9 6Q3.6 5.9 3.7 3.9L3.8 0'], V: [3.9, 'M0 0L1.9 6L3.9 0'], W: [5.2, 'M0 0L1.2 6L2.6 1.4L4 6L5.2 0'],
  X: [3.8, 'M.1 0L3.8 6M3.6 0L0 6'], Y: [3.7, 'M0 0L1.9 3L3.7 0M1.9 3L1.8 6'], Z: [3.6, 'M.1 .1L3.5 0L0 5.9L3.7 5.8'],
  0: [3.8, 'M1.9 0Q0 .1 0 3.1Q.1 6 1.9 6Q3.8 5.9 3.8 2.9Q3.7 0 1.7 .1'], 1: [1.8, 'M0 1.3L1.5 0L1.5 6'], 2: [3.5, 'M.1 1.4Q.6 -.2 2 0Q3.6 .4 3 2.2Q2.4 3.7 0 5.9L3.6 5.8'],
  3: [3.4, 'M.2 .6Q1.4 -.3 2.5 .2Q3.5 1 2.8 2.1Q2.3 2.8 1.2 2.8Q3.4 2.8 3.4 4.4Q3.2 6 1.6 6Q.5 5.9 0 5.1'], 4: [3.8, 'M2.7 6L2.8 0L0 4.1L3.8 4'],
  5: [3.4, 'M3.2 0L.6 .1L.3 2.6Q2 1.9 3 2.8Q3.8 4.1 2.9 5.3Q1.7 6.5 0 5.4'], 6: [3.6, 'M2.9 .1Q.6 1 .1 3.8Q.1 6 1.9 6Q3.6 5.9 3.5 4.2Q3.2 2.7 1.7 2.8Q.6 3 .2 4.2'],
  7: [3.5, 'M0 .1L3.5 0L1.3 6'], 8: [3.6, 'M1.8 2.8Q0 2.2 .4 1Q.9 0 1.9 0Q3.3 .1 3.2 1.4Q3 2.4 1.8 2.8Q0 3.4 0 4.7Q.3 6 1.8 6Q3.7 5.8 3.6 4.4Q3.4 3.2 1.8 2.8'],
  9: [3.5, 'M3.4 1.8Q3.1 3.3 1.7 3.3Q0 3.1 .1 1.6Q.3 0 1.8 0Q3.5 .1 3.4 2.2Q3.3 4.6 1.6 6'],
  '.': [.5, 'M.2 5.7L.4 5.9'], ',': [.7, 'M.5 5.5Q.6 6.5 0 7'], "'": [.5, 'M.3 -.1L.2 1.3'], '!': [.6, 'M.3 0L.3 4.1M.3 5.7L.4 5.9'],
  '?': [3, 'M0 1.2Q.4 -.2 1.6 0Q3.1 .4 2.7 1.8Q2.3 2.7 1.4 3.2L1.4 4.2M1.4 5.7L1.5 5.9'], ':': [.5, 'M.3 1.9L.3 2.1M.3 5.2L.3 5.4'], '-': [2.2, 'M0 3.2L2.2 3'],
  '+': [2.8, 'M1.4 1.7L1.4 4.6M0 3.2L2.8 3.1'], '/': [2.6, 'M2.6 0L0 6'], '>': [2.6, 'M0 1L2.6 3.1L.1 5.2'], '<': [2.6, 'M2.6 1L0 3.1L2.5 5.2'], '%': [3.8, 'M3.5 0L.3 6M.6 .4L.9 1.2M2.9 4.8L3.2 5.6'],
  ' ': [1.9, ''],
};
const PATHS = Object.fromEntries(Object.entries(G).map(([k, v]) => [k, new Path2D(v[1])]));
const GAP = 1.25;
const hash = n => { n = Math.imul(n ^ (n >>> 15), 2246822519); n = Math.imul(n ^ (n >>> 13), 3266489917); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

const up = s => String(s).toUpperCase();
export function measure(s, size) { let w = 0; for (const ch of up(s)) w += (G[ch] || G['?'])[0] + GAP; return Math.max(0, w - GAP) * size / 6; }
export function wrap(s, size, maxW) {
  const out = []; let line = '';
  for (const word of up(s).split(' ')) { const t = line ? line + ' ' + word : word; if (line && measure(t, size) > maxW) { out.push(line); line = word; } else line = t; }
  if (line) out.push(line); return out;
}
// Largest size at which the text fits the box, wrapped.
export function fit(s, size, maxW, maxH = 1e9, min = 7) {
  for (; size > min; size *= 0.94) { const l = wrap(s, size, maxW); if (l.length * size * 1.42 <= maxH + size * .42 && l.every(x => measure(x, size) <= maxW)) return { size, lines: l }; }
  return { size, lines: wrap(s, size, maxW) };
}
// Lettering is cheap and endless, so it is thrown away now and then. Stamps are slow to make and few, so they stay.
const cache = new Map(), stamps = new Map();
function keep(key, make, store = cache) { let v = store.get(key); if (!v) { if (store === cache && store.size > 900) store.clear(); store.set(key, v = make()); } return v; }

function strokeText(g, s, size, weight) {
  const k = size / 6; let x = 0, i = 0;
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const ch of up(s)) {
    const gl = G[ch] || G['?'], r = hash(i * 31 + ch.charCodeAt(0) * 7 + s.length);
    g.save(); g.translate(x + gl[0] * k / 2, size / 2 + (r - .5) * size * .03); g.rotate((hash(i * 17 + 3) - .5) * .035);
    const q = k * (.98 + hash(i + 99) * .04); g.scale(q, q); g.translate(-gl[0] / 2, -3); g.lineWidth = weight * (0.9 + r * .25); g.stroke(PATHS[G[ch] ? ch : '?']); g.restore();
    x += (gl[0] + GAP) * k; i++;
  }
}
export function textSprite(s, size, color, weight = .95) {
  return keep(`t|${s}|${size.toFixed(1)}|${color}|${weight}`, () => {
    const pad = size * .3, w = measure(s, size) + pad * 2, h = size + pad * 2, c = canvas(w * DPR, h * DPR), g = c.getContext('2d');
    g.scale(DPR, DPR); g.translate(pad, pad); g.strokeStyle = color; strokeText(g, s, size, weight);
    if (size >= 30 && color[0] === '#' && color.length === 7) press(c, color, s.length * 13 + 1, .8); // big letters are stamped, small ones are written
    return { c, w, h, pad };
  });
}
// y is the top of the letters.
export function text(ctx, s, x, y, size, color = C.ink, o = {}) {
  if (!s && s !== 0) return; s = up(s);
  const t = textSprite(s, size, color, o.weight), w = t.w - t.pad * 2;
  ctx.drawImage(t.c, x - t.pad - (o.align === 'center' ? w / 2 : o.align === 'right' ? w : 0), y - t.pad, t.w, t.h);
}
export function block(ctx, s, x, y, size, maxW, maxH, color = C.ink, o = {}) {
  const f = fit(s, size, maxW, maxH, o.min), lh = f.size * 1.42, h = f.lines.length * lh - f.size * .42;
  const y0 = o.middle ? y + (maxH - h) / 2 : y;
  f.lines.forEach((l, i) => text(ctx, l, o.align === 'center' ? x + maxW / 2 : x, y0 + i * lh, f.size, color, o));
  return h;
}

// ---- ink ----
const N = 256, noise = (() => {
  const make = cell => {
    const n = Math.ceil(N / cell), grid = Array.from({ length: n * n }, (_, i) => hash(i * 7 + cell * 131)), out = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const gx = x / cell, gy = y / cell, x0 = gx | 0, y0 = gy | 0, fx = gx - x0, fy = gy - y0, a = (i, j) => grid[(j % n) * n + i % n];
      out[y * N + x] = (a(x0, y0) * (1 - fx) + a(x0 + 1, y0) * fx) * (1 - fy) + (a(x0, y0 + 1) * (1 - fx) + a(x0 + 1, y0 + 1) * fx) * fy;
    } return out;
  };
  return { big: make(32), mid: make(8), fine: make(2) };
})();
// Rubber squeezes ink to its rim: dark edge, thin middle, pinholes where it never touched.
function press(c, color, seed, wear) {
  const g = c.getContext('2d'), w = c.width, h = c.height, small = canvas(w / 7, h / 7), soft = canvas(w, h);
  small.getContext('2d').drawImage(c, 0, 0, small.width, small.height);
  soft.getContext('2d').drawImage(small, 0, 0, w, h);
  const a = g.getImageData(0, 0, w, h), b = soft.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data, d = a.data;
  const rgb = [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16)), ox = seed * 37 % N, oy = seed * 71 % N, st = 1 / Math.max(1, DPR * .75);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4; if (!d[i + 3]) continue;
    const n = (((y * st + oy) | 0) % N) * N + ((x * st + ox) | 0) % N, deep = Math.max(0, Math.min(1, (b[i + 3] / 255 - .62) / .38));
    let k = 1 - deep * .2 * wear + (noise.big[n] - .5) * .34 * wear + (noise.mid[n] - .5) * .16 * wear;
    if (noise.fine[n] < (.1 + deep * .09) * wear) k *= .25;
    d[i] = rgb[0]; d[i + 1] = rgb[1]; d[i + 2] = rgb[2]; d[i + 3] *= Math.max(0, Math.min(1, k));
  }
  g.putImageData(a, 0, 0); return c;
}
// draw(g) paints any opaque shape in a w x h box; the result is that shape as a stamp impression.
export function stamp(key, w, h, color, draw, wear = 1) {
  return keep(`s|${key}|${Math.round(w)}|${Math.round(h)}|${color}`, () => {
    const c = canvas(w * DPR, h * DPR), g = c.getContext('2d', { willReadFrequently: true });
    g.scale(DPR, DPR); g.fillStyle = g.strokeStyle = '#000'; draw(g, w, h);
    let seed = 0; for (const ch of key) seed = (seed * 31 + ch.charCodeAt(0)) % 997;
    return press(c, color, seed + 1, wear);
  }, stamps);
}
export function wordStamp(word, size, color) {
  const w = measure(word, size) + size * 1.3, h = size * 1.95;
  const c = stamp('w' + word, w, h, color, g => {
    g.lineWidth = size * .15; g.beginPath(); g.moveTo(size * .12, size * .2); g.lineTo(w - size * .2, size * .1); g.lineTo(w - size * .1, h - size * .18); g.lineTo(size * .18, h - size * .1); g.closePath(); g.stroke();
    g.translate(size * .62, size * .48); strokeText(g, up(word), size, 1.35);
  });
  return { c, w, h };
}
// Text as a DOM node, for menus. Screen readers get the real words.
export function label(s, size, color = C.ink, { maxW = 1e9, weight, align = 'left' } = {}) {
  const f = fit(s, size, maxW - size * .6), lh = f.size * 1.42, w = Math.max(...f.lines.map(l => measure(l, f.size))) + f.size * .6, h = f.lines.length * lh + f.size * .2;
  const c = canvas(w * DPR, h * DPR), g = c.getContext('2d'); g.scale(DPR, DPR);
  f.lines.forEach((l, i) => text(g, l, align === 'center' ? w / 2 : f.size * .3, f.size * .3 + i * lh, f.size, color, { weight, align }));
  c.style.width = w + 'px'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', s); return c;
}
// Big words on menus, stamped one letter at a time. The delays only matter while the menu is arriving.
export function title(s, size, o = {}) {
  if (o.maxW) size = Math.min(size, o.maxW / (measure(s, 1) + .4));
  const box = document.createElement('div'); box.className = 'title'; box.setAttribute('role', 'img'); box.setAttribute('aria-label', s); box.style.cssText = `height:${size * 1.5}px;padding:${size * .24}px 0 0 ${size * .12}px`; let i = 0;
  for (const word of up(s).split(' ')) { const w = document.createElement('span'); w.style.marginRight = (G[' '][0] + GAP) * size / 6 + 'px'; for (const ch of word) { const t = textSprite(ch, size, C.ink, o.weight), c = canvas(t.c.width, t.c.height); c.getContext('2d').drawImage(t.c, 0, 0); c.style.cssText = `width:${t.w}px;margin:${-t.pad}px ${GAP * size / 6 - t.pad}px 0 ${-t.pad}px;--i:${i++}`; w.append(c); } box.append(w); }
  return box;
}
export { hash };
