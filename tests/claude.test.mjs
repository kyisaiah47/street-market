// The backup AI: message translation and the dollar stop. No network and no key needed.
import test from "node:test"; import assert from "node:assert/strict"; import { translate, most, paid, OUT } from "../workers/claude.js";
test("runtime messages become valid Claude messages", () => {
  const q = translate([{ role: "system", content: "You are the baker." }, { role: "system", content: "Answer in JSON." }, { role: "user", content: "£3 to swap?" }, { role: "assistant", content: "", tool_calls: [{ id: "a", function: { name: "website_weigh_offer", arguments: "{\"x\":1}" } }, { id: "b", function: { name: "look", arguments: "not json" } }] }, { role: "tool", tool_call_id: "a", content: "ok" }, { role: "tool", tool_call_id: "b", content: "" }], [{ type: "function", function: { name: "look", parameters: null } }]);
  assert.equal(q.system, "You are the baker.\n\nAnswer in JSON."); assert.deepEqual(q.messages.map(m => m.role), ["user", "assistant", "user"]);
  assert.deepEqual(q.messages[1].content, [{ type: "tool_use", id: "a", name: "website_weigh_offer", input: { x: 1 } }, { type: "tool_use", id: "b", name: "look", input: {} }]);
  assert.deepEqual(q.messages[2].content.map(c => c.tool_use_id), ["a", "b"]); assert.equal(q.tools[0].input_schema.type, "object");
});
test("the amount booked is never below the real price", () => {
  for (const raw of ["hi", "£".repeat(9000), "x".repeat(39000)]) assert.ok(most(raw) >= paid({ input_tokens: Buffer.byteLength(raw) + 1000, output_tokens: OUT }));
  assert.equal(most("£".repeat(30001)), Infinity, "longer prompts have a higher price, so they are refused");
});
