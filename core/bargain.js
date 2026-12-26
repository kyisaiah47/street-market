// How one stall weighs one offer. Runs only on that stall's own server, next to its private limits. Plain code, no AI.
// It returns the moves the stall's agent may choose from. It never returns the limits.
import { PITCHES } from "./square.js";
export const EXTRAS = { hands: "two helpers to carry the stall", sign: "a big sign pointing to the stall", cone: "a free ice cream", breakfast: "a hot breakfast", crate: "a box of fish for tonight" };
const TRADE = 30, walk = p => PITCHES[p]?.walk || 0, near = (me, list) => (list || []).reduce((n, s) => n + (me.near?.[s] || 0), 0);
/* offer: { from, to, works, worksNow, money, get:[], near:[], nearNow:[], round, heat, late, met, spent }
   free = the helpers or sign the market still has (left out: all of them). money is what this stall receives. works = the pitch has everything the stall needs. */
export function worth(me, o) {
  const place = (p, ok, n) => (ok ? TRADE : 0) + walk(p) * me.perWalk + near(me, n);
  return place(o.to, o.works, o.near) - place(o.from, o.worksNow, o.nearNow) - me.hassle + o.money + (o.get || []).reduce((n, x) => n + (me.wants?.[x] || 0), 0);
}
export function weigh(me, o) {
  const round = o.round || 1, last = round >= me.patience, storm = { id: "storm", means: "refuse and storm off" }, refuse = { id: "refuse", means: "refuse and end the talk" };
  if (!o.works) return { verdict: "impossible", moves: [{ id: "refuse", means: "refuse: that spot cannot work for you, because it lacks what your stall needs" }] };
  if ((o.near || []).some(s => (me.near?.[s] || 0) <= -50)) return { verdict: "never", moves: [{ id: "refuse", means: "refuse flatly, and do not explain why" }] };
  const w = worth(me, o), ok = w >= 0, accept = { id: "accept", means: "shake hands on exactly this offer" };
  if (ok && (o.met || last || (round > 1 && w >= me.greed * .5))) return { verdict: "good enough", moves: [accept] };
  const pad = Math.max(1, Math.round(me.greed * Math.max(.3, 1.2 - .3 * round))) + (o.late ? 2 : 0), moves = [];
  if (ok && round > 1) moves.push(accept);
  const ask = Math.max(o.money + 1, o.money + Math.max(0, Math.ceil(-w)) + pad);
  if (ask <= 40) moves.push({ id: "money", money: ask, means: `you want £${ask} to move` });
  for (const x of ["hands", "sign"]) if (me.wants?.[x] && !(o.get || []).includes(x) && (!o.free || o.free.includes(x))) {
    const m = Math.max(o.money, o.money + Math.ceil(-(w + me.wants[x])));
    if (m === o.money) moves.push({ id: "extra:" + x, extra: x, money: m, means: `you will move for ${m ? `the £${m} plus ` : ""}${EXTRAS[x]}` });
    else if (m < ask) moves.push({ id: "both:" + x, extra: x, money: m, means: `you want £${m} and ${EXTRAS[x]}` });
  }
  if (!ok && round > 1) moves.push(refuse); if (o.heat >= 3 && !ok) moves.push(storm);
  return { verdict: ok ? "nearly there, but you can get more" : last ? "not enough, and you are tired of talking" : "not enough", moves: moves.slice(0, 4) };
}
// What a stall in trouble may open with. It opens low; its true limit stays on its server.
const most = (me, o) => Math.max(0, Math.min(me.purse - (o.spent || 0), Math.floor(worth(me, { ...o, money: 0, get: [] }))));
export function opening(me, o) {
  const max = most(me, o), list = [...new Set([0, Math.round(max * .4)])].map(m => ({ id: "pay" + m, money: m, means: m ? `offer them £${m}` : "ask nicely and offer nothing" }));
  for (const x of me.gives || []) list.push({ id: "give:" + x, money: 0, give: x, means: `offer ${EXTRAS[x]}, no money` });
  return { verdict: "your turn to speak first", moves: list };
}
// The stall in trouble answers a price it was just told.
export function answering(me, o) {
  const max = most(me, o), had = o.last || 0, want = o.want || 0, half = Math.max(had + 1, Math.ceil((had + want) / 2)), moves = [];
  if (want <= max && !o.extra) moves.push({ id: "agree", money: want, means: `agree to pay £${want}` });
  if (half <= max && (half < want || o.extra)) moves.push({ id: "raise", money: half, means: `offer £${half} instead, not a pound more` });
  if (!moves.length) moves.push({ id: "stuck", money: max, means: max ? `say £${max} is all you have, and beg the market manager to help` : "say you have no money left, and beg the market manager to help" });
  return { verdict: "they named their price", moves };
}
// The exact words that get signed. Every site and the square build this text the same way.
export const slipText = s => JSON.stringify([s.game, s.deal, s.stall, s.from, s.to, s.money, [...(s.get || [])].sort(), s.until]);
