// Draws the painted square: layered pictures on one canvas with a fixed camera. Positions are in the painting's own pixels. No game rules in here.
import { PITCHES } from "./core/square.js";
export const $ = id => document.getElementById(id), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, wait = ms => new Promise(r => setTimeout(r, ms));
const cv = $("c"), g = cv.getContext("2d"), info = await (await fetch("art/info.json")).json();
// Where each stall touches the ground, as parts of its picture: left, front, right, back. Shadows and landing spots come from these.
const FEET = { ice: [[.12, .87], [.3, .99], [.95, .87], [.78, .77]], fish: [[.08, .85], [.24, .99], [.99, .84], [.85, .72]], veg: [[.05, .82], [.72, .98], [.95, .82], [.3, .68]], coffee: [[.05, .8], [.68, .99], [.9, .85], [.3, .68]], pizza: [[.02, .74], [.74, .97], [.97, .84], [.2, .62]], bread: [[.05, .9], [.8, .99], [.95, .86], [.18, .77]], flower: [[.04, .82], [.32, .99], [.96, .85], [.7, .71]], cheese: [[.05, .82], [.68, .99], [.95, .85], [.3, .69]] };
const WIDE = { ice: 200, fish: 232, veg: 226, coffee: 206, pizza: 372, bread: 226, flower: 232, cheese: 214 }, SOCKET = { ice: [.93, .74], coffee: [.88, .66] };
const SETS = {
  wide: { w: 1536, h: 1024, bg: "square", k: 1, bias: .62, pitch: { tap: [420, 415], top: [846, 330], gate: [1340, 300], plug: [1160, 500], mid: [716, 562], bl: [420, 806], bm: [748, 822], br: [1076, 776] }, post: [1351, 458], shade: [{ at: h => [mix(1060, 1560, clamp((h - 8) / 4.2)), 770], r: [250, 105] }],
    walk: [["walk1", [-60, 590], [330, 1110]], ["walk2", [1610, 585], [-90, 700]], ["walk3", [566, 1110], [578, 215]]], stand: [[3, 1200, 372]], door: [1720, 560] },
  tall: { w: 1024, h: 1536, bg: "square-tall", k: .9, bias: .5, pitch: { tap: [322, 950], top: [330, 470], gate: [690, 445], plug: [705, 950], mid: [512, 745], bl: [285, 1265], bm: [500, 1130], br: [690, 1300] }, post: [790, 684], shade: [{ at: () => [350, 480], r: [190, 80] }, { at: h => [mix(690, 1190, clamp((h - 8) / 4.2)), 1295], r: [220, 95] }],
    walk: [["walk2", [1040, 592], [60, 580]]], stand: [], door: [1180, 745] },
};
const loadImg = src => new Promise((ok, no) => { const i = new Image; i.onload = () => ok(i); i.onerror = no; i.src = "art/" + src + ".webp"; });
export const V = { hour: 8, stalls: {}, held: null, focus: null, arrows: [], speaker: null, mark: null, cables: {}, hint: null, needs: null, warm: true };
let S, scale = 1, ox = 0, oy = 0, dpr = 1, bg, dust = [], veil = 0; const pic = {}, walks = [], people = [];
export function shoppers(on) { V.crowd = on ? Object.values(V.stalls).flatMap((s, i) => [0, 1].map(n => ({ id: s.id, k: (i * 2 + n) % (pic.stand.length || 1), dx: (n ? 58 : -34) + (i * 37 % 23), dy: 46 + (i * 13 + n * 9) % 16, at: performance.now() + 700 + i * 230 + n * 900 }))) : []; } // customers turn up when the market opens
const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
await Promise.all([...Object.keys(WIDE).map(async id => {
  const i = await loadImg(id), p = 6, c = canvas(i.width + 2 * p, i.height + 2 * p), x = c.getContext("2d");
  for (let a = 0; a < 16; a++) x.drawImage(i, p + Math.cos(a * Math.PI / 8) * p, p + Math.sin(a * Math.PI / 8) * p); x.globalCompositeOperation = "source-in"; x.fillStyle = "#fffaf0"; x.fillRect(0, 0, c.width, c.height);
  const t = canvas(i.width, i.height), y = t.getContext("2d", { willReadFrequently: true }); y.drawImage(i, 0, 0); const d = y.getImageData(0, 0, i.width, i.height), data = new Uint8ClampedArray(d.data);
  for (let n = 0; n < d.data.length; n += 4) { const l = d.data[n] * .3 + d.data[n + 1] * .59 + d.data[n + 2] * .11; for (let c = 0; c < 3; c++) d.data[n + c] = mix(d.data[n + c], l, .8) * .82; } y.putImageData(d, 0, 0);
  pic[id] = { i, glow: c, p, data, shut: t, r: i.height / i.width };
}), ...["walk1", "walk2", "walk3", "stand"].map(async n => { pic[n] = await Promise.all((info[n] || []).map((_, k) => loadImg(`${n}-${k}`))); })]);
const leaves = (() => { let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647, c = canvas(500, 220), x = c.getContext("2d"); x.filter = "blur(1.4px)"; x.fillStyle = "#5f4650"; for (let i = 0; i < 620; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * (.86 + .14 * Math.sin(a * 5)), px = 250 + Math.cos(a) * d * 225, py = 110 + Math.sin(a) * d * 95; x.save(); x.translate(px, py); x.rotate(r() * 3); x.beginPath(); x.ellipse(0, 0, 6 + r() * 11, 4 + r() * 6, 0, 0, 7); x.fill(); x.restore(); } return c; })(); // dappled leaf shade, like the painted one
const depth = y => S === SETS.tall ? mix(.94, 1.08, clamp((y - 500) / 700)) : mix(.93, 1.07, clamp((y - 250) / 650));
const feet = id => { const f = FEET[id]; return { cx: f.reduce((n, p) => n + p[0], 0) / 4, cy: f.reduce((n, p) => n + p[1], 0) / 4 }; };
export function put(id) { const s = V.stalls[id], w = WIDE[id] * S.k * depth(s.y), h = w * pic[id].r, { cx, cy } = feet(id); return { x: s.x - w * cx, y: s.y - s.lift - h * cy, w, h }; } // s.x, s.y = middle of the footprint on the ground
export const pitchAt = p => S.pitch[p], set = () => S, toScreen = (x, y) => [x * scale + ox, y * scale + oy], toWorld = (x, y) => [(x - ox) / scale, (y - oy) / scale];
export async function setup() {
  const next = innerWidth / innerHeight < .8 ? SETS.tall : SETS.wide; dpr = Math.min(2, devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
  if (next !== S) { const b = await loadImg(next.bg); S = next; bg = b; for (const s of Object.values(V.stalls)) if (s.pitch) [s.x, s.y] = S.pitch[s.pitch]; walks.length = people.length = 0; S.walk.forEach(([n, a, b], i) => pic[n]?.length && walks.push({ n, a, b, d: [120, 300, 60][i] })); S.stand.forEach(([k, x, y]) => pic.stand?.[k] && people.push({ k, x, y })); V.arrows = []; }
  scale = Math.max(innerWidth / S.w, innerHeight / S.h); ox = (innerWidth - S.w * scale) / 2; oy = (innerHeight - S.h * scale) * S.bias;
}
export function place(at) { V.stalls = {}; for (const [id, p] of Object.entries(at)) add(id, p); V.cables = {}; for (const id of Object.keys(at)) if (SOCKET[id] && PITCHES[at[id]].plug) V.cables[id] = 1; dust = []; V.arrows = []; V.focus = V.held = V.speaker = V.mark = null; }
export const add = (id, p) => V.stalls[id] = { id, pitch: p, x: S.pitch[p][0], y: S.pitch[p][1], lift: 0, land: 1, shut: 0 };
const sunVec = () => { const k = (V.hour - 7) / 6; return [mix(-1.15, -.16, k), mix(.42, .3, k)]; };
// ---- drawing
function poly(pts) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); }
function hull(p) { p.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const x = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = q => { const h = []; for (const v of q) { while (h.length > 1 && x(h.at(-2), h.at(-1), v) <= 0) h.pop(); h.push(v); } h.pop(); return h; }; return [...half(p), ...half([...p].reverse())]; }
function soft(pts, blur, color) { const far = 9000; g.save(); g.shadowColor = color; g.shadowBlur = blur * scale * dpr; g.shadowOffsetX = far * dpr * scale; g.fillStyle = "#000"; poly(pts.map(([x, y]) => [x - far, y])); g.fill(); g.restore(); }
function shadow(id) {
  const s = V.stalls[id], b = put(id), [dx, dy] = sunVec(), tall = b.h * .62, up = s.lift, f = FEET[id].map(([x, y]) => [b.x + b.w * x, b.y + s.lift + b.h * y]), k = clamp(up / 60);
  soft(hull([...f.map(([x, y]) => [x + dx * up, y + dy * up]), ...f.map(([x, y]) => [x + dx * (up + tall), y + dy * (up + tall)])]), 9 + 12 * k, `rgba(66,42,48,${mix(.42, .3, k)})`);
  if (k < 1) soft(f, 5, `rgba(48,28,30,${.45 * (1 - k)})`);
}
function stall(id) {
  const s = V.stalls[id], b = put(id), p = pic[id], q = s.land < 1 && !calm ? Math.sin(s.land * Math.PI * 2.5) * (1 - s.land) ** 2 * .075 : 0, shake = s.shake > 0 && !calm ? Math.sin(performance.now() / 24) * 2.4 * s.shake : 0;
  g.save(); g.translate(b.x + b.w / 2 + shake, b.y + b.h); g.scale(1 + q * .6, 1 - q); g.translate(-b.w / 2, -b.h);
  const gl = Math.max(clamp(s.lift / 26), s.pick || 0); if (gl > 0) { const k = b.w / p.i.width, e = p.p * k; g.globalAlpha = gl; g.drawImage(p.glow, -e, -e, p.glow.width * k, p.glow.height * k); g.globalAlpha = 1; }
  g.drawImage(p.i, 0, 0, b.w, b.h); if (s.shut > 0) { g.globalAlpha = s.shut; g.drawImage(p.shut, 0, 0, b.w, b.h); g.globalAlpha = 1; }
  if (s.lift > 5) { g.strokeStyle = `rgba(255,252,244,${clamp(s.lift / 26) * .95})`; g.lineWidth = 5; g.lineCap = "round"; for (const [x, y] of [[.2, 1.05], [.29, 1.08], [.82, .98], [.89, .95]]) { g.beginPath(); g.moveTo(b.w * x, b.h * y); g.lineTo(b.w * x - 7, b.h * y + 24); g.stroke(); } }
  g.restore();
}
const ICON = { plug() { g.beginPath(); g.moveTo(-6, -14); g.lineTo(-6, -5); g.moveTo(6, -14); g.lineTo(6, -5); g.moveTo(0, 8); g.lineTo(0, 15); g.stroke(); g.beginPath(); g.moveTo(-11, -5); g.lineTo(11, -5); g.lineTo(11, 1); g.arc(0, 1, 11, 0, Math.PI); g.closePath(); g.fill(); }, tap() { g.beginPath(); g.moveTo(0, -15); g.bezierCurveTo(4, -6, 11, 0, 11, 6); g.arc(0, 6, 11, 0, Math.PI); g.bezierCurveTo(-11, 0, -4, -6, 0, -15); g.fill(); }, shade() { g.beginPath(); g.arc(-7, -3, 8, 0, 7); g.arc(7, -3, 8, 0, 7); g.arc(0, -10, 8, 0, 7); g.fill(); g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 15); g.stroke(); }, wide() { g.beginPath(); g.moveTo(-19, 0); g.lineTo(19, 0); g.moveTo(-12, -8); g.lineTo(-20, 0); g.lineTo(-12, 8); g.moveTo(12, -8); g.lineTo(20, 0); g.lineTo(12, 8); g.stroke(); } };
function dashed(p, hot, good) { // chalk outline, with small signs for what the spot has
  const [x, y] = S.pitch[p], q = PITCHES[p], k = S.k * depth(y) * 1.34, w = q.wide ? 1.5 : 1; g.save(); g.translate(x, y); g.scale(k, k); g.globalAlpha = good ? 1 : .55;
  poly([[-91, 10], [-33, -32], [84, -12], [46, 36]].map(([a, b]) => [a * w, b * w])); if (hot || good) { g.fillStyle = hot ? "rgba(255,250,235,.62)" : "rgba(255,250,235,.26)"; g.fill(); } g.strokeStyle = "#fffaf0"; g.lineWidth = hot ? 7 : 5; g.lineCap = "round"; g.setLineDash([19, 13]); g.stroke(); g.restore();
}
function signs(p, good) { const [x, y] = S.pitch[p], q = PITCHES[p], has = ["plug", "tap", "shade", "wide"].filter(n => n === "shade" ? q.sun >= 13 : q[n]); if (!has.length) return; g.save(); g.translate(x, y + 62 * S.k); g.globalAlpha = good ? 1 : .7; has.forEach((n, i) => { g.save(); g.translate((i - (has.length - 1) / 2) * 50, 0); g.fillStyle = good ? "#14233f" : "#6b6a72"; g.beginPath(); g.arc(0, 0, 23, 0, 7); g.fill(); g.fillStyle = g.strokeStyle = "#fffaf0"; g.lineWidth = 4; g.lineCap = g.lineJoin = "round"; g.scale(.82, .82); ICON[n](); g.restore(); }); g.restore(); }
export function arc(a, b) { const P = Object.values(S.pitch), cx = P.reduce((n, p) => n + p[0], 0) / P.length, cy = P.reduce((n, p) => n + p[1], 0) / P.length, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, l = Math.hypot(mx - cx, my - cy) || 1, w = Math.hypot(a[0] - b[0], a[1] - b[1]) * .27, side = Math.sign((b[0] - a[0]) * (my - cy) - (b[1] - a[1]) * (mx - cx)) || 1, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return l < 60 ? [a, [mx + (b[1] - a[1]) / L * w * side, my - (b[0] - a[0]) / L * w * side], b] : [a, [mx + (mx - cx) / l * w, my + (my - cy) / l * w], b]; }
export const swing = (a, b, two) => { if (!two) return arc(a, b); const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = L * .26; return [a, [(a[0] + b[0]) / 2 + (b[1] - a[1]) / L * w, (a[1] + b[1]) / 2 - (b[0] - a[0]) / L * w], b]; }; // two stalls trading places pass each other on opposite sides
const on = ([a, c, b], t) => [0, 1].map(i => (1 - t) ** 2 * a[i] + 2 * t * (1 - t) * c[i] + t * t * b[i]);
function chalk({ q, k, fade }) { if (k <= 0 || fade <= 0) return; g.save(); g.globalAlpha = fade; g.fillStyle = "#fffcf5"; const e = .22 + .5 * k, n = 34, L = [], R = []; for (let i = 0; i <= n; i++) { const t = mix(.22, e, i / n), p = on(q, t), o = on(q, t + .01), a = Math.atan2(o[1] - p[1], o[0] - p[0]), w = (6 + Math.sin(i * .9) * .35) * mix(.7, 1.05, i / n); L.push([p[0] - Math.sin(a) * w, p[1] + Math.cos(a) * w]); R.unshift([p[0] + Math.sin(a) * w, p[1] - Math.cos(a) * w]); } poly([...L, ...R]); g.fill(); g.lineJoin = "round"; g.lineWidth = 2; g.strokeStyle = "#fffcf5"; g.stroke(); const p = on(q, e), o = on(q, e + .02), a = Math.atan2(o[1] - p[1], o[0] - p[0]); g.translate(...p); g.rotate(a); g.lineWidth = 6; poly([[-4, -23], [36, 0], [-4, 23], [4, 0]]); g.fill(); g.stroke(); g.restore(); }
function figure(img, x, y, h, a = 1) { if (a <= 0) return; const w = h * img.width / img.height, [dx, dy] = sunVec(); soft(hull([[x - w * .24, y - 3], [x + w * .24, y - 3], [x, y + 3], [x + dx * h * .75 - 7, y + dy * h * .75], [x + dx * h * .75 + 7, y + dy * h * .75 + 4]]), 4, `rgba(66,42,48,${.36 * a})`); g.save(); g.globalAlpha = a; g.translate(x, y); g.drawImage(img, -w / 2, -h, w, h); g.restore(); }
const tallness = y => 112 * S.k * depth(y) * mix(.84, 1.06, clamp((y - 250) / (S.h * .65)));
function wire(id, k) { const s = V.stalls[id]; if (!s || k <= 0) return; const b = put(id), a = S.post, e = [b.x + b.w * SOCKET[id][0], b.y + b.h * SOCKET[id][1]], end = [mix(a[0], e[0], k), mix(a[1], e[1], k)]; g.save(); g.lineCap = "round"; for (const [c, w, o] of [["rgba(66,42,48,.3)", 7, 7], ["#191919", 5.5, 0]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(a[0], a[1] + o); g.bezierCurveTo(a[0] - 34, a[1] + 74 + o, end[0] + 44, end[1] + 66 + o, end[0], end[1] + o); g.stroke(); } g.restore(); }
function flag(id, t) { const b = put(id), y = b.y - 20 + (calm ? 0 : Math.sin(t / 260) * 5), x = b.x + b.w * .5; g.save(); g.translate(x, y); g.shadowColor = "rgba(59,36,20,.4)"; g.shadowBlur = 6 * scale * dpr; g.shadowOffsetY = 3 * scale * dpr; g.fillStyle = "#d8323c"; g.beginPath(); g.arc(0, 0, 21, 0, 7); g.fill(); g.shadowColor = "transparent"; g.fillStyle = "#fffaf0"; g.beginPath(); g.roundRect(-3.5, -13, 7, 16, 3); g.fill(); g.beginPath(); g.arc(0, 9, 4, 0, 7); g.fill(); g.restore(); }
let last = performance.now(), fps = 60;
export function frame(t) {
  requestAnimationFrame(frame); if (!S || !bg) return; const dt = Math.min(.05, (t - last) / 1000); fps = mix(fps, 1000 / Math.max(1, t - last), .05); last = t;
  g.setTransform(dpr * scale, 0, 0, dpr * scale, ox * dpr, oy * dpr); g.drawImage(bg, 0, 0, S.w, S.h);
  g.save(); g.globalCompositeOperation = "multiply"; g.globalAlpha = .62; for (const s of S.shade) { const [x, y] = s.at(V.hour), [w, h] = s.r; g.drawImage(leaves, x - w, y - h, 2 * w, 2 * h); } g.restore();
  const warm = clamp((11 - V.hour) / 4); if (warm) { g.fillStyle = `rgba(255,190,110,${warm * .13})`; g.fillRect(0, 0, S.w, S.h); }
  if (V.held) for (const p of Object.keys(S.pitch)) dashed(p, V.held.near === p, V.fits?.(V.held.id, p)); else if (V.arrows.length) for (const a of V.arrows) dashed(a.to, false, true);
  if (V.hint && !V.held) dashed(V.hint[1], false, true);
  V.arrows.forEach(chalk);
  const speed = calm ? 0 : V.rush ? 110 : 44;
  for (const w of walks) { const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]); w.d += speed * dt * depth(w.a[1]); if (w.d > L + 260) w.d = 0; }
  const list = [...Object.keys(V.stalls).map(id => ({ y: V.stalls[id].y + (V.stalls[id].lift > 3 ? 400 : 0), id })), ...people.map(p => ({ y: p.y, p })), ...(V.crowd || []).filter(c => pic.stand[c.k] && V.stalls[c.id]).map(c => ({ y: V.stalls[c.id].y + c.dy * S.k, c, a: clamp((t - c.at) / 500) })), ...walks.map(w => { const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), k = w.d / L; return { y: mix(w.a[1], w.b[1], k), x: mix(w.a[0], w.b[0], k), w, k }; }).filter(o => o.k <= 1)].sort((a, b) => a.y - b.y), focus = V.focus;
  for (const o of list) if (o.id) shadow(o.id);
  veil = mix(veil, focus ? 1 : 0, 1 - Math.exp(-dt * 6));
  const pen = o => { if (o.id) stall(o.id); else if (o.c) figure(pic.stand[o.c.k], V.stalls[o.c.id].x + o.c.dx * S.k, o.y + (1 - o.a) * 14, tallness(o.y), o.a); else if (o.p) figure(pic.stand[o.p.k], o.p.x, o.p.y, tallness(o.y)); else { const f = pic[o.w.n], h = tallness(o.y); figure(f[Math.floor(o.w.d / (h * .13)) % f.length], o.x, o.y, h, clamp(o.k * 14) * clamp((1 - o.k) * 14)); } };
  for (const o of list) if (!focus?.includes(o.id)) pen(o);
  if (veil > .01) { g.fillStyle = `rgba(247,222,186,${veil * .13})`; g.fillRect(0, 0, S.w, S.h); V.arrows.forEach(chalk); } // a light warm haze: the talkers stand out, the square stays rich
  if (focus) for (const o of list) if (focus.includes(o.id)) pen(o);
  for (const [id, k] of Object.entries(V.cables)) wire(id, k);
  if (V.held) for (const p of Object.keys(S.pitch)) signs(p, V.fits?.(V.held.id, p)); else if (V.hint) signs(V.hint[1], true);
  dust = dust.filter(d => (d.t += dt * 1.7) < 1); for (const d of dust) { g.fillStyle = `rgba(245,232,214,${.6 * (1 - d.t)})`; const r = d.r * (.4 + d.t), e = 1 - (1 - d.t) ** 2; g.beginPath(); g.ellipse(d.x + d.vx * e, d.y + d.vy * e - 10 * d.t, r, r * .62, 0, 0, 7); g.fill(); }
  for (const s of Object.values(V.stalls)) { s.land = Math.min(1, s.land + dt * 1.9); s.shake = Math.max(0, (s.shake || 0) - dt * 1.3); }
  if (V.mark && !V.focus && V.stalls[V.mark] && V.held?.id !== V.mark) flag(V.mark, t); if (V.speaker) bubble(); hand(t);
}
export function bubble() { const s = V.speaker; if (!s || !V.stalls[s]) return; const b = put(s), e = $("bubble"), [x, y] = toScreen(b.x + b.w * .5, b.y + b.h * .06), w = e.offsetWidth, h = e.offsetHeight, l = clamp(x - w * .5, 10, innerWidth - w - 10); e.style.translate = `${l}px ${Math.max(10, y - h - 12)}px`; e.style.setProperty("--tail", clamp(x - l, 40, w - 40) + "px"); }
let hintAt = 0; export const hintFrom = ms => hintAt = performance.now() + ms;
function hand(t) { const e = $("hand"), on = V.hint && !V.held && !V.focus && t > hintAt; if (!on) { e.style.opacity = 0; return; } const a = S.pitch[V.stalls[V.hint[0]].pitch], b = S.pitch[V.hint[1]], k = calm ? .6 : ((t - hintAt) / 2600) % 1, m = clamp((k - .2) / .55), u = m * m * (3 - 2 * m), [x, y] = toScreen(mix(a[0] + 30, b[0] - 20, u), mix(a[1] - 40, b[1] - 20, u)); e.style.translate = `${x}px ${y}px`; e.style.opacity = k > .85 ? (1 - k) / .15 : clamp(k * 8); }
// ---- moving things
export const tween = (ms, fn) => new Promise(r => { const a = performance.now(), end = setTimeout(() => { fn(1); done = true; r(); }, ms + 400); let done = false; const f = () => { if (done) return; const k = clamp((performance.now() - a) / ms); fn(k); if (k < 1) requestAnimationFrame(f); else { done = true; clearTimeout(end); r(); } }; f(); });
let audio, quiet = false; export const hush = v => quiet = v;
export const thud = (f = 74, v = .4, len = .22) => { if (quiet) return; try { audio ||= new AudioContext; const o = audio.createOscillator(), a = audio.createGain(), n = audio.currentTime; o.frequency.setValueAtTime(f * 1.7, n); o.frequency.exponentialRampToValueAtTime(f, n + .06); a.gain.setValueAtTime(v, n); a.gain.exponentialRampToValueAtTime(.001, n + len); o.connect(a).connect(audio.destination); o.start(); o.stop(n + len); } catch {} };
export function touch(id) { const s = V.stalls[id], b = put(id); s.lift = 0; s.land = 0; thud(id === "pizza" ? 52 : 74, id === "pizza" ? .55 : .4); for (let i = 0; i < (id === "pizza" ? 26 : 14); i++) { const f = FEET[id][i % 4], a = Math.random() * 6.3; dust.push({ x: b.x + b.w * f[0], y: b.y + b.h * f[1], vx: Math.cos(a) * 34, vy: Math.sin(a) * 14, r: 9 + Math.random() * 11, t: Math.random() * .15 }); } }
export async function travel(id, p, delay = 0, two = false) { const s = V.stalls[id], q = swing([s.x, s.y], S.pitch[p], two), l0 = s.lift; await wait(delay); await tween(calm ? 200 : 260, k => s.lift = mix(l0, 62, k * (2 - k))); await tween(calm ? 250 : 900, k => { [s.x, s.y] = on(q, k * k * (3 - 2 * k)); }); s.pitch = p; [s.x, s.y] = S.pitch[p]; await tween(150, k => s.lift = 62 * (1 - k * k)); touch(id); }
export async function home(id) { const s = V.stalls[id], a = [s.x, s.y], b = S.pitch[s.pitch]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < 1 && s.lift < 1) return; await tween(280, k => { const u = 1 - (1 - k) ** 3; s.x = mix(a[0], b[0], u); s.y = mix(a[1], b[1], u); }); const l = s.lift; await tween(120, k => s.lift = l * (1 - k * k)); touch(id); }
export async function driveIn(id, p) { const s = add(id, p), to = S.pitch[p]; [s.x, s.y] = S.door; s.lift = 40; await tween(calm ? 300 : 1300, k => { const u = 1 - (1 - k) ** 2.4; s.x = mix(S.door[0], to[0], u); s.y = mix(S.door[1], to[1], u); }); await tween(150, k => s.lift = 40 * (1 - k * k)); touch(id); }
export async function plugIn(id, k = 1) { if (!SOCKET[id]) return; const a = V.cables[id] || 0; if (a === k) return; await tween(k ? 420 : 200, u => V.cables[id] = mix(a, k, u)); if (k) thud(420, .12, .1); }
export const hasCable = id => !!SOCKET[id];
export function hit(x, y) { return Object.values(V.stalls).sort((a, b) => b.y - a.y).find(s => { const b = put(s.id), i = pic[s.id].i, u = Math.floor((x - b.x) / b.w * i.width), v = Math.floor((y - b.y) / b.h * i.height); return u >= 0 && v >= 0 && u < i.width && v < i.height && (pic[s.id].data[(v * i.width + u) * 4 + 3] > 40 || (y > b.y && u > i.width * .15 && u < i.width * .85)); }); }
export function follow(at) { const h = V.held, s = V.stalls[h.id], c = feet(h.id); for (let i = 0; i < 6; i++) { const b = put(h.id); s.x = at[0] + b.w * (c.cx - h.fx); s.y = at[1] + b.h * (c.cy - h.fy) + s.lift; } /* the point you grabbed stays under the pointer, also as the stall grows nearer */ h.near = Object.entries(S.pitch).map(([p, q]) => [p, Math.hypot(q[0] - s.x, (q[1] - s.y) * 1.4)]).sort((a, b) => a[1] - b[1]).filter(q => q[1] < 125 * S.k)[0]?.[0] || null; }
export const setHour = h => { V.hour = clamp(h, 7, 13); $("track").style.setProperty("--at", (V.hour - 7) / 6 * 100 + "%"); $("sun").setAttribute("aria-valuenow", V.hour.toFixed(1)); $("sun").setAttribute("aria-valuetext", `${Math.floor(V.hour)}:${String(Math.floor(V.hour % 1 * 60)).padStart(2, "0")}`); };
export const speed = () => fps;
