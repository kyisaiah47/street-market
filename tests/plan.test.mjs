import test from "node:test"; import assert from "node:assert/strict"; import { solve, assign, shortage, readList, readAnswer, csv, messageOk, lacks, neighbours, problems, wordSearch } from "../core/plan.js";
const S = (id, needs = {}, at = null, more = {}) => ({ id, name: id.toUpperCase(), needs: { plug: false, tap: false, wide: false, shade: 0, ...needs }, at, apart: [], ...more }), P = (id, x, y, f = {}) => ({ id, name: "Pitch " + id, x, y, shade: 0, ...f });
const row = (n, f = {}) => Array.from({ length: n }, (_, i) => P(String(i + 1), i * 10, 0, f[i + 1]));
const rng = s => () => (s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0, (s >>> 0) / 2 ** 32);
test("one swap is enough", () => { const r = solve([S("a", { plug: true }, "1"), S("b", {}, "2")], row(3, { 2: { plug: true } })); assert.equal(r.at.a, "2"); assert.equal(r.problems.length, 0); assert.equal(r.moves.length, 2); });
test("a stall that stays is left alone", () => { const r = solve([S("a", { plug: true }, "1"), S("b", {}, "2", { stay: true })], row(3, { 2: { plug: true }, 3: { plug: true } })); assert.equal(r.at.a, "3"); assert.equal(r.at.b, "2"); });
test("kept apart", () => { const r = solve([S("a", {}, "1", { apart: ["b"] }), S("b", {}, "2")], row(3)); assert.equal(r.moves.length, 1); assert.equal(r.problems.length, 0); assert.notEqual(Math.abs(r.at.a - r.at.b), 1); });
test("honest when it cannot work", () => { const s = [S("a", { plug: true }), S("b", { plug: true }), S("c", { plug: true })], p = row(4, { 1: { plug: true }, 2: { plug: true } }), r = solve(s, p); assert.equal(r.problems.length, 1); assert.match(shortage(s, p)[0], /3 stalls need a plug.*only 2 pitches work/); assert.match(shortage([S("x", { tap: true, shade: 13 })], p)[0], /No pitch has everything X needs: a tap and shade until 13:00/); assert.match(solve([S("a"), S("b")], row(1)).problems[0].text, /has no pitch/); });
test("shade hours", () => { assert.deepEqual(lacks(S("a", { shade: 13 }), P("1", 0, 0, { shade: 11 })), ["shade"]); assert.deepEqual(lacks(S("a", { shade: 11 }), P("1", 0, 0, { shade: 24 })), []); });
test("same answer as trying everything, 250 small markets", () => { // brute force is the referee
  for (let k = 1; k <= 250; k++) { const r = rng(k * 7717), n = 3 + (r() * 3 | 0), m = n + (r() * 2 | 0), p = Array.from({ length: m }, (_, i) => P(String(i), (i % 3) * 10, (i / 3 | 0) * 10, { plug: r() < .4, tap: r() < .3, wide: r() < .5, shade: r() < .4 ? 24 : 0 })), s = Array.from({ length: n }, (_, i) => S("s" + i, { plug: r() < .3, tap: r() < .2, wide: r() < .3, shade: r() < .2 ? 13 : 0 }, String(i), { stay: r() < .15 })); if (r() < .7) s[0].apart = ["s1"]; if (r() < .3) s[2].apart = ["s0"];
    const near = neighbours(p), price = at => s.reduce((c, x, i) => c + lacks(x, p[at[i]]).length * 1000 + (at[i] !== i ? 1 + (x.stay ? 1000 : 0) : 0), 0) + s.flatMap((a, i) => s.slice(i + 1).map((b, j) => (a.apart.includes(b.id) || b.apart.includes(a.id)) && near(p[at[i]], p[at[i + 1 + j]]) ? 1000 : 0)).reduce((a, b) => a + b, 0); let low = Infinity; const go = at => { if (at.length === n) { low = Math.min(low, price(at)); return; } for (let j = 0; j < m; j++) if (!at.includes(j)) go([...at, j]); }; go([]); const x = solve(s, p); assert.equal(price(s.map(q => +x.at[q.id])), low, "market " + k); }
});
test("30 stalls stay quick", () => { const r = rng(5), p = Array.from({ length: 32 }, (_, i) => P(String(i), (i % 8) * 10, (i / 8 | 0) * 10, { plug: i % 3 === 0, tap: i % 7 === 0, wide: i % 2 === 0, shade: i < 12 ? 24 : 0 })), s = Array.from({ length: 30 }, (_, i) => S("s" + i, { plug: r() < .25, tap: r() < .08, shade: r() < .2 ? 13 : 0 }, String(i), { apart: r() < .4 ? ["s" + (r() * 30 | 0)].filter(x => x !== "s" + i) : [] })), t = Date.now(), x = solve(s, p); assert(Date.now() - t < 2500, Date.now() - t + " ms"); assert.equal(new Set(Object.values(x.at)).size, 30); console.log(`30 stalls: ${Date.now() - t} ms, ${x.moves.length} moves, ${x.problems.length} problems, proven best: ${x.best}`); });
test("pasted lists", () => { const { list, bad } = readList('Name,Note\nBig Bao: need power, van is 6m\n\nHoney Bee\nBig Bao: again\n"Fig & Co"\tno sun: figs sweat\n<b>x</b>: hi'); assert.deepEqual(list.map(x => x.name), ["Big Bao", "Honey Bee", "Fig & Co", "<b>x</b>"]); assert.equal(list[2].note, "no sun: figs sweat"); assert.equal(bad.length, 1); assert.equal(readList(Array.from({ length: 40 }, (_, i) => "Stall " + i).join("\n")).list.length, 30); });
test("the AI must quote the note", () => { const list = [{ name: "A", note: "Bringing our own generator, no plug needed" }, { name: "B", note: "Please keep us away from A, chocolate melts" }], { got, dropped } = readAnswer({ stalls: [{ n: 1, facts: [{ fact: "plug", words: "needs a socket" }] }, { n: 2, facts: [{ fact: "apart", from: 1, words: "away from A" }, { fact: "shade", words: "chocolate melts" }, { fact: "fly", words: "chocolate" }, { fact: "apart", from: 9, words: "away" }] }] }, list); assert.equal(got.A.needs.plug, false); assert.deepEqual(got.B.apart, ["A"]); assert.equal(got.B.needs.shade, 24); assert.equal(dropped, 3); assert.equal(readAnswer("nonsense", list).got.A.read, false); assert(wordSearch(list).B.needs.shade); });
test("sheet and messages are safe", () => { assert.match(csv([{ ...S("a", {}, "1"), name: "=SUM(1)", note: 'say "hi", ok' }], row(1)), /'=SUM\(1\).*"say ""hi"", ok"/s); assert(messageOk("Hello! Could you set up on Pitch 4 this Saturday? It has the plug you need.", "Pitch 4", "Pitch 1")); assert(!messageOk("Hello! Could you set up on Pitch 1 this Saturday? Pitch 4 is nice.", "Pitch 4", "Pitch 1")); assert(!messageOk("We will pay you £20 for Pitch 4, thank you.", "Pitch 4")); });

test("the closest plan is really the closest when none works", () => { const r = rng(11), N = 5, all = []; const go = at => { if (at.length === N) return all.push(at); for (let j = 0; j < N; j++) if (!at.includes(j)) go([...at, j]); }; go([]); for (let k = 0; k < 200; k++) { const p = Array.from({ length: N }, (_, i) => P(String(i), i % 3 * 3, i > 2 ? 3 : 0, { plug: r() < .4, tap: r() < .4, wide: false, shade: 0 })), s = p.map((q, i) => S("s" + i, { plug: r() < .5, tap: r() < .3 }, String(i), { stay: r() < .2, apart: r() < .6 ? ["s" + (i + 1 + (r() * 4 | 0)) % N] : [] })), near = neighbours(p), cost = at => s.reduce((c, x, i) => c + lacks(x, p[at[i]]).length * 1000 + (at[i] !== i ? 1 + (x.stay ? 1000 : 0) : 0), 0) + s.flatMap((a, i) => s.slice(i + 1).filter(b => (a.apart.includes(b.id) || b.apart.includes(a.id)) && near(p[at[i]], p[at[+b.id.slice(1)]]))).length * 1000, x = solve(s, p); assert(x.best); assert.equal(cost(s.map(q => +x.at[q.id])), Math.min(...all.map(cost))); } });
test("word search when the AI is off", () => { const l = [["A", "Bringing gas, no plug needed"], ["B", "we don't need power, no water either"], ["C", "keep us out the sun, and we need a plug"], ["Knit Wits", "flowers wilt!!"], ["E", "not next to Knit Wits"]].map(([name, note]) => ({ name, note })), g = wordSearch(l); assert.equal(g.A.needs.plug, false); assert.equal(g.B.needs.plug, false); assert(g.C.needs.plug && g.C.needs.shade && g["Knit Wits"].needs.shade); assert.deepEqual(g.E.apart, ["Knit Wits"]); assert.equal(readList("Hi all, see below\nBig Bao: van").list.length, 1); });
import {example} from "../core/dewitt.js";
test("DeWitt excludes tree and lane, protects seasonal stall and handles outage",()=>{
 const {stalls,pitches,now}=example(); stalls.forEach(s=>s.at=now[s.id]);
 const run=()=>solve(stalls,pitches,{fixedPower:true}), r=run();
 assert.equal(r.moves.length,2);assert.equal(r.at.d0,"19");assert.equal(r.at.d1,"20");assert.equal(r.problems.length,0);
 pitches.forEach(p=>p.plug=false);const outage=run();assert.ok(!outage.at.d1);assert.ok(outage.problems.length);
 assert.ok(!Object.values(outage.at).some(id=>["16","lane"].includes(id)));
});
import {reconcile} from "../core/plan.js";
test("separate unknown utilities from confirmed needs",()=>{
 const read=note=>reconcile(note,wordSearch([{name:"A",note}]).A);
 for(const note of ["two freezers","Our fridge is coming"]) assert.ok(read(note).questions.plug);
 for(const note of ["We have our own generator for the freezer","Gas only, no power needed","battery powered blender"]) {
  assert.ok(!read(note).needs.plug,note);assert.ok(!read(note).questions.plug,note);
 }
 assert.ok(read("An outlet for the fridge please").needs.plug);
 assert.ok(read("Power if possible").questions.plug);
 assert.ok(read("We use our own generator but still need an outlet").needs.plug);
 assert.ok(read("Double stall").needs.wide);
 assert.ok(read("Trailer with its own battery").needs.wide);
 assert.ok(!read("10x10 booth").needs.wide);
 assert.equal(read("Need shade until 2 pm").needs.shade,14);
 const egg=read("Keep the eggs cool until noon");assert.equal(egg.suggestedHour,12);assert.ok(egg.questions.shade);
 assert.equal(read("No shade needed").needs.shade,0);
});
test("confirm alternatives and distinguish self-supply",()=>{
 const read=note=>reconcile(note,{needs:{plug:true,wide:true,shade:24},why:[]});
 assert.equal(read("We supply our own electricity").needs.plug,false);
 assert.ok(read("If there is an outlet we can connect").questions.plug);
 assert.ok(read("Space for two staff").questions.wide);
 assert.ok(read("8 ft by 15 ft").questions.wide);
 assert.ok(read("Shade or a canopy please").questions.shade);
 assert.equal(read("We bring a shade canopy").needs.shade,0);
});
