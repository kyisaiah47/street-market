// Plain-code rules for the square. No AI in here.
export const CLOSE = 13;
// sun = the hour the sun reaches the pitch. walk = how many people pass, 1 to 5. near = pitches close enough to smell or annoy.
export const PITCHES = {
  tap:  { say: "the spot by the tap", tap: 1, sun: 7, walk: 3, near: ["mid", "bl"] },
  top:  { say: "the shady spot under the trees", sun: 24, walk: 4, near: ["gate", "mid"] },
  gate: { say: "the wide spot by the café, next to the plug", plug: 1, wide: 1, sun: 7, walk: 5, near: ["top", "plug"] },
  plug: { say: "the spot in front of the plug", plug: 1, sun: 7, walk: 4, near: ["gate", "mid", "br"] },
  mid:  { say: "the middle of the square", sun: 7, walk: 5, near: ["tap", "top", "plug", "bm"] },
  bl:   { say: "the front left spot", sun: 7, walk: 2, near: ["tap", "bm"] },
  bm:   { say: "the front middle spot", sun: 7, walk: 3, near: ["bl", "mid", "br"] },
  br:   { say: "the wide front right spot", wide: 1, sun: 10.5, walk: 3, near: ["bm", "plug"] },
};
export const NEEDS = ["plug", "tap", "shade", "wide"];
export const WORD = { plug: "a plug", tap: "the tap", shade: "shade until closing", wide: "a wide spot" };
export const features = (p, close = CLOSE) => { const q = PITCHES[p]; return { plug: !!q.plug, tap: !!q.tap, wide: !!q.wide, shade: q.sun >= close }; };
export const missing = (needs, p) => { const f = features(p); return needs.filter(n => !f[n]); };
export const troubled = (at, needs) => Object.keys(at).filter(id => missing(needs[id], at[id]).length);
export const nearTo = (p, at, me) => Object.keys(at).filter(s => s !== me && PITCHES[p].near.includes(at[s]));
// Shortest chain of moves that puts `id` on `target` and gives everyone who must leave a pitch that works for them.
// closed(stall, pitch) = true when that stall has already said no.
export function chain(at, needs, id, target, closed = () => false) {
  const holder = Object.fromEntries(Object.entries(at).map(([s, p]) => [p, s]));
  if (missing(needs[id], target).length) return null;
  let q = [[[id, target]]];
  while (q.length) {
    const next = [], done = [];
    for (const c of q) {
      const last = c.at(-1)[1], h = holder[last];
      if (!h || h === id) { done.push(c); continue; }
      for (const p of Object.keys(PITCHES)) if (p !== at[h] && !c.some(m => m[1] === p) && !missing(needs[h], p).length && !closed(h, p) && !(holder[p] !== id && c.some(m => m[0] === holder[p]))) next.push([...c, [h, p]]);
    }
    if (done.length) return done.sort((a, b) => (holder[b.at(-1)[1]] === id) - (holder[a.at(-1)[1]] === id))[0]; // a straight swap before an empty spot
    q = next;
  }
  return null;
}
// The judge. A deal is only allowed when every mover ends on a pitch that has all they need and no pitch is used twice.
export function lawful(at, needs, moves) {
  const after = { ...at }; for (const [s, p] of moves) { if (!PITCHES[p] || !needs[s] || missing(needs[s], p).length) return null; after[s] = p; }
  return new Set(Object.values(after)).size === Object.keys(after).length ? after : null;
}
