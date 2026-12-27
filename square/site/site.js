// The game on the square: what you see and touch. Rules live in core/, talking in talk.js, drawing in scene.js.
import * as sc from "./scene.js";
import { STALLS, START, FIRST } from "./core/stalls.js";
import { PITCHES, WORD, missing } from "./core/square.js";
import { EXTRAS } from "./core/bargain.js";
import { createGame } from "./core/game.js";
import { createTalk } from "./talk.js";
import { drawLetters } from "./messages.js";
const { $, V, wait, tween, clamp } = sc, body = document.body.classList, cv = $("c"), LABEL = { recorded: "Recorded AI, from an earlier game", app: "Written by the app, not the AI" };
const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const talk = createTalk({ letter: (l, all) => { $("wire").lastElementChild.textContent = all.length; if ($("post").open) drawLetters(talk); try { sessionStorage.setItem("letters", JSON.stringify(all.slice(-80))); } catch {} }, status: (s, why) => { $("ai").className = s; $("ai").innerHTML = s === "live" ? talk.mine ? "Live AI<span>, your key</span>" : "Live AI" : "AI is off"; $("ai").title = why || "Every owner answers from its own website"; if (s === "off") tip("The AI is off. Add your own key to turn it on. Until then the stalls use fixed rules.", 8000); } });
let game, asking = false, thinking = 0, started = false, skip = null, kb = null, tipOff, run = 0;
export function tip(t, ms = 4500) { const e = $("tip"); clearTimeout(tipOff); e.hidden = !t; body.toggle("tipped", !!t); if (t) { e.textContent = t; if (ms) tipOff = setTimeout(() => tip(""), ms); } }
function note(id) { const e = $("note"); if (!id) return e.classList.add("off"); const [a, b, c] = STALLS[id].note; e.children[1].textContent = STALLS[id].name; e.children[2].innerHTML = `${esc(a)} <u>${esc(b)}</u>`; e.children[3].textContent = c; e.classList.remove("off"); }
function focus(...ids) { V.focus = ids.filter(Boolean).length ? ids.filter(Boolean) : null; }
function bubble(id, text, small, waiting) { const e = $("bubble"); V.speaker = id || null; e.hidden = !id; if (!id) return; e.firstElementChild.textContent = text; e.lastElementChild.hidden = !small; e.lastElementChild.textContent = small || ""; e.classList.toggle("wait", !!waiting); e.classList.remove("pop"); void e.offsetWidth; e.classList.add("pop"); sc.bubble(); }
const linger = ms => new Promise(r => { const t = setTimeout(done, ms); function done() { clearTimeout(t); skip = null; r(); } skip = done; });
const quiet = () => { V.speaker = null; $("bubble").hidden = true; focus(); };
function till(bump) { const G = game.G, e = $("till"), h = [G.gifts.hands && "2 helpers", G.gifts.sign && "1 big sign"].filter(Boolean); if (G.gifts.hands === 1) h[0] = "2 helpers, once"; else if (G.gifts.hands > 1) h[0] = "2 helpers, twice"; e.hidden = false; e.innerHTML = `£${G.purse} to spend<span>${h.length ? "<i> · </i>" + h.join(" · ") : ""}</span>`; if (bump) { e.classList.remove("bump"); void e.offsetWidth; e.classList.add("bump"); } }
const mmss = n => `${Math.floor(Math.ceil(n) / 60)}:${String(Math.ceil(n) % 60).padStart(2, "0")}`;
const clock = left => { $("clock").textContent = `${mmss(left)} to open`; $("clock").classList.toggle("hot", left <= 30); };
// Asks a stall. The three dots show while its site thinks, and the market clock waits.
async function turn(id, offer, text, o) { const me = run; thinking++; bubble(id, "…", "", true); if (!V.focus) focus(id); else if (!V.focus.includes(id)) focus(...V.focus.slice(-1), id); try { return await talk.turn(id, offer, text, o); } finally { thinking--; if (me === run && V.speaker === id) $("bubble").classList.remove("wait"); } }
const show = {
  async say(id, r, to) { focus(id, to); body.add("talk"); note(null); tip(""); bubble(id, r.say, LABEL[r.mode]); sc.thud(230, .05, .07); await linger(900 + 230 * r.say.split(/\s+/).length); if (!to) { quiet(); body.remove("talk"); } },
  choose({ s, who, want, gap, extra, own, canPay, canAsk, left, promised, gifts }) {
    const S = STALLS[s], A = who && STALLS[who], G = game.G, e = $("card"), low = V.stalls[s].y > sc.set().h * .66, gift = extra ? (extra === "hands" ? "lend two helpers" : "lend the big sign") : "";
    body.add("talk"); e.classList.toggle("up", low); focus(s, who);
    e.innerHTML = `<h2>${esc(S.owner)} wants ${want ? "£" + want : ""}${want && extra ? " and " : ""}${extra ? esc(EXTRAS[extra].replace(/ to carry the stall| pointing to the stall/, "")) : ""}</h2><p>${A ? own ? `${esc(A.owner)} pays £${own}. ` : `${esc(A.owner)} has offered no money. ` : ""}You have £${left}${promised ? ` left, after the £${promised} you promised` : ""}.${canPay ? "" : extra && gifts < 1 ? ` Your ${extra === "hands" ? "helpers are" : "sign is"} already busy.` : " That is not enough."}</p><div class="row"><button class="go" data-p="pay" ${canPay ? "" : "disabled"}>${gap ? `Pay ${own ? "the other " : ""}£${gap}` : ""}${gap && gift ? " and " : ""}${gap ? gift : gift ? gift[0].toUpperCase() + gift.slice(1) : "Agree"}</button>${who ? `<button class="go light" data-p="ask" ${canAsk ? "" : "disabled"}>${canAsk ? `Let ${esc(A.owner)} haggle` : `${esc(A.owner)} has no more`}</button>` : ""}<button class="go light" data-p="walk">Walk away</button></div>`;
    e.hidden = false; e.querySelector("button:not(:disabled)").focus({ preventScroll: true });
    return new Promise(r => { game.answer = r; e.onclick = ev => { const p = ev.target.closest("[data-p]"); if (!p || p.disabled) return; e.hidden = true; game.answer = null; sc.thud(180, .12, .08); if (p.dataset.p === "walk") { quiet(); body.remove("talk"); } cv.focus({ preventScroll: true }); r(p.dataset.p); }; });
  },
  // The rules of this web: name the other sites and what they will get, and wait for a yes. Asked once per visit.
  allow(id, to) {
    if (sessionStorage.getItem("allow")) return true; const e = $("card"), who = Object.keys(STALLS).find(s => s !== id && game.G.at[s] === to) || id; body.add("talk"); e.classList.toggle("up", V.stalls[who].y > sc.set().h * .66); focus(who, id); tip("");
    e.innerHTML = `<h2>May the square call ${esc(STALLS[who].owner)}?</h2><p>Every owner is an AI agent on its own website, like <b style="white-space:nowrap">${esc(new URL(talk.site(who)).host)}</b>. Only the offer and the words spoken go to these eight sites.</p><div class="row"><button class="go" data-p="allow">Yes, start talking</button><button class="go light" data-p="no">Not now</button></div>`;
    e.hidden = false; e.querySelector("button").focus({ preventScroll: true }); thinking++;
    return new Promise(r => { const done = ok => { thinking--; e.hidden = true; game.answer = null; quiet(); body.remove("talk"); if (ok) sessionStorage.setItem("allow", "1"); cv.focus({ preventScroll: true }); r(ok); }; game.answer = () => done(false); e.onclick = ev => { const p = ev.target.closest("[data-p]")?.dataset.p; if (p) done(p === "allow"); }; });
  },
  home: id => (V.arrows = [], sc.home(id)),
  async plan(c) { const two = c.length === 2 && c[1][1] === V.stalls[c[0][0]].pitch; V.hint = null; note(null); tip(""); V.arrows = c.map(([s, p]) => ({ q: sc.swing(sc.pitchAt(V.stalls[s].pitch), sc.pitchAt(p), two), to: p, k: 0, fade: 1 })); await tween(650, k => V.arrows.forEach(a => a.k = k)); },
  async stuck(id, h, why, secs) { V.arrows = []; tip(why === "cooling" ? `${STALLS[h].owner} is cross and needs ${secs} seconds to cool down. Or try another spot.` : "There is no spot left where they could go. Try another one."); },
  async retry(s) { quiet(); body.remove("talk"); tip(`${STALLS[s].owner} won't go there. Looking for another way…`, 2600); await wait(700); },
  async failed(id, f) { quiet(); body.remove("talk"); V.arrows = []; if (f.s && V.stalls[f.s]) V.stalls[f.s].shake = 1; tip(f.fail === "walk" ? "No deal. Nobody moves." : f.s ? `${STALLS[f.s].owner} said no. Try another spot.` : "No deal."); },
  async fault(id, t) { quiet(); body.remove("talk"); V.arrows = []; tip(t); },
  async swap(moves) {
    quiet(); till(true); const two = moves.length === 2 && moves[1][1] === V.stalls[moves[0][0]].pitch; await Promise.all(moves.map(([s]) => sc.plugIn(s, 0)));
    tween(700, k => V.arrows.forEach(a => a.fade = 1 - k)).then(() => V.arrows = []); await Promise.all(moves.map(([s, p], i) => sc.travel(s, p, i * 110, two)));
    for (const [s, p] of moves) if (sc.hasCable(s) && PITCHES[p].plug) await sc.plugIn(s); body.remove("talk"); sc.thud(523, .1, .16); setTimeout(() => sc.thud(784, .1, .3), 110);
  },
  async arrive(id, p) { V.mark = null; note(null); tip(`${STALLS[id].name} turns up late and takes the last free spot.`); await sc.driveIn(id, p); await wait(500); },
  async trouble(id, all) {
    V.mark = id; note(id); body.remove("talk"); quiet(); const first = !game.G.deals.length && id === FIRST; if (first) { V.hint = [FIRST, "plug"]; sc.hintFrom(started ? 5000 : 700); if (!started) tip("Drag the ice cream cart to the plug.", innerWidth > 700 ? 0 : 8000); }
    if (id === "flower" && !show.sun) { show.sun = true; const h = V.hour; tip("Watch the shade leave the flowers.", 6500); await tween(1700, k => sc.setHour(h + (12 - h) * k)); await wait(1300); if (!V.sunHeld) await tween(700, k => sc.setHour(12 + (8 - 12) * k)); }
    if (id === "coffee" && !show.big) { show.big = true; tip("Last one! It needs a bigger swap.", 6000); }
  },
  clock,
  async end(r) { if (r.ok) await won(r); else await lost(r); },
};
const and = l => l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " and " + l.at(-1);
const plan = at => Object.entries(at).sort(([a, p], [b, q]) => missing(STALLS[b].needs, q).length - missing(STALLS[a].needs, p).length).map(([s, p]) => { const S = STALLS[s], lack = missing(S.needs, p); return `<tr><td>${esc(S.name)}</td><td>${esc(PITCHES[p].say.replace(/^the /, "").replace(/^./, c => c.toUpperCase()))}<small class="${lack.length ? "no" : ""}">${lack.length ? "Has no " + lack.map(n => WORD[n].replace(/^(a|the) /, "")).join(" or ") : S.needs.length ? "Has " + S.needs.map(n => WORD[n]).join(" and ") : "Happy anywhere"}</small></td></tr>`; }).join("");
function ending(title, text, r) {
  const paid = game.G.start - r.purse, signed = r.deals.reduce((n, d) => n + d.parts.length, 0), live = talk.letters.slice(game.from).filter(l => l.mode === "live").length;
  $("end").innerHTML = `<h2>${title}</h2><p>${text}</p><table>${plan(r.at)}</table><p>${r.deals.length ? `${signed} signed ${signed === 1 ? "handshake" : "handshakes"}, each checked against the key on that stall's own website. You spent £${paid}.` : "No deals were made."} ${live} live AI ${live === 1 ? "answer" : "answers"}.</p><div class="row"><button class="go" data-e="again">${r.ok ? "Play again" : "Try again"}</button><button class="go light" data-e="own">Plan your own market</button><button class="go light" data-e="post">What they really said</button></div>`;
  $("end").hidden = false; $("end").querySelector("button").focus({ preventScroll: true });
}
async function won(r) {
  V.mark = null; V.hint = null; note(null); tip("Everyone has the right spot. The market opens!", 5200); body.add("talk"); $("clock").textContent = "Open!"; $("clock").classList.remove("hot"); V.rush = true; sc.shoppers(true); [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => sc.thud(f, .1, .5), i * 150)); const h = V.hour; await tween(600, k => sc.setHour(h + (7 - h) * k)); await tween(4600, k => sc.setHour(7 + 6 * k)); await wait(500); ending("The market is open", `Everybody can trade until 13:00. You were done with ${mmss(r.left)} to spare.`, r);
}
const WOE = { plug: "Your machine has no power, so you cannot open.", tap: "You have no tap to rinse the ice, so you cannot sell fish.", shade: "The sun has reached your stall and everything is wilting.", wide: "You do not fit." }, SAD = { plug: "No power. I can't open.", tap: "No tap, no fish today.", shade: "My flowers are wilting.", wide: "I don't fit here." };
async function lost(r) {
  V.mark = null; V.hint = null; note(null); quiet(); body.add("talk"); tip("Too late. The bell rings and the shoppers are here.", 4000); $("clock").textContent = "Too late"; sc.thud(196, .3, 1.2); setTimeout(() => sc.thud(147, .3, 1.4), 400); const h = V.hour; await tween(2600, k => sc.setHour(h + (11 - h) * k));
  const asks = r.bad.map(s => { const n = missing(STALLS[s].needs, r.at[s])[0]; return !sessionStorage.getItem("allow") ? { say: SAD[n], mode: "app" } : talk.chat(s, `The market has opened and nobody found you the right spot. ${WOE[n]} Shout one short sentence, at most 12 words, about how your morning is going. Plain words only, no JSON.`, SAD[n]); });
  for (const [i, s] of r.bad.entries()) { tween(900, k => V.stalls[s].shut = k); focus(s); bubble(s, "…", "", true); const a = await asks[i]; bubble(s, a.say, LABEL[a.mode]); await linger(1100 + 230 * a.say.split(/\s+/).length); } quiet(); await wait(300);
  ending("Too late", `${r.bad.length === 1 ? "One stall" : r.bad.length + " stalls"} could not open. ${and(r.bad.map(s => STALLS[s].name))} ${r.bad.length === 1 ? "goes" : "go"} home with nothing.`, r);
}
export function start() {
  run++; game?.quit(); game?.answer?.("walk"); $("card").hidden = $("end").hidden = true; body.remove("talk"); quiet(); show.sun = show.big = false; V.rush = false; sc.shoppers(false); started = false; kb = null; sc.place(START); sc.setHour(8);
  const seconds = +new URLSearchParams(location.search).get("seconds") || 180, me = run, gate = fn => (...a) => me === run ? fn(...a) : new Promise(() => {}); // an old game can never draw on a new one
  game = createGame({ turn: gate(turn), show: Object.fromEntries(Object.entries(show).filter(([, f]) => typeof f === "function").map(([k, f]) => [k, gate(f)])), seconds, verify: talk.verify, id: crypto.randomUUID().slice(0, 8) }); game.from = talk.letters.length; clock(seconds); till(); V.fits = (id, p) => !missing(STALLS[id].needs, p).length && game.G.at[id] !== p; game.settle(); window.market = { game, talk, V, sc };
}
const go = () => { if (!started) { started = true; if (V.hint) tip(""); } }, free = () => !asking && !game.G.busy && !game.G.over;
setInterval(() => { if (started && !thinking && !document.hidden && !$("post").open && !$("plan").open && !game.G.over) game.tick(game.G.busy ? .125 : .25); }, 250);
// ---- hands
const at = e => sc.toWorld(e.clientX, e.clientY);
cv.addEventListener("pointerdown", e => { if (skip) return skip(); if (!free() || V.held) return; const [x, y] = at(e), s = sc.hit(x, y); if (!s) return; go(); kb = null; cv.setPointerCapture(e.pointerId); const b = sc.put(s.id); V.held = { id: s.id, fx: (x - b.x) / b.w, fy: (y - b.y) / b.h, far: 0, x, y, px: x, py: y }; cv.classList.add("held"); note(s.id); sc.thud(150, .08, .06); if (V.cables[s.id]) sc.plugIn(s.id, 0); const h = V.held; tween(130, k => { if (V.held === h) { s.lift = 30 * k; sc.follow([h.px, h.py]); } }); });
cv.addEventListener("pointermove", e => { const h = V.held, [x, y] = at(e); if (!h || kb) { cv.style.cursor = !h && free() && sc.hit(x, y) ? "grab" : ""; return; } h.px = x; h.py = y; h.far = Math.max(h.far, Math.hypot(x - h.x, y - h.y)); sc.follow([x, y]); });
async function let_go(cancel) { const h = V.held; if (!h) return; V.held = null; cv.classList.remove("held"); const s = V.stalls[h.id], to = h.near; if (!cancel && to && to !== s.pitch && (kb || h.far > 14)) { kb = null; if (!sessionStorage.getItem("allow")) { const g = game; asking = true; V.hint = null; sc.home(h.id); const yes = await show.allow(h.id, to); asking = false; if (g !== game) return; if (!yes) return void game.settle(); } V.hint = null; await game.drop(h.id, to); } else { const tapped = h.far <= 14 && !kb; kb = null; await sc.home(h.id); if (!tapped && V.mark) note(V.mark); } if (sc.hasCable(h.id) && PITCHES[V.stalls[h.id].pitch].plug) sc.plugIn(h.id); }
cv.addEventListener("pointerup", () => !kb && let_go()); cv.addEventListener("pointercancel", () => !kb && let_go(true));
// ---- keys: arrows choose, Enter picks up and drops, Escape puts back
let chosen = null; const say2 = t => $("bubble").hidden && ($("tip").hidden = false, tip(t, 5000));
const nearest = (from, list, key) => { const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key]; return list.map(([k, p]) => { const x = p[0] - from[0], y = p[1] - from[1], a = x * d[0] + y * d[1], b = Math.abs(x * d[1]) + Math.abs(y * d[0]); return [k, a > 8 ? a + b * 2 + (b > a * 1.2 ? 5000 : 0) : Infinity]; }).filter(q => q[1] < Infinity).sort((a, b) => a[1] - b[1])[0]?.[0]; };
cv.addEventListener("keydown", e => {
  if (skip && [" ", "Enter"].includes(e.key)) { e.preventDefault(); return skip(); } if (!free()) return;
  if (e.key.startsWith("Arrow")) { e.preventDefault(); go(); const spots = Object.entries(sc.set().pitch); if (kb) { const p = nearest(sc.pitchAt(V.held.near), spots, e.key); if (p) { V.held.near = p; say2(PITCHES[p].say.replace(/^t/, "T") + (V.fits(kb, p) ? ". This works." : ".")); } } else { const all = Object.values(V.stalls).map(s => [s.id, [s.x, s.y]]); chosen = chosen ? nearest([V.stalls[chosen].x, V.stalls[chosen].y], all, e.key) || chosen : V.mark || all[0][0]; for (const s of Object.values(V.stalls)) s.pick = s.id === chosen ? 1 : 0; note(chosen); say2(`${STALLS[chosen].name}. ${STALLS[chosen].note.join(" ")}`); } }
  else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (kb) { for (const s of Object.values(V.stalls)) s.pick = 0; let_go(); } else if (chosen) { go(); kb = chosen; V.held = { id: kb, near: V.stalls[kb].pitch, far: 99 }; tween(130, k => V.stalls[kb] && (V.stalls[kb].lift = 30 * k)); } }
  else if (e.key === "Escape" && kb) let_go(true);
});
cv.addEventListener("blur", () => { if (kb) let_go(true); for (const s of Object.values(V.stalls)) s.pick = 0; });
// ---- the sun
const sun = $("sun"), hourAt = x => { const b = $("track").getBoundingClientRect(); return 7 + 6 * clamp((x - b.left) / b.width); };
sun.addEventListener("pointerdown", e => { sun.setPointerCapture(e.pointerId); V.sunHeld = true; }); sun.addEventListener("pointermove", e => V.sunHeld && sc.setHour(hourAt(e.clientX))); for (const n of ["pointerup", "pointercancel"]) sun.addEventListener(n, () => V.sunHeld = false);
sun.addEventListener("keydown", e => { const d = { ArrowLeft: -.5, ArrowDown: -.5, ArrowRight: .5, ArrowUp: .5 }[e.key]; if (d) { e.preventDefault(); sc.setHour(V.hour + d); } });
// ---- everything else
$("wire").onclick = () => { drawLetters(talk); $("post").showModal(); }; $("mykey").onclick = async () => { $("wire").onclick(); await talk.ready; const s = document.querySelector("#agent-app .ns-settings"), k = $("ns-key"); if (!s || !k) return; s.open = true; s.scrollIntoView({ block: "start" }); k.focus({ preventScroll: true }); };
$("hush").onclick = e => { const q = e.currentTarget.getAttribute("aria-pressed") !== "true"; e.currentTarget.setAttribute("aria-pressed", q); e.currentTarget.textContent = q ? "Sound off" : "Sound on"; sc.hush(q); };
const own = async () => (await import("./own.js")).open(talk); $("own").onclick = own;
$("end").onclick = e => { const k = e.target.closest("[data-e]")?.dataset.e; if (k === "again") start(); if (k === "own") own(); if (k === "post") $("wire").onclick(); };
document.addEventListener("click", e => { if (e.target.closest("[data-close]")) e.target.closest("dialog").close(); });
let rs; addEventListener("resize", () => { clearTimeout(rs); rs = setTimeout(sc.setup, 120); });
await sc.setup(); start(); requestAnimationFrame(sc.frame); document.fonts.ready.then(() => sc.bubble());
if (location.hash === "#own") own();
