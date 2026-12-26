// The one tool of a stall's agent. It asks this stall's own server, which alone knows the owner's limits.
const PITCHES = { tap: "by the tap", top: "shady, under the trees", gate: "wide, by the cafe, near the plug", plug: "in front of the plug", mid: "middle of the square", bl: "front left", bm: "front middle", br: "wide, front right" };
const FAVOURS = ["hands", "sign", "cone", "breakfast", "crate"];
export function weighOffer(extra = {}) {
  return {
    name: "weigh_offer",
    description: "Weigh an offer to move to another spot against the owner's private limits. Returns the moves you may make now. If the square sent the offer, call it with no arguments. If a visitor made the offer in chat, pass the spot and the pounds they offer you.",
    effect: "read",
    inputSchema: { type: "object", additionalProperties: false, properties: { to: { type: "string", enum: Object.keys(PITCHES), description: "The spot the visitor wants you to take: " + Object.entries(PITCHES).map(([k, v]) => `${k} = ${v}`).join("; ") }, money: { type: "integer", minimum: 0, maximum: 40, description: "Pounds you receive." }, favour: { type: "string", enum: FAVOURS, description: "Only for a visitor in chat: hands = two helpers, sign = a big sign, cone = an ice cream, breakfast = a hot breakfast, crate = a box of fish." } } },
    slyData: { reads: ["offer"], writes: ["slips"] },
    async execute(args, context) {
      const offer = context?.slyData?.offer || (args.to ? { visitor: true, to: args.to, money: args.money || 0, get: args.favour ? [args.favour] : [] } : null);
      if (!offer) return { ok: false, reason: "There is no offer on the table. Ask which spot they mean and what they pay." };
      const r = await fetch(new URL("/weigh", import.meta.url), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(offer) });
      const a = await r.json();
      if (!r.ok) return { ok: false, reason: a.error || "The owner is not answering." };
      return { ok: true, verdict: a.verdict, moves: a.moves.map(({ id, means }) => ({ id, means })), now: 'Pick one move and answer with {"move":"<id>","say":"<your words>"}. Do not weigh again.', sly_data: { slips: a } };
    },
    ...extra,
  };
}
