// Shapes for the stamps, each cut in a 100 x 100 block. f = raised rubber, c = carved away.
import { stamp, SVC_INK, hash } from './ink.js';

function tool(g) {
  const P = s => new Path2D(s);
  const cut = fn => { g.save(); g.globalCompositeOperation = 'destination-out'; fn(); g.restore(); };
  const el = (x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); };
  g.lineCap = 'round'; g.lineJoin = 'round';
  return {
    g, f: s => g.fill(P(s)), c: s => cut(() => g.fill(P(s))), l: (s, w) => { g.lineWidth = w; g.stroke(P(s)); },
    cl: (s, w) => cut(() => { g.lineWidth = w; g.stroke(P(s)); }), e: el, ce: (...a) => cut(() => el(...a)),
  };
}
export const ART = {
  police(t) { t.f('M50 4L62 14L90 15C93 54 80 82 50 97C20 82 8 54 10 16L38 14Z'); t.c('M50 25L57 42L76 43L61 54L67 73L50 62L33 73L39 55L24 43L43 42Z'); },
  fire(t) { t.f('M53 2C61 28 88 40 85 67C83 87 69 97 50 97C29 97 14 85 16 63C18 47 31 41 32 23C41 30 45 38 44 47C53 37 56 20 53 2Z'); t.c('M51 55C56 66 66 69 64 79C62 88 56 91 49 90C40 90 34 84 36 75C38 69 43 69 44 63C47 65 48 67 48 70C51 66 52 60 51 55Z'); },
  medic(t) { t.f('M35 7L66 6L65 35L94 36L93 66L65 65L66 94L34 93L35 65L6 66L7 35L36 36Z'); t.cl('M14 51L34 51L42 34L54 69L62 50L86 50', 6); },
  tow(t) { t.l('M50 8L50 36C50 47 75 48 75 68C75 84 63 91 49 91C34 91 25 81 25 69', 15); t.f('M8 76L26 50L43 75Z'); t.e(50, 12, 16, 11); t.ce(50, 12, 6, 4); },
  critter(t) { t.e(50, 68, 27, 23); t.e(17, 45, 11, 15, -.4); t.e(38, 24, 11, 16, -.1); t.e(63, 24, 11, 16, .1); t.e(84, 46, 11, 15, .4); },
  phone(t) { t.f('M12 92L21 56C32 47 68 47 79 56L89 92Z'); t.f('M4 44C2 14 98 13 96 44L95 55L71 54L71 43C60 37 41 37 30 43L29 55L5 54Z'); t.ce(50, 71, 16, 13); t.e(50, 71, 7, 6); t.cl('M22 84L26 84M74 84L78 84', 5); },
  mug(t) { t.f('M14 36L72 35L68 92C56 97 32 97 20 93Z'); t.l('M71 47C93 43 93 78 68 76', 9); t.l('M30 27C24 18 37 15 31 5M50 27C44 18 57 15 51 5', 6); t.ce(43, 64, 13, 12); t.e(43, 64, 6, 5); },
  raccoon(t) {
    t.f('M9 11C22 8 33 14 37 21C46 18 55 18 64 21C68 13 79 8 92 12C95 26 91 37 86 43C90 60 72 90 50 93C28 90 10 60 14 43C8 36 6 24 9 11Z');
    t.c('M17 45C28 37 41 41 47 51C42 63 27 68 18 62Z'); t.c('M83 45C72 37 59 41 53 51C58 63 73 68 82 62Z');
    t.e(34, 53, 7, 7); t.e(67, 53, 7, 7); t.ce(36, 51, 2.5, 2.5); t.ce(69, 51, 2.5, 2.5);
    t.c('M38 75C45 69 56 69 63 75C58 85 43 85 38 75Z'); t.e(50, 75, 6, 4.5); t.cl('M16 18L27 27M85 18L74 27', 5);
  },
  shrimp(t) {
    t.l('M67 24C34 14 14 36 21 59C27 79 51 85 66 74', 27); t.f('M60 62L88 54L81 73L95 85L68 92Z');
    t.cl('M44 13L47 37M25 24L39 43M11 48L34 54M18 76L37 63M40 90L46 70', 4.5); t.ce(70, 23, 4.5, 4.5); t.l('M78 20C90 12 92 8 97 5M79 26C90 24 95 25 98 28', 4); t.l('M48 46L52 56M58 43L63 52', 5);
  },
  wash(t) { t.f('M4 30L95 27L96 95L78 95L77 48L23 49L24 95L5 95Z'); t.f('M15 26L22 9L79 8L86 24Z'); t.cl('M30 17L70 17', 6); t.l('M36 58L36 93M29 62L43 66M29 71L43 75M29 80L43 84M64 58L64 93M57 62L71 66M57 71L71 75M57 80L71 84', 5); t.cl('M14 60L14 70M86 60L86 70', 5); },
  carts(t) { t.l('M3 14L17 15L34 70L82 69', 8); t.f('M20 25L96 23L85 60L31 62Z'); t.cl('M39 24L44 61M55 24L57 61M73 24L70 61M24 38L92 36M28 50L88 48', 4.5); t.e(40, 85, 9, 9); t.e(77, 84, 9, 9); t.ce(40, 85, 3, 3); t.ce(77, 84, 3, 3); },
  tower(t) { t.f('M50 2L84 20C92 33 90 50 81 58L19 58C9 48 9 32 16 20Z'); t.l('M26 59L16 96M74 59L84 96M50 59L50 96M22 78L78 78', 6.5); t.ce(37, 30, 4.5, 6); t.ce(63, 30, 4.5, 6); t.cl('M29 42C39 53 61 53 71 42', 5); },
  horse(t) { t.f('M9 17L27 3L34 12C44 22 45 33 46 36L72 34C83 34 87 43 85 58L80 79L70 78L70 59L42 60L36 79L26 78L28 48C27 40 24 34 22 31L12 33Z'); t.l('M84 40C95 45 92 58 95 63', 6); t.l('M7 80C28 97 72 97 94 78', 8); t.ce(24, 18, 3, 3); t.c('M48 35L67 33L65 48L51 49Z'); },
  gorilla(t) { t.f('M33 22C34 2 66 2 67 22L72 31L81 9L96 12L88 47L76 56L75 73L81 96L59 96L54 76L46 76L40 96L19 96L26 73L25 56L12 47L4 13L19 9L28 31Z'); t.c('M40 19C45 13 55 13 60 19L59 30C54 34 46 34 41 30Z'); t.e(45, 21, 2.6, 2.6); t.e(55, 21, 2.6, 2.6); t.l('M45 28L55 28', 2.5); t.cl('M37 48C42 53 46 53 50 48C54 53 58 53 63 48', 4.5); },
  bus(t) { t.f('M21 17L95 13L96 24L21 27Z'); t.l('M29 26L29 94M90 24L91 94', 7); t.f('M38 66L83 65L83 74L38 75Z'); t.l('M44 75L44 92M77 74L77 92', 5); t.e(11, 18, 11, 12); t.l('M11 28L11 95', 5); t.cl('M6 18L16 18', 4.5); t.l('M41 40L78 38M41 50L69 49', 4); },
  bins(t) { t.f('M8 38L92 35L86 88L15 89Z'); t.f('M4 34L44 12L50 20L49 33Z'); t.f('M53 30L94 24L96 33L53 35Z'); t.cl('M30 47L32 80M50 46L50 80M70 46L68 79', 5); t.e(25, 93, 7, 6); t.e(76, 93, 7, 6); t.l('M60 20C56 14 64 12 60 5M74 18C70 12 78 10 74 3', 4); },
  flame(t) { t.f('M47 1C50 22 73 30 79 50C83 43 83 38 81 32C95 48 98 64 91 79C84 93 68 99 50 99C29 99 12 91 8 74C4 58 12 46 22 33C22 41 24 46 28 49C29 30 45 22 47 1Z'); },
  check(t) { t.l('M14 54L40 82L88 16', 17); },
};
// The phone in two pieces, so the handset can jump off its cradle.
ART.cradle = t => { t.f('M12 92L21 56C32 47 68 47 79 56L89 92Z'); t.ce(50, 71, 16, 13); t.e(50, 71, 7, 6); t.cl('M22 84L26 84M74 84L78 84', 5); };
ART.handset = t => { t.f('M4 44C2 14 98 13 96 44L95 55L71 54L71 43C60 37 41 37 30 43L29 55L5 54Z'); };
ART.wheel = t => { t.e(50, 50, 47, 46); t.ce(50, 50, 15, 15); t.cl('M50 12L50 24M50 76L50 88M12 50L24 50M76 50L88 50', 7); };
// A truck seen from the side, 1.7 times as wide as it is tall, its sign carved out of the box.
const ROOF = { police: t => t.f('M117 25L136 24L136 32L117 33Z'), fire: t => { t.f('M117 25L136 24L136 32L117 33Z'); t.l('M6 8L100 5M22 3L22 13M44 3L44 12M66 2L66 12M86 1L86 11', 4); }, medic: t => t.f('M117 25L136 24L136 32L117 33Z'), tow: t => t.l('M58 18L13 5L12 22C12 29 22 29 22 23', 7), critter: t => { t.e(36, 13, 10, 11, -.2); t.e(72, 12, 10, 11, .2); } };
export function truck(ctx, svc, x, y, h, spin = 0, bob = 0) {
  const w = h * 1.7, s = stamp('truck' + svc, w, h, SVC_INK[svc], g => {
    g.scale(h / 100, h / 100); const t = tool(g); t.f('M4 18L104 15L105 78L5 79Z'); t.f('M109 34L138 33L160 56L161 78L109 78Z'); t.c('M116 41L135 40L149 56L116 57Z'); ROOF[svc](t); t.ce(34, 82, 17, 17); t.ce(132, 82, 17, 17);
    const ic = document.createElement('canvas'); ic.width = ic.height = 200; const ig = ic.getContext('2d'); ig.scale(2, 2); ART[svc](tool(ig)); g.save(); g.globalCompositeOperation = 'destination-out'; g.drawImage(ic, 44, 20, 44, 44); g.restore();
  }, .6), k = h / 100;
  ctx.save(); ctx.translate(x - w / 2, y - h / 2); ctx.save(); ctx.translate(0, bob); ctx.fillStyle = '#f1f6fb'; ctx.fillRect(7 * k, 20 * k, 95 * k, 48 * k); ctx.fillRect(112 * k, 38 * k, 34 * k, 26 * k); ctx.drawImage(s, 0, 0, w, h); ctx.restore();
  for (const cx of [34, 132]) icon(ctx, 'wheel', cx * k, 83 * k, 28 * k, '#2a1030', spin); ctx.restore();
}
export function sprite(name, size, color) { return stamp(name, size, size, color, g => { g.scale(size / 100, size / 100); ART[name](tool(g)); }); }
export function icon(ctx, name, cx, cy, size, color, rot = 0) {
  const s = sprite(name, size, color);
  if (!rot) return ctx.drawImage(s, cx - size / 2, cy - size / 2, size, size);
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot); ctx.drawImage(s, -size / 2, -size / 2, size, size); ctx.restore();
}
// A truck key: a solid fob in the service's ink, its sign carved out, on a steel key.
export function keyArt(ctx, svc, cx, cy, size, rot = 0) {
  const w = size * .74, s = stamp('key' + svc, w, size, SVC_INK[svc], g => {
    g.scale(size / 100, size / 100); const t = tool(g);
    t.f('M8 4L67 2L72 12L70 60L58 69L14 68L3 58L2 13Z'); t.l('M37 66L37 94M38 80L50 80M38 92L53 92', 9);
    g.save(); g.globalCompositeOperation = 'destination-out'; g.translate(12, 11); g.scale(.5, .5);
    const ic = document.createElement('canvas'); ic.width = ic.height = 200; const ig = ic.getContext('2d'); ig.scale(2, 2); ART[svc](tool(ig)); g.drawImage(ic, 0, 0, 100, 100); g.restore();
  }, .7);
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot);
  ctx.fillStyle = '#f1f6fb'; ctx.fillRect(-w * .4, -size * .43, w * .78, size * .56);
  ctx.drawImage(s, -w / 2, -size / 2, w, size); ctx.restore();
}
// Slightly wrong rectangle, always the same wrongness for the same id.
export function slab(ctx, x, y, w, h, id = 1, j = 2.5) {
  const n = typeof id === 'number' ? id : [...id].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7), r = i => (hash(n * 13 + i) - .5) * 2 * j;
  ctx.beginPath(); ctx.moveTo(x + r(1), y + r(2)); ctx.lineTo(x + w + r(3), y + r(4)); ctx.lineTo(x + w + r(5), y + h + r(6)); ctx.lineTo(x + r(7), y + h + r(8)); ctx.closePath();
}
