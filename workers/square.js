// The square's own server: static files, and the AI proxy that pays for visitors' model calls inside a hard daily cap.
import { DurableObject } from "cloudflare:workers"; import { CLAUDE, ask, most, paid } from "./claude.js";
// Neurons per million tokens, from Cloudflare's price list. Only these models are allowed.
const MODELS = MODEL_TABLE;
const PER_DAY = +DAY_CAP, PER_VISITOR = +VISITOR_CAP, DOLLARS = +CLAUDE_CAP; // about twelve full games a day on the free AI, three per visitor. After that Claude answers, up to CLAUDE_CAP dollars a day, and then nothing does.
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET,POST,OPTIONS", "cache-control": "no-store" };
const say = (t, status) => new Response(t, { status, headers: { ...cors, "content-type": "text/plain;charset=utf-8" } });
// The allowance is used up: an ordinary chat answer that asks for the visitor's own key, with status 200. The model name tells the page that no AI wrote it.
export const SPENT = "allowance-used";
export function spent(content, stream) {
  const base = { id: "chatcmpl-" + crypto.randomUUID(), created: Date.now() / 1000 | 0, model: SPENT }, usage = { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 }, message = { role: "assistant", content };
  if (!stream) return Response.json({ ...base, object: "chat.completion", choices: [{ index: 0, message, finish_reason: "stop" }], usage }, { headers: cors });
  const line = o => `data: ${JSON.stringify({ ...base, object: "chat.completion.chunk", ...o })}\n\n`;
  return new Response(line({ choices: [{ index: 0, delta: message, finish_reason: null }] }) + line({ choices: [{ index: 0, delta: {}, finish_reason: "stop" }], usage }) + "data: [DONE]\n\n", { headers: { ...cors, "content-type": "text/event-stream" } });
}
export class Meter extends DurableObject {
  async today() { const s = this.ctx.storage, day = new Date().toISOString().slice(0, 10); if (await s.get("day") !== day) { await s.deleteAll(); await s.put({ day, all: 0, calls: 0 }); } return s; }
  // Books the estimate before the call, so many calls at once cannot pass the cap together.
  async take(who, n) { const s = await this.today(), all = await s.get("all") || 0, mine = await s.get("v:" + who) || 0; if (all + n > PER_DAY) return "day"; if (mine + n > PER_VISITOR) return "visitor"; await s.put({ all: all + n, ["v:" + who]: mine + n, calls: (await s.get("calls") || 0) + 1 }); return ""; }
  async settle(who, diff, day) { const s = await this.today(); if (await s.get("day") !== day) return; await s.put({ all: Math.max(0, (await s.get("all") || 0) + diff), ["v:" + who]: Math.max(0, (await s.get("v:" + who) || 0) + diff) }); }
  // The backup's own purse, in dollars. It books the most a call can cost, so the day can never go over. The visitor's share is the same one, whoever answers.
  async spend(who, n, usd) { const s = await this.today(), all = await s.get("usd") || 0, mine = await s.get("v:" + who) || 0; if (all + usd > DOLLARS || Date.now() < (await s.get("rest") || 0)) return "day"; if (mine + n > PER_VISITOR) return "visitor"; await s.put({ usd: all + usd, ["v:" + who]: mine + n, calls: (await s.get("calls") || 0) + 1, backup: (await s.get("backup") || 0) + 1 }); return ""; }
  async change(who, diff, usd, day, rest) { const s = await this.today(); if (await s.get("day") !== day) return; await s.put({ usd: Math.max(0, (await s.get("usd") || 0) + usd), ["v:" + who]: Math.max(0, (await s.get("v:" + who) || 0) + diff), ...(rest ? { rest: Date.now() + 600000 } : {}) }); }
  async look(who, spare) { const s = await this.today(), used = await s.get("all") || 0, usd = await s.get("usd") || 0, main = used < PER_DAY - 30, backup = spare && usd < DOLLARS - .005 && Date.now() > (await s.get("rest") || 0); return { mine: Math.round(await s.get("v:" + who) || 0), share: PER_VISITOR, used: Math.round(used), calls: await s.get("calls") || 0, cap: PER_DAY, open: main || backup, now: main ? "free" : backup ? CLAUDE : "off", backup: { calls: await s.get("backup") || 0, dollars: Math.round(usd * 1e4) / 1e4, cap: DOLLARS } }; }
}
// One visitor = one address. For IPv6 that is the whole /64 a home or phone gets, so changing the last half does not give a new share.
const near = ip => { if (!ip.includes(":")) return ip; const [a, b] = ip.split("::"), l = a.split(":").filter(Boolean), r = (b || "").split(":").filter(Boolean); return (b == null ? l : [...l, ...Array(Math.max(0, 8 - l.length - r.length)).fill("0"), ...r]).slice(0, 4).map(x => parseInt(x, 16) || 0).join(":"); };
const visitor = async req => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(new Date().toISOString().slice(0, 10) + PER_VISITOR + near(req.headers.get("cf-connecting-ip") || ""))))].slice(0, 9).map(x => x.toString(16).padStart(2, "0")).join("");
// Other origins may call this on purpose: each stall's own site uses it, and so does any site that loads the published agents. The daily and per-visitor caps bound the cost.
async function chat(req, env) {
  const raw = await req.text(); if (raw.length > 40000) return say("That message is too long.", 413);
  let b; try { b = JSON.parse(raw); } catch { return say("Bad request.", 400); }
  const m = MODELS[b.model]; if (!m) return say("This site only pays for: " + Object.keys(MODELS).join(", ") + ".", 400);
  const who = await visitor(req);
  const messages = (Array.isArray(b.messages) ? b.messages : []).map(x => ({ ...x, content: x.content ?? "" })); // the official runtime sends null next to tool calls; Cloudflare wants text
  const weighed = messages.at(-1)?.role === "tool" && messages.findLast(x => x.tool_calls)?.tool_calls.some(c => c.function?.name === "website_weigh_offer"); // one weighing per answer: after it, the model must speak
  const cost = (i, o) => (i * m.in + o * m.out) / 1e6, meter = env.METER.get(env.METER.idFromName("all")), guess = cost(raw.length / 3.5, 300);
  const tools = Array.isArray(b.tools) && b.tools.length ? b.tools : null, t = Date.now(), day = new Date(t).toISOString().slice(0, 10); let no = await meter.take(who, guess), c, use, by = b.model;
  if (no === "visitor") return spent("You have used your share of today's free AI. To keep going, add your own AI key: press AI key on the market square, or open AI model settings. Your browser sends it straight to your provider, never to this site.", b.stream);
  if (!no) try {
    const r = await env.AI.run(m.id, { messages, ...(tools ? { tools, tool_choice: weighed ? "none" : "auto" } : {}), max_tokens: 700, temperature: 0.7, ...(m.extra || {}) });
    c = r.choices?.[0]?.message || { content: r.response, tool_calls: r.tool_calls?.map((x, i) => ({ id: x.id || "call_" + i, type: "function", function: { name: x.name, arguments: typeof x.arguments === "string" ? x.arguments : JSON.stringify(x.arguments || {}) } })) };
    const u = r.usage || {}, n = cost(u.prompt_tokens || raw.length / 3.5, u.completion_tokens || 200); await meter.settle(who, n - guess, day); use = { prompt_tokens: u.prompt_tokens, completion_tokens: u.completion_tokens, neurons: Math.round(n * 10) / 10 };
  } catch (e) { await meter.settle(who, -guess, day); console.log("ai failed", m.id, String(e).slice(0, 300)); }
  if (!c && env.ANTHROPIC_API_KEY) { // the backup: only when the free AI is used up or did not answer. A game costs about a cent here and about 330 units there, so a visitor's share is three games either way.
    const book = most(raw), full = await meter.spend(who, guess, book);
    if (full === "visitor") return spent("You have used your share of today's free AI. To keep going, add your own AI key: press AI key on the market square, or open AI model settings. Your browser sends it straight to your provider, never to this site.", b.stream);
    if (full) no ||= full; else try {
      c = await ask(env.ANTHROPIC_API_KEY, { messages, tools, silent: weighed }); const u = c.usage, usd = paid(u), n = usd * 32000; await meter.change(who, n - guess, usd - book, day); by = CLAUDE; use = { prompt_tokens: u.input_tokens, completion_tokens: u.output_tokens, dollars: usd };
    } catch (e) { await meter.change(who, e.free ? -guess : 0, e.free ? -book : 0, day, e.rest); if (e.rest) no ||= "day"; console.log("backup failed", e.status || "", e.name, String(e.message).slice(0, 200)); }
  }
  if (!c) return no ? spent("Today's free AI allowance for this market is used up. To keep going, add your own AI key: press AI key on the market square, or open AI model settings. Your browser sends it straight to your provider, never to this site.", b.stream) : say("The AI did not answer. Try again in a moment.", 502);
  const calls = c.tool_calls?.length ? c.tool_calls.map((x, index) => ({ index, id: x.id || "call_" + index, type: "function", function: { name: x.function.name, arguments: x.function.arguments || "{}" } })) : null;
  const id = "chatcmpl-" + crypto.randomUUID(), base = { id, object: "chat.completion.chunk", created: t / 1000 | 0, model: by }, usage = { ...use, total_tokens: (use.prompt_tokens || 0) + (use.completion_tokens || 0), ms: Date.now() - t };
  const message = { role: "assistant", content: c.content || "", ...(calls ? { tool_calls: calls } : {}) }, finish_reason = calls ? "tool_calls" : "stop";
  if (!b.stream) return Response.json({ ...base, object: "chat.completion", choices: [{ index: 0, message, finish_reason }], usage }, { headers: cors });
  const line = o => `data: ${JSON.stringify(o)}\n\n`;
  return new Response(line({ ...base, choices: [{ index: 0, delta: message, finish_reason: null }] }) + line({ ...base, choices: [{ index: 0, delta: {}, finish_reason }], usage }) + "data: [DONE]\n\n", { headers: { ...cors, "content-type": "text/event-stream" } });
}
export default {
  async fetch(req, env) {
    const u = new URL(req.url), home = "/hackathons/street-market", p = u.pathname.startsWith(home) ? u.pathname.slice(home.length) : u.pathname; // the same Worker also answers under the portfolio address
    if (u.pathname === home) return Response.redirect(u.origin + home + "/" + u.search, 301);
    if (!p.startsWith("/v1/")) {
      const base = p === u.pathname ? "" : home; u.pathname = p; const r = await env.ASSETS.fetch(new Request(u, req)), to = r.headers.get("location");
      if (!base || !to?.startsWith("/")) return r; const h = new Headers(r.headers); h.set("location", base + to); return new Response(null, { status: r.status, headers: h }); // "/judges.html" goes to "/judges": keep the folder in front
    }
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    if (p === "/v1/chat/completions" && req.method === "POST") return chat(req, env);
    if (p === "/v1/models") return Response.json({ object: "list", data: Object.keys(MODELS).map(id => ({ id, object: "model" })) }, { headers: cors });
    if (p === "/v1/today") return Response.json(await env.METER.get(env.METER.idFromName("all")).look(await visitor(req), !!env.ANTHROPIC_API_KEY), { headers: cors });
    return say("Not found", 404);
  },
};
