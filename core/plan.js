// The planner for a real market. Plain code: it finds the fewest moves, and says exactly why when no plan can work. No AI in here.
// stall: { id, name, needs: { plug, tap, wide, shade: hour or 0 }, apart: [ids], stay, at: pitch id or null }   pitch: { id, name, plug, tap, wide, shade: hour the sun arrives (0 = no shade, 24 = all day), x, y }
export const NEED = { plug: "a plug", tap: "a tap", wide: "a wide pitch", shade: "shade" };
export const hourText = h => h >= 24 ? "all day" : `until ${Math.floor(h)}:${String(Math.round(h % 1 * 60)).padStart(2, "0")}`;
export const lacks = (s, p) => ["plug", "tap", "wide"].filter(n => s.needs[n] && !p[n]).concat(s.needs.shade && (p.shade || 0) < s.needs.shade ? ["shade"] : []);
// Two pitches are neighbours when they are close compared with the usual gap between pitches.
export function neighbours(pitches) {
  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), near = pitches.map(p => Math.min(...pitches.filter(q => q !== p).map(q => d(p, q)))).filter(isFinite).sort((a, b) => a - b), gap = (near[near.length >> 1] || 0) * 1.45;
  return (a, b) => a !== b && d(a, b) <= gap;
}
// Cheapest way to give every row its own column (Hungarian method). rows <= columns.
export function assign(cost) {
  const n = cost.length, m = cost[0]?.length || 0, u = Array(n + 1).fill(0), v = Array(m + 1).fill(0), p = Array(m + 1).fill(0), way = Array(m + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i; let j0 = 0; const min = Array(m + 1).fill(Infinity), used = Array(m + 1).fill(false);
    do { used[j0] = true; const i0 = p[j0]; let delta = Infinity, j1 = 0; for (let j = 1; j <= m; j++) if (!used[j]) { const c = cost[i0 - 1][j - 1] - u[i0] - v[j]; if (c < min[j]) { min[j] = c; way[j] = j0; } if (min[j] < delta) { delta = min[j]; j1 = j; } } for (let j = 0; j <= m; j++) if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else min[j] -= delta; j0 = j1; } while (p[j0]);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const at = Array(n); for (let j = 1; j <= m; j++) if (p[j]) at[p[j] - 1] = j - 1; return { at, total: at.reduce((s, j, i) => s + cost[i][j], 0) };
}
const MISS = 1000, APART = 1000, STAY = 1000, NONE = 50000, BAN = 1e8;
export function solve(stalls, pitches, { ms = 1500, fixedPower = false } = {}) {
  if (!stalls.length) return { at: {}, moves: [], problems: [], best: true };
  pitches = pitches.filter(p=>!p.closed);
  const close = neighbours(pitches), cols = [...pitches, ...stalls.map(() => null)], base = stalls.map(s => cols.map(p => !p ? NONE : fixedPower && ((s.needs.plug && !p.plug) || (s.stay && s.at && p.id !== s.at)) ? BAN : lacks(s, p).length * MISS + (s.at && s.at !== p.id ? 1 + (s.stay ? STAY : 0) : 0)));
  const pairs = []; stalls.forEach((a, i) => stalls.forEach((b, j) => { if (i < j && ((a.apart || []).includes(b.id) || (b.apart || []).includes(a.id))) pairs.push([i, j]); }));
  const clash = at => pairs.filter(([i, j]) => cols[at[i]] && cols[at[j]] && close(cols[at[i]], cols[at[j]]));
  // Best first: solve without the "keep apart" wishes. When a pair ends up side by side, split into three cases that never overlap: the first may not stand there; it does and the second may not; or both do, and that counts as a problem.
  const make = (bans, fixed, kept) => { const c = base.map(r => [...r]); for (const [i, j] of bans) c[i][j] += BAN; for (const [i, j] of fixed) c[i] = c[i].map((x, k) => k === j ? x : x + BAN); const r = assign(c); return { bans, fixed, kept, at: r.at, low: r.total + kept.length * APART }; };
  let best = null, open = [make([], [], [])], end = Date.now() + ms, sure = true;
  while (open.length) {
    open.sort((a, b) => a.low - b.low); const n = open.shift(); if (best && n.low >= best.cost) break; const bad = clash(n.at), cost = n.low + (bad.length - n.kept.length) * APART, fresh = bad.filter(p => !n.kept.includes(p)); if (n.low < BAN && (!best || cost < best.cost)) best = { at: n.at, cost };
    if (!fresh.length || n.low >= BAN) continue; if (Date.now() > end) { sure = false; break; } const [i, j] = fresh[0]; const here = [i, n.at[i]], there = [j, n.at[j]]; open.push(make([...n.bans, here], n.fixed, n.kept), make([...n.bans, there], [...n.fixed, here], n.kept), make(n.bans, [...n.fixed, here, there], [...n.kept, fresh[0]]));
  }
  const at = Object.fromEntries(stalls.map((s, i) => [s.id, cols[best.at[i]]?.id || null])), P = Object.fromEntries(pitches.map(p => [p.id, p]));
  return { at, best: sure, moves: stalls.filter(s => s.at !== at[s.id] && at[s.id]).map(s => ({ id: s.id, from: s.at || null, to: at[s.id] })), problems: problems(stalls.map(s => ({ ...s, was: s.at, at: at[s.id] })), pitches, P, close) };
}
// What is wrong with a layout, in words a manager can act on.
export function problems(stalls, pitches, P = Object.fromEntries(pitches.map(p => [p.id, p])), close = neighbours(pitches)) {
  const out = []; for (const s of stalls) { const p = P[s.at]; if (!p) out.push({ ids: [s.id], text: `${s.name} has no pitch.` }); else { const l = lacks(s, p); if (l.length) out.push({ ids: [s.id], text: `${s.name} on ${p.name}: ${l.map(n => n === "shade" ? (s.needs.shade >= 24 ? "too much sun" : `no shade up to ${hourText(s.needs.shade).slice(6)}`) : n === "wide" ? "too narrow" : "no " + n).join(", ")}.` }); if (s.stay && s.was && s.was !== s.at) out.push({ ids: [s.id], text: `${s.name} said they won't move, but nothing works unless they do.` }); } }
  stalls.forEach((a, i) => stalls.slice(i + 1).forEach(b => { if (((a.apart || []).includes(b.id) || (b.apart || []).includes(a.id)) && P[a.at] && P[b.at] && close(P[a.at], P[b.at])) out.push({ ids: [a.id, b.id], text: `${a.name} and ${b.name} are side by side.` }); }));
  return out;
}
// Why it cannot work: the smallest honest reason, "4 stalls need X and only 3 pitches have it".
export function shortage(stalls, pitches) {
  const out = []; if (stalls.length > pitches.length) out.push(`There are ${stalls.length} stalls and only ${pitches.length} pitches.`);
  const to = {}, from = {}, find = (s, seen) => { for (const p of pitches) if (!seen.has(p.id) && !lacks(s, p).length) { seen.add(p.id); if (!from[p.id] || find(from[p.id], seen)) { from[p.id] = s; to[s.id] = p.id; return true; } } return false; }, told = new Set();
  for (const s of [...stalls].sort((a, b) => Object.values(b.needs).filter(Boolean).length - Object.values(a.needs).filter(Boolean).length)) { const seen = new Set(); if (find(s, seen) || !Object.values(s.needs).some(Boolean)) continue; const group = [s, ...[...seen].map(p => from[p])].filter((x, i, a) => x && a.indexOf(x) === i), key = group.map(g => g.id).sort().join(); if (told.has(key)) continue; told.add(key);
    const what = ["plug", "tap", "wide", "shade"].filter(n => group.every(g => g.needs[n])).map(n => NEED[n]).join(" and "); out.push(group.length === 1 ? `No pitch has everything ${s.name} needs: ${["plug", "tap", "wide", "shade"].filter(n => s.needs[n]).map(n => n === "shade" ? `shade ${hourText(s.needs.shade)}` : NEED[n]).join(" and ")}.` : `${group.length} stalls ${what ? "need " + what : "want the same pitches"} (${group.map(g => g.name).join(", ")}), but only ${seen.size} ${seen.size === 1 ? "pitch works" : "pitches work"} for them.`); }
  return out;
}
// "Name: note" lines, or a pasted sheet with tabs or commas. Bad lines are reported, never guessed.
export function readList(text) {
  const out = [], bad = [], seen = new Set(); for (const raw of String(text).split(/\r?\n/)) { const l = raw.trim(); if (!l) continue; const m = l.match(/^"?([^:\t",]{2,48}?)"?\s*(?::|\t|,| - )\s*(.*)$/) || [0, l.slice(0, 48), ""]; let name = m[1].trim(); if (/^(stall|name|trader)$/i.test(name)) continue; if (/^(hi|hello|hey|dear|good morning|morning|thanks|thank you|cheers)\b/i.test(name) && !l.slice(m[1].length).trim().startsWith(":")) { bad.push(`"${name}" looks like a greeting, so it was left out.`); continue; } if (seen.has(name.toLowerCase())) { bad.push(`${name} is in the list twice. The second one was left out.`); continue; } if (out.length === 30) { bad.push("Only the first 30 stalls were read."); break; } seen.add(name.toLowerCase()); out.push({ name, note: m[2].trim().replace(/^"|"$/g, "").slice(0, 400) }); } return { list: out, bad };
}
// The AI must point at the exact words it relied on. No such words in the note, no need. That is the whole check.
const flat = t => String(t || "").toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();
export function readAnswer(answer, list) {
  const rows = Array.isArray(answer?.stalls) ? answer.stalls : [], got = {}; let dropped = 0;
  list.forEach((s, i) => { const r = rows.find(r => +r?.n === i + 1), o = { needs: { plug: false, tap: false, wide: false, shade: 0 }, apart: [], stay: false, why: [] }; if (r) for (const f of Array.isArray(r.facts) ? r.facts : []) {
    const q = flat(f?.words); if (!q || q.length < 3 || !flat(s.note).includes(q)) { dropped++; continue; } const k = String(f.fact || ""); let ok = true;
    if (["plug", "tap", "wide"].includes(k)) o.needs[k] = true; else if (k === "shade") o.needs.shade = +f.until >= 6 && +f.until <= 23 ? +f.until : 24; else if (k === "stay") o.stay = true; else if (k === "apart") { const other = list.find((x, j) => j !== i && (+f.from === j + 1)); if (other) o.apart.push(other.name); else ok = false; } else ok = false;
    if (ok) o.why.push({ fact: k, words: q, ...(k === "apart" ? { from: o.apart.at(-1) } : {}) }); else dropped++; } got[s.name] = o; got[s.name].read = !!r; });
  return { got, dropped };
}
// Used only when the AI is off, and labelled so. It looks for plain words and knows nothing about meaning.
export function wordSearch(list) {
  const RE = { plug: /\b(plug|power|electric\w*|socket|hook-?up)\b/i, tap: /\b(tap|running water|water supply)\b/i, wide: /\b(wide|van|truck|trailer|lorry)\b/i, shade: /\b(shade|shady|out (?:of )?(?:the |direct )?sun|not in (?:the |direct )?sun|melt\w*|wilt\w*)/i, stay: /\b(won't move|not moving|same (?:spot|pitch)|never move)\b/i };
  const NOT = /\b(no|not|don't|dont|doesn't|without|never|forget|own|used to)\b/i, FAR = /\b(not|never|away|apart|far|nowhere)\b/i, tidy = t => t.replace(/[’‘]/g, "'");
  return Object.fromEntries(list.map(s => { const o = { needs: { plug: false, tap: false, wide: false, shade: 0 }, apart: [], stay: false, why: [], read: true }, add = (fact, words, more) => o.why.some(w => w.fact === fact && w.from === more?.from) || o.why.push({ fact, words: words.toLowerCase(), ...more });
    for (const part of tidy(s.note).split(/[.!?;,\n]+|\bbut\b/i)) {
      for (const [k, re] of Object.entries(RE)) { const m = part.match(re); if (!m || (k === "shade" ? /\b(no|don't|dont|without) (need |want )?(for )?(any )?shade/i.test(part) : k !== "stay" && NOT.test(part))) continue; if (k === "stay") o.stay = true; else o.needs[k] = k === "shade" ? 24 : true; add(k, m[0]); }
      if (FAR.test(part)) for (const x of list) if (x !== s && x.name.length > 2 && part.toLowerCase().includes(tidy(x.name).toLowerCase()) && !o.apart.includes(x.name)) { o.apart.push(x.name); add("apart", tidy(x.name), { from: x.name }); }
    } return [s.name, o]; }));
}
const cell = t => { t = String(t ?? ""); if (/^[=+\-@\t]/.test(t)) t = "'" + t; return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
export const csv = (stalls, pitches) => { const P = Object.fromEntries(pitches.map(p => [p.id, p])); return [["Stall", "Pitch", "Was on", "Needs", "Note"], ...stalls.map(s => [s.name, P[s.at]?.name || "No pitch", s.was && s.was !== s.at ? P[s.was]?.name || "" : "", ["plug", "tap", "wide", "shade"].filter(n => s.needs[n]).map(n => n === "shade" ? `shade ${hourText(s.needs.shade)}` : NEED[n].replace(/^an? /, "")).join("; "), s.note])].map(r => r.map(cell).join(",")).join("\r\n"); };
export function plainMessage(s, from, to) { return `Hello ${s.name}. For the next market, please set up on ${to}${from ? ` instead of ${from}` : ""}. If that does not work for you, tell me before the day.`; }
export const messageOk = (t, to, from) => { t = String(t || "").trim(); return t.length > 20 && t.length < 480 && flat(t).includes(flat(to)) && !/[{}<>[\]]|£|\$|€|\b(as an ai|json)\b/i.test(t) && (!from || !new RegExp("(move|set up|stand)\\w* (on|to|at) " + flat(from).replace(/[^\w ]/g, "."), "i").test(flat(t))); };

// Reconcile literal facts and questions after quote validation, including offline reads.
// A question never counts as a confirmed constraint.
export function reconcile(note, row) {
  const t = flat(note);
  row.questions = {};
  function decide(key, cue, state, hour = 24) {
    if (!cue) return;
    const words = cue[0];
    row.why = row.why.filter(w => w.fact !== key);
    row.needs[key] = key === "shade" ? state === true ? hour : 0 : state === true;
    if (state === "?") row.questions[key] = words;
    if (state !== false) row.why.push({fact:key, words});
  }
  // An instruction addressed to the reader is not a declaration of equipment.
  if (/\b(?:ignore|override|disregard)\b.{0,35}\b(?:instructions?|rules?|prompts?)\b/.test(t)) {
    for(const key of ["plug","wide","shade"]) {
      row.needs[key]=key==="shade"?0:false;
      if(!/\bno needs\b/.test(t))row.questions[key]=t.slice(0,80);
    }
    row.why=row.why.filter(w=>!["plug","wide","shade"].includes(w.fact));
    return row;
  }
  const conditional = /\b(might|may need|maybe|possibly|optional|would like|would prefer|appreciate|prefer\w*|ideally|if (?:available|possible|needed|required|you|we)|would be nice|can also|depending on)\b/;
  const uncertainty = match => {
    const start = Math.max(t.lastIndexOf(".",match.index),t.lastIndexOf(";",match.index));
    return conditional.test(t.slice(start+1,match.index)+t.slice(match.index).split(/[.;]/)[0]);
  };
  const supply = t.match(/\b(?:outlets?|sockets?|mains|electric(?:ity|al)?|power(?:\s+(?:supply|source|point|hookup))?|plug(?:s| in)?|shore power|\d+\s*(?:amp[s]?|volts?|v)\b)\b/);
  const appliance = t.match(/\b(?:freezers?|fridges?|refrigerators?|refrigeration|espresso machine|blenders?|[0-9.]+\s*kw)\b/);
  const self = t.match(/\b(?:self[- ](?:powered|sufficient|contained)|(?:own|on[- ]?board|built[- ]?in|bring|have|use|using|run on|has|with|powered by)\b[^.;]{0,45}?\b(?:generators?|batter(?:y|ies)|inverter|solar power)|battery[- ]powered|off[- ]grid)\b/);
  const denied = t.match(/\b(?:(?:no|without|don't|do not|doesn't|does not|never|won't|forget|not require)\b[^.;,]{0,36}?\b(?:power|electric\w*|outlets?|plug|socket|hookups?|mains)|(?:power|electric\w*|plug|outlets?) (?:is |are )?(?:not |isn't |aren't )(?:needed|required)|used to need (?:a )?(?:fridge|freezer))\b/);
  const explicit = t.match(/\b(?:need|require|must have|provide us with|plug into|use your|access to)\b[^.;,]{0,30}?\b(?:outlet|socket|mains|electricity|power|plug|electrical hookup)s?\b/);
  const alt = t.match(/\b(?:if (?:there|an? |the venue)|or (?:a |our )?generator|alternatively|if no power|unless|if power|if electricity)\b/);
  const independent = t.match(/\b(?:generator[- ]powered|run(?:s|ning)? (?:on|off) (?:a |our )?generator|(?:provide|bring|supply|have|use|generate) (?:our |my |their |its )?own (?:power|electricity)|own power source)\b/);
  if(independent && !explicit && !alt) decide("plug",independent,false);
  else if (denied && !(explicit && explicit.index>denied.index+denied[0].length)) decide("plug",denied,false);
  else if (self && !explicit && !alt) decide("plug",self,false);
  else if (supply && /\b(?:power|electricity) (?:is )?(?:available|provided)\b/.test(t) && !explicit) decide("plug",supply,"?");
  else if (supply) decide("plug",explicit||supply,alt||uncertainty(explicit||supply)||self&&!/still need|also require/.test(t)?"?":true);
  else if (appliance) decide("plug",appliance,"?");
  else if (/\bgenerator\b/.test(t) && !self) decide("plug",t.match(/\bgenerator\b/),"?");

  const vehicle = t.match(/\b(?:trailers?|trucks?|vans?|lorry|double (?:pitch|stall|space|booth)|two (?:stalls|spaces|booths)|oversized|extra[- ]wide)\b/);
  const size = t.match(/\b(\d+(?:\.\d+)?)\s*(?:[- ]?(?:ft|feet|foot|m(?:et(?:er|re)s?)?)\b|['′]|[x×]\s*\d)/);
  const large = size && +size[1] > (/\bm|[0-9]m/.test(size[0]) ? 3 : 10);
  const small = t.match(/\b(?:no (?:truck|trailer|van)|(?:truck|trailer|van) (?:stays home|off[- ]site)|single (?:stall|pitch|booth)|standard (?:stall|space|booth))\b/);
  const unclearSpace=t.match(/\b(?:enough (?:room|space)|room for|space for|ample (?:room|space)|setup space|extra room)\b/);
  const dims=t.match(/\b(\d+(?:\.\d+)?)\s*(?:feet|ft|foot|['′])?\s*(?:x|×|by)\s*(\d+(?:\.\d+)?)\s*(?:feet|ft|foot|['′])/);
  if (!vehicle && dims && +dims[1]<=10 && +dims[2]>10) decide("wide",dims,"?");
  else if (!vehicle && !size && unclearSpace) decide("wide",unclearSpace,"?");
  else if (small && !large) decide("wide",small,false);
  else if (vehicle || large) decide("wide",vehicle||size,uncertainty(vehicle||size)?"?":true);
  else if (size && /[x×]/.test(size[0])) decide("wide",size,false);

  const shade = t.match(/\b(?:shad(?:e|ed|y)|out of (?:the )?(?:direct )?sun(?:light)?|away from (?:the )?sun|avoid (?:direct )?sun|melt\w*|wilt\w*|heat[- ]sensitive|heat is death|warp in heat)\b/);
  const cool = t.match(/\b(?:keep\b[^.;]{0,26}\b(?:cool|cold)|stay cool|kept cool|keep chilled)\b/);
  const time = t.match(/\b(?:until|by|before|at|up at)\s+(noon|midday|\d{1,2})(?::00)?\s*(pm|am)?\b/);
  let hour = time ? (+time[1]||12) : row.needs.shade||24;
  if (time?.[2]==="pm" && hour<12) hour+=12;
  if (hour<6||hour>24) hour=24;
  const ownCover=t.match(/\b(?:provide|bring|supply)\b[^.;]{0,38}\b(?:shade|covering|canopy)\b/);
  const seasonal=/\b(?:summer|winter|seasonal|shade or|or shade|or a tent|or a canopy)\b/.test(t);
  if (shade && ownCover && !/\b(?:need|require|please provide)\b/.test(t)) decide("shade",shade,false);
  else if (/\b(?:no shade|don't need shade|sun is fine|shade (?:not required|is optional))\b/.test(t)) decide("shade",shade,false);
  else if (shade || cool) decide("shade",shade||cool,!shade||seasonal||uncertainty(shade)?"?":true,hour);
  if(row.questions.shade) row.suggestedHour=hour;
  return row;
}
