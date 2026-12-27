// Talks to the stalls. Each stall is another website; the contest's official browser runtime carries every message. Lines are checked before they show.
import { ADDRESS } from "./addresses.js";
import { STALLS } from "./core/stalls.js";
import { EXTRAS, slipText } from "./core/bargain.js";
import { checkLine, fits, plainLine } from "./core/check.js";
const base = new URL("./", import.meta.url).href, origin = id => ADDRESS[id].slice(0, ADDRESS[id].lastIndexOf("/")), keys = {};
const OWNERS = Object.fromEntries(Object.entries(STALLS).map(([k, s]) => [k, s.name])), needs = (id, text) => Object.values(STALLS).filter(s => s === STALLS[id] || text.includes(s.name)).flatMap(s => s.needs);
const late = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("The stall took too long to answer.")), ms))]);
const read = t => { const m = String(t).match(/\{[\s\S]*\}/); if (m) try { const o = JSON.parse(m[0]); return { move: String(o.move || ""), say: String(o.say || "").trim() }; } catch {} return { move: "", say: "" }; };
export function createTalk({ letter = () => {}, status = () => {} } = {}) {
  const letters = [], remote = {}; let engine, off = "", misses = 0, bank, mine = false; // mine: the visitor's own key answers, so the free allowance does not matter
  const ready = (async () => {
    try { const { boot } = await import("./runtime/index.js"); engine = (await boot("#agent-app", { originUrl: base, sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", base).href })).engine; if (!engine.top) await engine.loadTop(); mine = !engine.publisherFundedLLM; const today = mine ? null : await fetch(new URL("/v1/today", (await (await fetch("agent-manifest.json")).json()).llm_router.base_url)).then(r => r.json()).catch(() => null); if (today && !today.open) off = "Today's free AI is used up"; else if (today && today.mine > today.share - 30) off = "You have used your share of today's free AI"; }
    catch (e) { console.error(e); off = "The AI could not be reached"; }
    status(off ? "off" : "live", off);
  })();
  const add = l => { l.n = letters.push(l); letter(l, letters); return l; };
  async function call(id, text, offer) { // one message to one stall's own site and its answer, exactly as they travel
    await ready; if (off) throw new Error(off);
    const far = remote[id] ||= await engine.resolveRemote(ADDRESS[id], [], null, engine.top.manifest), t = performance.now(), l = { id, to: ADDRESS[id], sent: { text, ...(offer ? { offer } : {}) }, at: new Date().toISOString() };
    try { const r = await late(far.invoke({ user_message: { text }, ...(offer ? { sly_data: { offer } } : {}) }, {}), 25000); l.ms = Math.round(performance.now() - t); l.got = { text: r?.result?.text ?? "", ...(r?.slyData?.slips ? { slips: r.slyData.slips } : {}) }; if (/^(error|the ai did not|today's free|you have used)/i.test(l.got.text.trim())) throw new Error(l.got.text.slice(0, 160)); misses = 0; return add(l); }
    catch (e) { l.ms = Math.round(performance.now() - t); l.error = String(e.message || e); add(l); if (!mine && /allowance|share of today|429/.test(l.error)) off = "Today's free AI is used up"; else if (++misses >= 3) off = mine ? "Your AI provider stopped answering. Check your key in AI model settings" : "The AI stopped answering"; if (off) status("off", off); throw e; }
  }
  // When the AI cannot answer: the stall's own server still says which moves are allowed; plain code picks one.
  async function spare(id, offer, talk) {
    const body = JSON.stringify(offer); let a; for (let i = 0; i < 2 && !a; i++) a = await late(fetch(origin(id) + "/weigh", { method: "POST", headers: { "content-type": "application/json" }, body }), 8000).then(r => r.ok ? r.json() : null).catch(() => null);
    if (!a?.moves?.length) return { move: { id: "refuse" }, say: "The line to this stall is down. Try again in a moment.", mode: "app", verdict: "no answer" };
    bank ||= await fetch("recorded.json").then(r => r.json()).catch(() => []);
    const move = a.moves.find(m => m.id === "accept") || a.moves[Math.floor(Math.random() * a.moves.length)], kind = move.id.split(":")[0].replace(/\d+$/, ""), good = bank.filter(b => b.id === id && b.kind === kind && (b.money || 0) === (move.money || 0) && (b.extra || "") === (move.extra || move.give || "") && (kind !== "refuse" || b.verdict === a.verdict) && fits(b.say, move, { ...talk, offer, names: OWNERS }));
    const pick = good[Math.floor(Math.random() * good.length)], r = { move, verdict: a.verdict, slip: a.slip, say: pick ? pick.say : plainLine(move, EXTRAS), mode: pick ? "recorded" : "app" };
    add({ id, to: origin(id) + "/weigh", at: new Date().toISOString(), sent: { offer }, got: { slips: a }, shown: r.say, mode: r.mode }); return r;
  }
  async function turn(id, offer, text, { heard = 0, spots } = {}) {
    const asker = !!(offer.opening || offer.counter); let why = "";
    for (let i = 0; i < 2 && !off; i++) {
      let l; try { l = await call(id, text + (why ? ` (You just answered, but ${why}. Weigh it again and answer properly.)` : ""), offer); } catch { if (off) break; why = ""; continue; }
      const s = l.got.slips, a = read(l.got.text), move = s?.moves?.find(m => m.id === a.move || m.id.split(":")[0] === a.move);
      why = !s ? "you did not weigh the offer first" : !move ? "that move is not on your list" : checkLine(a.say, move, { heard, asker, spots: [offer.from, offer.to, ...(spots || [])], needs: needs(id, text) });
      if (!why) { l.shown = a.say; l.mode = "live"; l.move = move.id; letter(l, letters); return { move, say: a.say, mode: "live", verdict: s.verdict, slip: s.slip }; }
      l.problem = why; letter(l, letters);
      if (i && move && s) { const say = plainLine(move, EXTRAS); l.shown = say; l.mode = "app"; letter(l, letters); return { move, say, mode: "app", verdict: s.verdict, slip: s.slip }; } // the AI's move stands, only the muddled words are replaced
    }
    return spare(id, offer, { heard, asker, text, spots: spots || [], needs: needs(id, text) });
  }
  async function chat(id, text, plain) { try { const l = await call(id, text), say = l.got.text.trim().replace(/^"|"$/g, ""); if (say && say.split(/\s+/).length <= 32 && !/[{}<>]|\b(json|tool|website|ai)\b/i.test(say)) { l.shown = say; l.mode = "live"; letter(l, letters); return { say, mode: "live" }; } l.problem = "it was too long or muddled"; letter(l, letters); } catch {} return { say: plain, mode: "app" }; }
  async function verify(slip) { // the handshake was signed on the stall's own server; check it against that site's public key
    try { const { kty, crv, x, y } = keys[slip.stall] ||= await (await fetch(origin(slip.stall) + "/key.json")).json(), k = await crypto.subtle.importKey("jwk", { kty, crv, x, y }, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]); const ok = slip.until > Date.now() && await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, k, Uint8Array.from(atob(slip.sig), c => c.charCodeAt(0)), new TextEncoder().encode(slipText(slip))), l = letters.findLast(l => l.got?.slips?.slip?.sig === slip.sig); if (l) { l.signed = ok; letter(l, letters); } return ok; } catch (e) { console.error(e); return false; }
  }
  return { turn, chat, verify, letters, ready, get off() { return off; }, get mine() { return mine; }, get engine() { return engine; }, name: id => STALLS[id].name, site: origin };
}
