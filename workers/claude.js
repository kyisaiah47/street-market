// The backup voice: Claude Haiku 5.5, used when the free daily AI is used up or does not answer. It has its own hard stop in dollars.
import Anthropic from "@anthropic-ai/sdk";
export const CLAUDE = "claude-haiku-5-5", OUT = 700;
const IN$ = 0.10 / 1e6, OUT$ = 0.50 / 1e6; // dollars per token for prompts up to 100,000 tokens. Longer ones cost more, so they are refused below.
const bytes = t => new TextEncoder().encode(t).length;
// The most one call can cost. A token is never shorter than one byte, so bytes plus some room for the tool wrapper is a true upper limit.
export const most = raw => bytes(raw) > 60000 ? Infinity : (bytes(raw) + 1600) * IN$ + OUT * OUT$;
export const paid = u => ((u.input_tokens || 0) + 1.25 * (u.cache_creation_input_tokens || 0) + 0.1 * (u.cache_read_input_tokens || 0)) * IN$ + (u.output_tokens || 0) * OUT$;
// The page speaks the chat format of the official runtime. Claude wants system text apart, and tool answers inside a user turn.
export function translate(messages, tools) {
  const text = c => typeof c === "string" ? c : Array.isArray(c) ? c.map(p => p.text || "").join("\n") : "", out = [], system = [];
  const put = (role, block) => { const l = out.at(-1); if (l?.role === role) l.content.push(block); else out.push({ role, content: [block] }); };
  for (const m of messages) {
    const t = text(m.content);
    if (m.role === "system" || m.role === "developer") { if (t.trim()) system.push(t); }
    else if (m.role === "tool") put("user", { type: "tool_result", tool_use_id: m.tool_call_id, content: t });
    else if (m.role === "assistant") { if (t.trim()) put("assistant", { type: "text", text: t }); for (const c of m.tool_calls || []) { let input = {}; try { input = JSON.parse(c.function.arguments || "{}"); } catch {} put("assistant", { type: "tool_use", id: c.id, name: c.function.name, input }); } }
    else if (t.trim()) put("user", { type: "text", text: t });
  }
  return { system: system.join("\n\n"), messages: out, tools: (tools || []).map(({ function: f }) => ({ name: f.name, description: f.description || "", input_schema: f.parameters?.type ? f.parameters : { type: "object", properties: {} } })) };
}
// Without this it sometimes explains a tool field instead of calling the tool.
const HINT = "\n\nCall a tool straight away, with no words before it. If a value does not fit a tool field, leave that field out. After a tool result, give only the final answer in the form asked for.";
// One answer, no retries: a retry could cost money the meter did not book. e.free is true when we know the failed call was not billed.
export async function ask(key, { messages, tools, silent }) {
  const q = translate(messages, tools), client = new Anthropic({ apiKey: key, maxRetries: 0, timeout: 18000 });
  try {
    const r = await client.messages.create({ model: CLAUDE, max_tokens: OUT, thinking: { type: "disabled" }, output_config: { effort: "low" }, ...(q.system ? { system: q.system + (q.tools.length ? HINT : "") } : {}), messages: q.messages, ...(q.tools.length ? { tools: q.tools, tool_choice: silent ? { type: "none" } : { type: "auto", disable_parallel_tool_use: true } } : {}) });
    const calls = r.stop_reason === "tool_use" ? r.content.filter(b => b.type === "tool_use").map(b => ({ id: b.id, type: "function", function: { name: b.name, arguments: JSON.stringify(b.input || {}) } })) : [];
    return { content: r.stop_reason === "refusal" ? "" : r.content.filter(b => b.type === "text").map(b => b.text).join(""), ...(calls.length ? { tool_calls: calls } : {}), usage: r.usage };
  } catch (e) {
    e.free = e instanceof Anthropic.APIError && typeof e.status === "number"; // the server answered with an error, so nothing was made or billed
    e.rest = e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError || e.status === 402 || /credit|billing|usage limit/i.test(e.message || ""); // no credit or no key: stop asking for a while
    throw e;
  }
}
