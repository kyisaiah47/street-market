// Runs the morning: one conversation at a time. Plain code finds the swap, the stalls' own agents bargain, plain code checks every step.
// turn(id, offer, text) asks a stall's agent and returns { move, say, mode, verdict, slip }. show.* draws; the game waits for what it returns.
import { PITCHES, WORD, chain, lawful, missing, nearTo, troubled } from "./square.js";
import { STALLS, START, LATE, ORDER } from "./stalls.js";
import { EXTRAS } from "./bargain.js";
export function createGame({ turn, show, seconds = 180, verify = async () => true, id = Math.random().toString(36).slice(2, 10) }) {
  const needs = Object.fromEntries(Object.entries(STALLS).map(([k, s]) => [k, s.needs])), G = { id, at: { ...START }, left: seconds, seconds, purse: 24, start: 24, gifts: { hands: 2, sign: 1 }, deals: [], closed: new Set(), cool: new Map(), heat: {}, over: false, busy: false, stop: false, late: false, talks: 0 };
  const bad = () => ORDER.filter(s => troubled(G.at, needs).includes(s)).concat(troubled(G.at, needs).filter(s => !ORDER.includes(s)));
  const closed = (s, p) => G.closed.has(s + ">" + p) || (G.cool.get(s) || -1) >= 0 && G.left > G.cool.get(s);
  const free = () => ["hands", "sign"].filter(x => G.gifts[x] > held.used.filter(u => u === x).length); // what the market can still promise
  const offerFor = (s, to, after, more) => ({ from: G.at[s], to, near: nearTo(to, after, s), nearNow: nearTo(G.at[s], G.at, s), heat: Math.min(3, G.heat[s] || 0), late: G.left < 45, game: G.id, deal: "d" + G.deals.length, free: free(), ...more });
  const list = a => a.map(x => EXTRAS[x]).join(" and ");
  // One owner is talked into moving. who = the stall in trouble, or null when the manager asks directly.
  async function haggle(who, s, to, after, spent, ahead) { // ahead = the owner who has to go where this one stands now, when that is not the stall in trouble
    let own = 0, market = 0, get = [], used = [], round = 1, met = false, said = "", canAsk = !!who, talk = [];
    const A = who && STALLS[who], S = STALLS[s], place = PITCHES[to].say, tell = (id, r, to2) => { talk.push({ id, say: r.say, mode: r.mode }); return show.say(id, r, to2); };
    if (who) {
      const r = await turn(who, offerFor(who, after[who], after, { opening: true, spent }), `You are in trouble: where you stand there is no ${STALLS[who].needs.map(n => WORD[n].replace(/^(a|the) /, "")).join(" or ")}. ${ahead ? `${STALLS[ahead].owner} will let you have ${PITCHES[after[who]].say}, but only if ${STALLS[ahead].owner} can go where ${S.owner} of ${S.name} stands now: ${PITCHES[G.at[s]].say}. ${S.owner} could go to ${place}. Ask ${S.owner} to move over.` : `You want ${PITCHES[after[who]].say}, where ${S.owner} of ${S.name} stands now. They could go to ${place}. Ask ${S.owner} for the spot.`} First weigh what you can offer, then speak.`, { spots: [G.at[s], to] }); if (G.stop) return null;
      own = r.move.money || 0; if (r.move.give) get.push(r.move.give); said = r.say; await tell(who, r, s); if (G.stop) return null;
    }
    for (;;) {
      const money = own + market, asked = who ? ahead ? `${A.owner} of ${A.name} asks you to make room for ${STALLS[ahead].owner} of ${STALLS[ahead].name}.` : `${A.owner} of ${A.name} needs your spot.` : "The market manager wants you to move.";
      const r = await turn(s, offerFor(s, to, after, { money, get, round, met }), `${asked} You would go from ${PITCHES[G.at[s]].say} to ${place}. You get: ${money ? "£" + money : "no money"}${get.length ? " and " + list(get) : ""}.${met ? " That is exactly what you asked for." : ""}${said ? ` They say: "${said}"` : ""}`, { heard: money });
      if (G.stop) return null; await tell(s, r, who); if (G.stop) return null;
      const k = r.move.id.split(":")[0];
      if (k === "accept") { const slip = r.slip; if (!slip || slip.to !== to || slip.from !== G.at[s] || slip.money !== money || slip.game !== G.id || slip.stall !== s || slip.deal !== "d" + G.deals.length || [...(slip.get || [])].sort().join() !== [...get].sort().join() || !(await verify(slip))) { await show.fault(s, "The handshake did not check out, so nobody moves."); return { fail: "slip" }; } return { ok: true, s, to, own, market, used, get, slip, talk }; }
      if (k === "refuse" || k === "storm") { if (r.verdict === "never" || r.verdict === "impossible") G.closed.add(s + ">" + to); else { G.cool.set(s, Math.max(0, G.left - 15)); G.heat[s] = (G.heat[s] || 0) + 1; } return { fail: r.verdict, s, to }; }
      const want = r.move.money, extra = r.move.extra; said = "";
      for (;;) {
        const gap = Math.max(0, want - own - market), pick = await show.choose({ s, who, want, gap, extra, own, canPay: gap <= G.purse - held.market && (!extra || G.gifts[extra] - held.used.filter(x => x === extra).length > 0), canAsk, round, left: G.purse - held.market, promised: held.market, gifts: extra ? G.gifts[extra] - held.used.filter(x => x === extra).length : 0 }); if (G.stop) return null;
        if (pick === "pay") { market += gap; if (extra) { get = [...get, extra]; used.push(extra); } met = true; said = "The manager steps in. You get what you asked for."; break; }
        if (pick === "ask" && canAsk) {
          const a = await turn(who, offerFor(who, after[who], after, { counter: true, want: want - market, extra, last: own, spent }), `${S.owner} of ${S.name} wants ${want ? "£" + want : ""}${want && extra ? " and " : ""}${extra ? EXTRAS[extra] : ""} for the spot. You have offered £${own} so far. They said: "${r.say}" You want their spot, so you are the one who pays or gives the favour, never ${S.owner}. Answer ${S.owner}.`, { heard: want, spots: [G.at[s], to] }); if (G.stop) return null;
          await tell(who, a, s); if (G.stop) return null; said = a.say;
          if (a.move.id === "stuck") own = Math.max(own, a.move.money || 0);
          if (a.move.id === "agree") { own = a.move.money; met = own + market >= want; break; }
          if (a.move.id === "raise") { own = a.move.money; break; }
          canAsk = false; continue;
        }
        G.cool.set(s, Math.max(0, G.left - 6)); G.heat[s] = (G.heat[s] || 0) + 1; return { fail: "walk", s, to };
      }
      round++;
    }
  }
  let held = { market: 0, used: [] };
  async function drop(id, target) {
    if (G.over || G.busy || G.at[id] === target || !PITCHES[target]) return; G.busy = true; G.talks++;
    try {
      const lacks = missing(needs[id], target);
      if (lacks.length) {
        const r = await turn(id, offerFor(id, target, { ...G.at, [id]: target }, { money: 0, round: 1 }), `The market manager wants to put you on ${PITCHES[target].say}. It has no ${lacks.map(n => WORD[n].replace(/^(a|the) /, "")).join(" and no ")}, and you need that.`); if (G.stop) return;
        await show.home(id); return await show.say(id, r, null);
      }
      await show.home(id);
      for (let tries = 0; tries < 4 && !G.stop; tries++) {
        const inTrouble = troubled(G.at, needs).includes(id), c = chain(G.at, needs, id, target, closed);
        if (!c || (!inTrouble && closed(id, target))) { const cross = chain(G.at, needs, id, target, (s, p) => G.closed.has(s + ">" + p)) && Object.keys(G.at).filter(s => (G.cool.get(s) ?? -1) >= 0 && G.left > G.cool.get(s)).sort((a, b) => (G.at[b] === target) - (G.at[a] === target))[0]; return await show.stuck(id, cross || null, cross ? "cooling" : "nowhere", cross ? Math.ceil(G.left - G.cool.get(cross)) : 0); }
        const after = { ...G.at }; for (const [s, p] of c) after[s] = p;
        const links = inTrouble ? c.slice(1) : c, who = inTrouble ? id : null, done = []; held = { market: 0, used: [] }; let failed = null, spent = 0;
        await show.plan(c, who);
        for (const [i, [s, p]] of links.entries()) { const r = await haggle(who, s, p, after, spent, who && i ? links[i - 1][0] : null); if (!r) return; if (!r.ok) { failed = r; break; } done.push(r); spent += r.own; held.market += r.market; held.used.push(...r.used); }
        if (failed) { if ((failed.fail === "never" || failed.fail === "impossible") && chain(G.at, needs, id, target, closed)) { await show.retry(failed.s); continue; } return await show.failed(id, failed); }
        const next = lawful(G.at, needs, c); if (!next) return await show.fault(id, "The rules say no, so nobody moves.");
        G.at = next; G.purse -= held.market; for (const x of held.used) G.gifts[x]--; G.deals.push({ who, moves: c, parts: done, at: Math.round(G.left) });
        await show.swap(c, done); break;
      }
    } finally { held = { market: 0, used: [] }; if (!G.stop) { G.busy = false; await settle(); } }
  }
  async function settle() {
    if (G.over || G.stop || G.busy) return;
    if (!G.late && (bad().length <= 1 || G.left <= G.seconds * .45)) { G.busy = true; G.late = true; const free = Object.keys(PITCHES).find(p => !Object.values(G.at).includes(p)); G.at[LATE] = free; await show.arrive(LATE, free); if (G.stop) return; G.busy = false; }
    const b = bad(); if (!b.length) return finish(true);
    await show.trouble(b[0], b);
  }
  async function finish(ok) { if (G.over) return; G.over = true; G.busy = true; await show.end({ ok, bad: bad(), purse: G.purse, left: G.left, deals: G.deals, at: G.at }); }
  return { G, needs, bad, drop, settle, tick(n = 1) { if (G.over || G.stop) return; G.left = Math.max(0, G.left - n); show.clock(G.left); if (!G.left && !G.busy) finish(false); else if (G.left && !G.busy && !G.late && G.left <= G.seconds * .45) settle(); }, quit() { G.stop = true; } };
}
