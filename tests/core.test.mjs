import test from "node:test"; import assert from "node:assert/strict"; import { existsSync, readFileSync } from "node:fs";
import { createGame } from "../core/game.js"; import { weigh, opening, answering, slipText } from "../core/bargain.js"; import { chain, lawful, missing, features, PITCHES, troubled } from "../core/square.js"; import { STALLS, START } from "../core/stalls.js"; import { checkLine, pounds } from "../core/check.js";
const own = new URL("../private/limits.json", import.meta.url); // the live owners' secret limits are not in this repo; a clone tests with the example ones
const LIM = JSON.parse(readFileSync(existsSync(own) && !process.env.EXAMPLE_LIMITS ? own : new URL("../core/limits.example.json", import.meta.url)));
const rng = s => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, (s >>> 0) / 2 ** 32);
export async function play(seed, choose, order, log) { // stand-in agents that pick a random legal move
  const r = rng(seed), seen = [];
  const turn = async (id, o) => { const f = { ...o, works: !missing(STALLS[id].needs, o.to).length, worksNow: !missing(STALLS[id].needs, o.from).length }, w = o.opening ? opening(LIM[id], f) : o.counter ? answering(LIM[id], f) : weigh(LIM[id], f); const move = w.moves[Math.floor(r() * w.moves.length)]; assert(move, `${id} has no move ${JSON.stringify(f)}`); return { move, say: move.means, mode: "test", verdict: w.verdict, slip: move.id === "accept" ? { game: o.game, deal: o.deal, stall: id, get: o.get, from: o.from, to: o.to, money: o.money } : null }; };
  let asks = 0, end = null; const none = async () => {}, show = { say: async (id, x) => { log?.push(id + ": " + x.say); g.tick(1.5); }, choose: async c => { asks++; if (c.extra) assert(c.gifts > 0, c.s + " asks for a gift that is gone"); g.tick(2); return choose(c, r); }, home: none, plan: none, stuck: none, retry: none, failed: none, fault: async (a, b) => assert.fail(b), swap: async c => { g.tick(2); const v = Object.values(g.G.at); assert.equal(new Set(v).size, v.length); assert(g.G.purse >= 0 && g.G.gifts.hands >= 0 && g.G.gifts.sign >= 0); seen.push(c); }, arrive: none, trouble: none, clock() {}, end: async e => end = e };
  const g = createGame({ turn, show }); await g.settle();
  for (let i = 0; i < 60 && !g.G.over; i++) { const b = g.bad(); if (!b.length) break; const spot = order(b, g); if (spot) await g.drop(...spot); g.tick(4); }
  while (!g.G.over) { g.tick(1); await null; } return { end, asks, seen, g };
}
const sensible = (b, g) => { const id = b[0], good = Object.keys(PITCHES).filter(p => !missing(g.needs[id], p).length && chain(g.G.at, g.needs, id, p, (s, q) => g.G.closed.has(s + ">" + q))); return good.length ? [id, good[g.G.talks % good.length]] : null; };
test("features and start", () => { assert(features("top").shade && !features("br").shade); assert.deepEqual(troubled(START, Object.fromEntries(Object.keys(STALLS).map(k => [k, STALLS[k].needs]))).sort(), ["fish", "flower", "ice"]); });
test("the judge refuses double use and missing needs", () => { const n = Object.fromEntries(Object.keys(STALLS).map(k => [k, STALLS[k].needs])); assert.equal(lawful(START, n, [["ice", "plug"]]), null); assert.equal(lawful(START, n, [["ice", "top"], ["cheese", "mid"]]), null); assert(lawful(START, n, [["ice", "plug"], ["bread", "mid"]])); });
test("doing nothing loses", async () => { const x = await play(1, () => "walk", () => null); assert.equal(x.end.ok, false); assert.equal(x.end.bad.length, 4); });
test("nobody says yes to a first offer", () => { for (const id of Object.keys(LIM)) for (const to of Object.keys(PITCHES)) for (const money of [0, 2, 5, 20]) { const w = weigh(LIM[id], { from: "mid", to, works: true, worksNow: true, money, get: [], round: 1 }); assert(!w.moves.some(m => m.id === "accept"), id + to + money); } });
test("limits never leave the stall", () => { const t = JSON.stringify(weigh(LIM.pizza, { from: "gate", to: "br", works: true, worksNow: true, money: 3, get: [], round: 2 })); assert(!/purse|greed|hassle|patience/.test(t)); });
test("nobody asks for a gift the market has already given away", () => { for (const id of Object.keys(LIM)) for (const to of Object.keys(PITCHES)) for (const money of [0, 4, 9]) for (const round of [1, 2, 3]) { const o = { from: "mid", to, works: true, worksNow: true, money, get: [], round }, w = weigh(LIM[id], { ...o, free: ["hands"] }); assert(!w.moves.some(m => m.extra === "sign")); assert(!weigh(LIM[id], { ...o, free: [] }).moves.some(m => m.extra)); assert(w.moves.length); } });
test("cheese refuses fish and gives no reason", () => { const w = weigh(LIM.cheese, { from: "br", to: "bm", works: true, worksNow: true, money: 30, get: [], round: 1, near: ["fish"] }); assert.equal(w.verdict, "never"); assert(!/fish/.test(JSON.stringify(w))); });
test("300 games per way of playing", async () => {
  let n = 0; const styles = { "always pay": () => "pay", "always let them haggle": c => c.canAsk ? "ask" : "walk", "haggle once then pay": c => c.canAsk && c.round < 2 ? "ask" : c.canPay ? "pay" : c.canAsk ? "ask" : "walk", "haggle every other time": (c, r) => c.canAsk && (n % 2 ? n++ : (n++, 0)) ? "ask" : c.canPay ? "pay" : c.canAsk ? "ask" : "walk", "haggle until stuck, then pay": c => c.canAsk ? "ask" : c.canPay ? "pay" : "walk", "pay only if cheap": c => c.canPay && c.gap <= 6 ? "pay" : c.canAsk ? "ask" : "walk" };
  for (const [name, f] of Object.entries(styles)) { let win = 0, asks = 0, left = 0, purse = 0; for (let i = 1; i <= 300; i++) { const x = await play(i * 7919, c => { const p = f(c); return p === "pay" && !c.canPay ? (c.canAsk ? "ask" : "walk") : p; }, sensible); win += x.end.ok; asks += x.asks; if (x.end.ok) { left += x.end.left; purse += x.end.purse; } } console.log(`${name}: won ${Math.round(win / 3)}%, ${(asks / 300).toFixed(1)} choices, ${(left / (win || 1)).toFixed(0)} s and £${(purse / (win || 1)).toFixed(1)} left`); }
});
test("muddled lines are caught", () => {
  const money = { id: "money", money: 8 };
  for (const [say, m, o] of [["I want £12!", money], ["Fine! £8 to me!", { id: "agree", money: 8 }, { asker: true, heard: 8 }], ["Nice morning.", money], ["I'll pay you £8!", money], ["No way, never!", { id: "accept" }], ["Deal!", { id: "refuse" }], ['{"move":"x"}', { id: "accept" }], ["My limits say £8", money], ["", money], ["Lovely day for it.", { id: "extra:hands", extra: "hands" }], ["Six pounds, love.", money], ["Fine, £9.", { id: "agree", money: 8 }, { asker: true, heard: 9 }]]) assert(checkLine(say, m, o), say);
  for (const [say, m, o] of [["Three? Eight pounds or I stay put!", money, { heard: 3 }], ["£3 is an insult. £8!", money, { heard: 3 }], ["Deal. Mind the bread.", { id: "accept", money: 8 }], ["Seven pounds? You insult my very soul! Get lost!", { id: "refuse" }, { heard: 7 }], ["No. Never there.", { id: "refuse" }], ["Two helpers to carry it, then I'll shift.", { id: "extra:hands", extra: "hands", money: 0 }], ["Swap with me! Free cone!", { id: "give:cone", give: "cone", money: 0 }]]) assert.equal(checkLine(say, m, o), "", say);
  assert(checkLine("£8 for the tap!", money, { spots: ["plug", "mid"], needs: ["plug"] })); assert.equal(checkLine("£8 and I leave the plug.", money, { spots: ["gate", "br"], needs: ["plug", "wide"] }), ""); assert.equal(checkLine("£8 is all I have, help!", { id: "stuck", money: 8 }, { asker: true, heard: 12 }), "");
  assert.deepEqual(pounds("£3? No, twelve quid."), [3, 12]);
});

test("a recorded line is replayed only where it is true again", async () => {
  const { fits } = await import("../core/check.js"), names = Object.fromEntries(Object.entries(STALLS).map(([k, s]) => [k, s.name])), yes = { id: "accept" };
  const to = (offer, heard, text) => ({ offer, heard, text, names });
  const bakery = to({ from: "plug", to: "mid" }, 7, "Tilly of Tilly's Ice Cream needs your spot.");
  assert.ok(fits("Fine. Seven pounds, then I'll move to the middle.", yes, bakery));
  assert.ok(!fits("Fine. Give me the £8 and I'll move to the middle.", yes, bakery), "wrong price");
  const cheese = to({ from: "br", to: "bm" }, 7, "Kit of Slow Coffee needs your spot.");
  assert.ok(!fits("One pound? I require £7 to move to front middle!", { id: "money", money: 7 }, to({ from: "br", to: "bm", money: 0 }, 0, cheese.text)), "nobody offered a pound");
  assert.ok(!fits("Fine. Move aside, Hana.", yes, cheese), "wrong person");
  assert.ok(!fits("Deal! And that sign too!", yes, cheese), "no sign was promised");
  assert.ok(!fits("Fine. I shall take the spot by the café.", yes, cheese), "wrong place");
});
