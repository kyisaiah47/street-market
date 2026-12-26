// Builds the square and the eight stall sites into dist/. Each stall gets its own folder, its own network file and its own copy of the official runtime.
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { STALLS } from "../core/stalls.js";
import { stallNetwork, manifest } from "../stall/network.mjs";
import { squareNetwork } from "../square/network.mjs";
import { squareUrl, stallUrl } from "./config.mjs";
const root = new URL("../", import.meta.url).pathname, kit = process.env.AGENTIC_WEB || "/tmp/oaw-src/aw", tool = kit + "/skills/agentify-website";
const j = o => JSON.stringify(o, null, 2) + "\n";
const headers = net => ["agent-manifest.json", `${net}.network.json`, "links.json", "agent-mcp.json", ".well-known/nsdeploy.json", ".well-known/nsdeploy-agent.json"].map(f => `/${f}\n  Access-Control-Allow-Origin: *\n`).join("") + "/runtime/sandbox-worker.js\n  Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'\n";
const section = (await readFile(tool + "/templates/assistant-section.html", "utf8")).replace(/<!--[\s\S]*?-->\n/, "");
async function site(out, net, network, man, files) {
  await rm(out, { recursive: true, force: true }); await mkdir(out, { recursive: true });
  await cp(tool + "/runtime", out + "/runtime", { recursive: true }); await cp(tool + "/templates/assistant.css", out + "/assistant.css");
  for (const [from, to] of files) await cp(root + from, `${out}/${to}`, { recursive: true });
  await writeFile(`${out}/${net}.hocon`, j(network)); await writeFile(out + "/agent-manifest.json", j(man)); await writeFile(out + "/links.json", j({ version: 1, networks: { [net]: {} } })); await writeFile(out + "/_headers", headers(net));
  const log = execFileSync("node", [tool + "/scripts/build_network.mjs", `${out}/${net}.hocon`, "--manifest", out + "/agent-manifest.json"], { encoding: "utf8" });
  if (/^ERROR/m.test(log)) console.log(net + "\n" + log);
}
const fill = (html, v) => html.replace(/\{\{(\w+)\}\}/g, (_, k) => v[k]);
const page = await readFile(root + "stall/index.html", "utf8");
const only = process.argv[2];
for (const [id, s] of Object.entries(STALLS)) {
  if (only && only !== id && only !== "stalls") continue;
  const n = stallNetwork(id, s), front = n.tools[0].name, out = `${root}dist/stalls/${id}`;
  await site(out, s.net, n, manifest(s.net, front, s.name, n.metadata.description, n.metadata.sample_queries, { router: squareUrl + "/v1", actions: ["weigh_offer"], colour: s.colour }), [["stall/site.js", "site.js"], ["stall/site-actions.js", "site-actions.js"], ["stall/weigh-offer.js", "weigh-offer.js"], ["stall/stall.css", "stall.css"], ["stall/bridge/bridge-actions.js", "bridge/bridge-actions.js"]]);
  await writeFile(out + "/index.html", fill(page, { ...s, id, square: squareUrl, colour: s.colour, chat: section.replace(/Ask <Site name>/, `Haggle with ${s.owner}`).replace(/TODO:[^<]*/, `Ask for a move, and offer pounds or a favour. ${s.owner} knows what it is worth and won't tell you.`).replace(/<p class="assistant-note">[^<]*/, '<p class="assistant-note">Your messages go to the AI model shown in the settings below, or to Claude Haiku 5.5 when the free AI is used up. The market pays for it inside a small daily limit.') }));
}
if (!only || only === "square") {
  const peers = Object.values(STALLS).map(s => stallUrl(s)), n = squareNetwork(STALLS, stallUrl), out = root + "dist/square";
  await site(out, "street_market", n, manifest("street_market", "market_clerk", "Street Market", n.metadata.description, n.metadata.sample_queries, { router: squareUrl + "/v1", peers, actions: ["check_spot", "plan_market"] }), [["square/site", "."], ["core", "core"]]);
  const html = await readFile(root + "square/site/index.html", "utf8"); await writeFile(out + "/index.html", html.replace("{{chat}}", section.replace(/Ask <Site name>/, "Ask the market clerk").replace(/TODO:[^<]*/, "The clerk can carry an offer to any stall. Each stall answers from its own site.").replace(/<p class="assistant-note">[^<]*/, '<p class="assistant-note">Your messages go to the AI model shown in the settings below, or to Claude Haiku 5.5 when the free AI is used up. The market pays for it inside a small daily limit.')));
  await writeFile(out + "/addresses.js", `export const ADDRESS = ${j(Object.fromEntries(Object.entries(STALLS).map(([id, s]) => [id, `${stallUrl(s)}/${s.net}`])))}`);
}
console.log("built", only || "all");
