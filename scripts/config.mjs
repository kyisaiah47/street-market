export const HOST = process.env.MARKET_HOST || "kyisaiah47.workers.dev";
export const squareUrl = `https://${process.env.SQUARE_NAME || "street-market"}.${HOST}`;
export const stallUrl = s => `https://${s.net.replaceAll("_", "-")}-ob.${HOST}`;
export const DAY_CAP = +(process.env.DAY_CAP || 4000); // neurons a day for this app, about twelve full games. The account gets 10,000 a day free for everything it runs and is billed beyond that, so 6,000 stay clear for the rest.
export const CLAUDE_CAP = +(process.env.CLAUDE_CAP || 1); // dollars a day for the backup, Claude Haiku 5.5. The square stops asking it before a call could pass this.
export const VISITOR_CAP = +(process.env.VISITOR_CAP || 1050); // about three full games each
export const MODELS = {
  "openai/gpt-oss-20b": { id: "@cf/openai/gpt-oss-20b", in: 18182, out: 27273, extra: { reasoning_effort: "low" } },
  "openai/gpt-oss-120b": { id: "@cf/openai/gpt-oss-120b", in: 31818, out: 68182, extra: { reasoning_effort: "low" } },
  "google/gemma-4-26b-a4b-it": { id: "@cf/google/gemma-4-26b-a4b-it", in: 9091, out: 27273, extra: { chat_template_kwargs: { enable_thinking: false } } },
  "zai-org/glm-4.7-flash": { id: "@cf/zai-org/glm-4.7-flash", in: 5500, out: 36400, extra: { chat_template_kwargs: { enable_thinking: false } } },
};
