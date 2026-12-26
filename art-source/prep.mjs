// Turns the painted pictures in art/raw into the page's layers: cuts the flat background away, cleans the edge, trims, shrinks, saves WebP.
import { execFileSync as run } from "node:child_process"; import { writeFileSync, existsSync, mkdirSync } from "node:fs";
const raw = "art/raw/", out = "site/art/", KEY = { g: [0, 255, 0], m: [255, 0, 255] }, info = {}; mkdirSync(out, { recursive: true });
const load = f => { const [w, h] = run("magick", ["identify", "-format", "%w %h", f]).toString().split(" ").map(Number); return { w, h, d: run("magick", [f, "-depth", "8", "rgb:-"], { maxBuffer: 1e9 }) }; };
function cut({ w, h, d }) {
  const n = w * h, corner = [0, 1, 2].map(c => (d[c] + d[(w - 1) * 3 + c] + d[(n - w) * 3 + c]) / 3), key = corner; // the real background colour, not the one asked for
  const dist = i => Math.hypot(d[i * 3] - key[0], d[i * 3 + 1] - key[1], d[i * 3 + 2] - key[2]);
  const bg = new Uint8Array(n); for (let i = 0; i < n; i++) bg[i] = dist(i) < 62 ? 1 : 0;
  // drop specks: background must have background around it
  const px = Buffer.alloc(n * 4), R = 3;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; let a = bg[i] ? 0 : 1, c = [d[i * 3], d[i * 3 + 1], d[i * 3 + 2]];
    if (!bg[i]) {
      let near = false, best = 99, f = -1;
      for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h && bg[Y * w + X] && dx * dx + dy * dy <= R * R) near = true; }
      if (near) { // edge: work out how much background is mixed in, using the closest solid pixel as the true colour
        for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) { const X = x + dx, Y = y + dy, r = dx * dx + dy * dy; if (X < R || Y < R || X >= w - R || Y >= h - R || r >= best) continue; const j = Y * w + X; if (bg[j] || bg[j - R] || bg[j + R] || bg[j - R * w] || bg[j + R * w]) continue; best = r; f = j; }
        if (f >= 0) { const F = [0, 1, 2].map(k => d[f * 3 + k]), v = F.map((q, k) => q - key[k]), L = v[0] ** 2 + v[1] ** 2 + v[2] ** 2; a = Math.min(1, Math.max(0, c.reduce((s, q, k) => s + (q - key[k]) * v[k], 0) / L)); const pure = c.map((q, k) => a > 0.05 ? (q - (1 - a) * key[k]) / a : F[k]); c = pure.map((q, k) => Math.min(255, Math.max(0, 0.25 * q + 0.75 * F[k]))); a = Math.min(1, Math.max(0, (a - 0.12) / 0.8)); }
        else { const spill = key[1] > 128 ? Math.max(0, c[1] - Math.max(c[0], c[2])) : Math.max(0, Math.min(c[0], c[2]) - c[1]); a = 1 - Math.min(1, spill / 170); if (key[1] > 128) c[1] -= spill; else { c[0] -= spill; c[2] -= spill; } }
      }
    }
    px.set([...c, a * 255], i * 4);
  }
  return { w, h, px };
}
function box({ w, h, px }, x0 = 0, x1 = w) { let a = 1e9, b = -1, t = 1e9, u = -1; for (let y = 0; y < h; y++) for (let x = x0; x < x1; x++) if (px[(y * w + x) * 4 + 3] > 40) { a = Math.min(a, x); b = Math.max(b, x); t = Math.min(t, y); u = Math.max(u, y); } return [a, t, b - a + 1, u - t + 1]; }
const save = (im, [x, y, w, h], size, file) => { writeFileSync("/tmp/look.rgba", im.px); run("magick", ["-size", `${im.w}x${im.h}`, "-depth", "8", "rgba:/tmp/look.rgba", "-crop", `${w}x${h}+${x}+${y}`, "+repage", "-filter", "Lanczos", "-resize", size, "/tmp/look.png"]); run("cwebp", ["-quiet", "-q", "88", "-alpha_q", "95", "/tmp/look.png", "-o", out + file]); };
function columns(im) { const full = []; for (let x = 0; x < im.w; x++) { let c = 0; for (let y = 0; y < im.h; y++) c += im.px[(y * im.w + x) * 4 + 3] > 40; full.push(c > 1); } const parts = []; let s = -1; for (let x = 0; x <= im.w; x++) { if (full[x] && s < 0) s = x; if (!full[x] && s >= 0) { if (x - s > 25) parts.push([s, x]); s = -1; } } return parts; }
for (const id of ["ice", "fish", "veg", "coffee", "pizza", "bread", "flower", "cheese"]) if (existsSync(raw + id + ".png")) { const im = cut(load(raw + id + ".png")), b = box(im); save(im, b, id === "pizza" ? "860x" : "620x", id + ".webp"); info[id] = { w: b[2], h: b[3] }; }
for (const id of ["walk1", "walk2", "walk3", "stand"]) if (existsSync(raw + id + ".png")) {
  const im = cut(load(raw + id + ".png")), parts = columns(im), boxes = parts.map(([a, b]) => box(im, a, b)), top = Math.min(...boxes.map(b => b[1])), low = Math.max(...boxes.map(b => b[1] + b[3]));
  info[id] = boxes.map((b, i) => { const k = id === "stand" ? b : [b[0], top, b[2], low - top]; save(im, k, "x300", `${id}-${i}.webp`); return { w: k[2] / k[3] }; }); console.log(id, parts.length, "figures");
}
for (const f of ["square", "square-tall"]) if (existsSync(raw + f + ".png")) run("cwebp", ["-quiet", "-q", "86", raw + f + ".png", "-o", out + f + ".webp"]);
writeFileSync("site/art/info.json", JSON.stringify(info)); console.log(info);
