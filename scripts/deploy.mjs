// Puts the test square and the eight stall sites on their own addresses. Limits and signing keys go up as Worker secrets and never into the site files.
import { execFile } from "node:child_process"; import { promisify } from "node:util"; import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { STALLS } from "../core/stalls.js"; import { squareUrl, stallUrl, MODELS, DAY_CAP, VISITOR_CAP, CLAUDE_CAP } from "./config.mjs";
const run = promisify(execFile), root = new URL("../", import.meta.url).pathname, account_id = process.env.CLOUDFLARE_ACCOUNT_ID || readFileSync(root + "private/account.txt", "utf8").trim(), what = process.argv[2] || "all", tmp = root + "private/deploy"; mkdirSync(tmp, { recursive: true });
const keysFile = root + "private/keys.json", keys = existsSync(keysFile) ? JSON.parse(readFileSync(keysFile)) : {}, limits = JSON.parse(readFileSync(root + "private/limits.json"));
for (const id of Object.keys(STALLS)) if (!keys[id]) { const k = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]); const { kty, crv, x, y, d } = await crypto.subtle.exportKey("jwk", k.privateKey); keys[id] = { kty, crv, x, y, d }; }
writeFileSync(keysFile, JSON.stringify(keys), { mode: 0o600 });
const name = u => new URL(u).hostname.split(".")[0], common = { account_id, compatibility_date: "2026-12-01", workers_dev: true, preview_urls: false };
async function up(cfg, secrets) {
  const f = `${tmp}/${cfg.name}.json`, s = `${tmp}/${cfg.name}.secret.json`; writeFileSync(f, JSON.stringify(cfg)); if (secrets) writeFileSync(s, JSON.stringify(secrets), { mode: 0o600 });
  try { await run("npx", ["--yes", "wrangler@4", "deploy", "-c", f, ...(secrets ? ["--secrets-file", s] : [])], { cwd: root, maxBuffer: 1e8 }); console.log("up", cfg.name); } catch (e) { console.log("FAILED", cfg.name, (e.stderr || e.stdout || String(e)).slice(-900)); process.exitCode = 1; } finally { if (secrets) rmSync(s, { force: true }); }
}
// The backup AI is optional. Give the path of a file with the key; it goes up as a Worker secret and nowhere else.
const claude = process.env.ANTHROPIC_KEY_FILE ? readFileSync(process.env.ANTHROPIC_KEY_FILE, "utf8").trim() : "";
const jobs = [];
if (["all", "square"].includes(what)) jobs.push(() => up({ ...common, name: name(squareUrl), main: root + "workers/square.js", assets: { directory: root + "dist/square", binding: "ASSETS", run_worker_first: ["/v1/*"] }, ai: { binding: "AI" }, define: { MODEL_TABLE: JSON.stringify(MODELS), DAY_CAP: JSON.stringify(DAY_CAP), VISITOR_CAP: JSON.stringify(VISITOR_CAP), CLAUDE_CAP: JSON.stringify(CLAUDE_CAP) }, durable_objects: { bindings: [{ name: "METER", class_name: "Meter" }] }, migrations: [{ tag: "v1", new_sqlite_classes: ["Meter"] }] }, claude ? { ANTHROPIC_API_KEY: claude } : undefined));
for (const [id, s] of Object.entries(STALLS)) if (["all", "stalls", id].includes(what)) jobs.push(() => up({ ...common, name: name(stallUrl(s)), main: root + "workers/stall.js", vars: { STALL: id }, assets: { directory: `${root}dist/stalls/${id}`, binding: "ASSETS", run_worker_first: ["/weigh", "/key.json"] } }, { LIMITS: JSON.stringify(limits[id]), SIGN_KEY: JSON.stringify(keys[id]) }));
await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await jobs.shift()(); }));
