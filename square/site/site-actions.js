// The clerk's own tool. Plain code answers from the square as it stands right now, so the clerk never has to guess the rules.
import { PITCHES, WORD, chain, missing, troubled } from "./core/square.js";
import { STALLS, START } from "./core/stalls.js";
import { solve, shortage } from "./core/plan.js";
const needs = Object.fromEntries(Object.entries(STALLS).map(([k, s]) => [k, s.needs])), at = () => globalThis.window?.market?.game?.G.at || START, spot = p => PITCHES[p].say.replace(/^the /, "");
export const checkSpot = (extra = {}) => ({
    name: "check_spot",
    description: "Look at the square now. With no arguments it lists where every stall stands and who is in trouble. With a stall and a spot it says whether that spot works for the stall and which other stalls would have to move. It never moves anything.",
    effect: "read",
    inputSchema: { type: "object", additionalProperties: false, properties: { stall: { type: "string", enum: Object.keys(STALLS), description: Object.entries(STALLS).map(([k, s]) => `${k} = ${s.name}`).join("; ") }, spot: { type: "string", enum: Object.keys(PITCHES), description: Object.keys(PITCHES).map(k => `${k} = ${spot(k)}`).join("; ") } } },
    async execute({ stall, spot: p } = {}) {
      const now = at();
      if (!stall && !p) return { ok: true, stalls: Object.entries(now).map(([s, q]) => `${STALLS[s].name}: ${spot(q)}`), in_trouble: troubled(now, needs).map(s => `${STALLS[s].name} needs ${missing(needs[s], now[s]).map(n => WORD[n]).join(" and ")}`), free: Object.keys(PITCHES).filter(q => !Object.values(now).includes(q)).map(spot) };
      if (!stall || !p) return { ok: false, reason: "Name both a stall and a spot, or neither." };
      if (!now[stall]) return { ok: false, reason: `${STALLS[stall].name} has not arrived yet.` };
      if (now[stall] === p) return { ok: true, works: !missing(needs[stall], p).length, note: "It already stands there." };
      const lack = missing(needs[stall], p); if (lack.length) return { ok: true, works: false, why: `That spot does not have ${lack.map(n => WORD[n]).join(" or ")}.` };
      const c = chain(now, needs, stall, p); return c ? { ok: true, works: true, others_who_must_agree: c.slice(1).map(([s, q]) => `${STALLS[s].name} would go to ${spot(q)}`) } : { ok: true, works: false, why: "Nobody there has anywhere to go." };
    },
  ...extra,
});
// The real planner, for any other site's agent: stalls and pitches in, fewest moves out. The same plain code the planner page uses.
const HAS = ["plug", "tap", "wide", "shade"], bag = l => Object.fromEntries(HAS.map(k => [k, (Array.isArray(l) ? l : []).includes(k) ? (k === "shade" ? 24 : true) : k === "shade" ? 0 : false])), key = t => String(t ?? "").trim().slice(0, 48);
export const planMarket = (extra = {}) => ({
    name: "plan_market",
    description: "Plan any market: say which stalls there are, what each needs and where it stands, and what each pitch has, in walking order. Returns the plan with the fewest moves, or exactly why none can work. Not about the sample market on this page.",
    effect: "read",
    inputSchema: { type: "object", additionalProperties: false, required: ["stalls", "pitches"], properties: {
      stalls: { type: "array", maxItems: 30, items: { type: "object", additionalProperties: false, required: ["name"], properties: { name: { type: "string" }, needs: { type: "array", items: { type: "string", enum: HAS } }, on: { type: "string", description: "The pitch it stands on now, if any." }, not_beside: { type: "array", items: { type: "string" } }, will_not_move: { type: "boolean" } } } },
      pitches: { type: "array", maxItems: 40, items: { type: "object", additionalProperties: false, required: ["name"], properties: { name: { type: "string" }, has: { type: "array", items: { type: "string", enum: HAS } } } } } } },
    async execute({ stalls, pitches } = {}) {
      if (!Array.isArray(stalls) || !Array.isArray(pitches) || !stalls.length || !pitches.length) return { ok: false, reason: "Send at least one stall and one pitch." };
      if (stalls.length > 30 || pitches.length > 40) return { ok: false, reason: "At most 30 stalls and 40 pitches." };
      const P = pitches.map((p, i) => ({ id: key(p?.name), name: key(p?.name), ...bag(p?.has), x: i, y: 0 })), S = stalls.map(s => ({ id: key(s?.name), name: key(s?.name), needs: bag(s?.needs), at: key(s?.on) || null, apart: (Array.isArray(s?.not_beside) ? s.not_beside : []).map(key), stay: s?.will_not_move === true }));
      for (const [what, l] of [["stall", S], ["pitch", P]]) { const n = l.map(x => x.id); if (n.some(x => !x)) return { ok: false, reason: `Every ${what} needs a name.` }; if (new Set(n).size !== n.length) return { ok: false, reason: `Two ${what === "pitch" ? "pitches" : "stalls"} have the same name.` }; }
      const lost = S.find(s => s.at && !P.some(p => p.id === s.at)); if (lost) return { ok: false, reason: `${lost.name} stands on "${lost.at}", which is not in the list of pitches.` };
      const twice = S.find((s, i) => s.at && S.findIndex(t => t.at === s.at) !== i); if (twice) return { ok: false, reason: `Two stalls stand on ${twice.at}.` };
      const odd = S.flatMap(s => s.apart).find(n => !S.some(s => s.id === n)); if (odd) return { ok: false, reason: `"${odd}" is not in the list of stalls.` };
      const r = solve(S, P), short = shortage(S, P);
      return { ok: true, works: !r.problems.length, moves: r.moves.map(m => `${m.id}: ${m.from ? `from ${m.from} ` : ""}to ${m.to}`), plan: r.at, still_wrong: r.problems.map(p => p.text), why: short, fewest_moves_proven: r.best };
    },
  ...extra,
});
export function registerActions(actions) { actions.register(checkSpot()); actions.register(planMarket()); }
