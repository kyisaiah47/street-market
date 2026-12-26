// One stall's own server. LIMITS (what the owner would really accept) and SIGN_KEY are secrets of this Worker only.
import { weigh, opening, answering, slipText } from "../core/bargain.js";
import { PITCHES, missing } from "../core/square.js";
import { START, STALLS } from "../core/stalls.js";
const reply = (o, status = 200) => Response.json(o, { status, headers: { "cache-control": "no-store", "access-control-allow-origin": "*", "access-control-allow-headers": "content-type" } });
const names = v => (Array.isArray(v) ? v : []).filter(x => typeof x === "string" && /^[a-z0-9-]{1,24}$/.test(x)).slice(0, 8);
const num = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(+v || 0)));
let key;
async function sign(env, text) {
  key ||= await crypto.subtle.importKey("jwk", JSON.parse(env.SIGN_KEY), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, new TextEncoder().encode(text)))));
}
export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname;
    if (req.method === "OPTIONS") return reply({});
    if (path === "/key.json") { const { kty, crv, x, y } = JSON.parse(env.SIGN_KEY); return reply({ stall: env.STALL, kty, crv, x, y }); }
    if (path !== "/weigh" || req.method !== "POST") return env.ASSETS.fetch(req);
    let b; try { const t = await req.text(); if (t.length > 2000) throw 0; b = JSON.parse(t); } catch { return reply({ error: "That offer could not be read." }, 400); }
    const me = JSON.parse(env.LIMITS), needs = STALLS[env.STALL].needs, from = Object.hasOwn(PITCHES, b.from) ? b.from : START[env.STALL] || "bm", to = b.to;
    if (!Object.hasOwn(PITCHES, to)) return reply({ error: "There is no such spot." }, 400);
    const works = p => !missing(needs, p).length; // this stall checks the spot itself, it does not take the square's word for it
    const o = { from, to, works: works(to), worksNow: works(from), money: num(b.money, 0, 60), get: names(b.get), free: Array.isArray(b.free) ? names(b.free) : undefined, near: names(b.near), nearNow: names(b.nearNow), round: num(b.round || 1, 1, 6), heat: num(b.heat, 0, 3), late: !!b.late, met: !!b.met, spent: num(b.spent, 0, 60), want: num(b.want, 0, 60), last: num(b.last, 0, 60), extra: names([b.extra])[0] };
    if (b.opening) return reply(opening(me, o));
    if (b.counter) return reply(answering(me, o));
    const out = weigh(me, o);
    if (b.game && out.moves.some(m => m.id === "accept")) {
      const slip = { game: String(b.game).slice(0, 40), deal: String(b.deal).slice(0, 40), stall: env.STALL, from, to, money: o.money, get: o.get, until: Date.now() + 600000 };
      out.slip = { ...slip, sig: await sign(env, slipText(slip)) };
    }
    return reply(out);
  },
};
