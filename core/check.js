// Catches muddled AI lines before anyone sees them. Plain code. Returns "" when the line is fine, or the reason it is not.
const NO = /\b(no|never|not|won't|can't|cannot|refuse|forget it|don't|absolutely not|nope|out of the question|get lost|begone|go away|insult\w*|clear off|leave me)\b/i, YES = /\b(deal|done|agreed|yes|fine|accept|sold|very well|shake|alright|all right|okay|ok|go on|settled|suppose|take it|i'll go|i'll move|moving|good|perfect)\b/i;
const GIFT = { hands: /help|hand|carr|muscle|lift|strong|people/i, sign: /sign/i, cone: /cone|ice ?cream|scoop|free/i, breakfast: /breakfast|eat|egg|food/i, crate: /fish|crate|box/i };
const NUM = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20 };
export const pounds = t => [...String(t).matchAll(/£\s?(\d+)|\b(\d+)\s*(?:pounds?|quid)\b|\b(\w+)\s+(?:pounds?|quid)\b/gi)].map(m => m[1] ? +m[1] : m[2] ? +m[2] : NUM[m[3].toLowerCase()] || (/^(a|one)$/i.test(m[3]) ? 1 : null)).filter(n => n != null);
const PLACE = { tap: /\b(tap|water)\b/i, top: /\b(trees?|shady|shade)\b/i, gate: /\bcaf(e\b|é)/i, plug: /\b(plug|socket)\b/i, mid: /\bmiddle\b(?! of the night)/i, bl: /\bfront left\b/i, bm: /\bfront middle\b/i, br: /\bfront right\b/i }, HAS = { tap: ["tap"], top: ["shade"], gate: ["plug", "wide"], plug: ["plug"], br: ["wide"] };
// spots = the places this talk is about, needs = what the two stalls need. Naming any other place means the AI mixed up the square.
const lost = (t, spots, needs) => { const plug = spots.includes("gate") || spots.includes("plug"), ok = k => spots.includes(k) || k === "plug" && plug || k === "mid" && spots.includes("bm") || (HAS[k] || []).some(n => needs.includes(n)); return Object.keys(PLACE).find(k => PLACE[k].test(t) && !ok(k)); };
export function checkLine(say, move, { heard = 0, asker = false, spots = null, needs = [] } = {}) {
  const t = String(say || "").trim(), words = t.split(/\s+/).length, cash = pounds(t), kind = move.id.split(":")[0];
  if (!t) return "it was empty";
  if (words > 20) return "it was too long, use at most 14 words";
  if (/[{}[\]_<>]|\b(json|tool|move list|website|my limits?|verdict|pitch id|agent|as an ai|language model)\b/i.test(t)) return "it talked about the machinery, not the market";
  if (/^\W*$/.test(t) || /(\b\w+\b)(\W+\1\b){2,}/i.test(t)) return "it made no sense";
  const wrong = cash.filter(n => n !== move.money && !(n === heard && kind !== "agree"));
  if (wrong.length) return `it said £${wrong[0]}, but the ${move.money ? `price is £${move.money}` : "move has no price"}`;
  if ((kind === "money" || kind === "both" || kind === "raise" || (kind.startsWith("pay") && move.money)) && !cash.includes(move.money)) return `it must say £${move.money}`;
  if ((kind === "extra" || kind === "both") && !GIFT[move.extra].test(t)) return `it must ask for ${move.extra === "hands" ? "two helpers" : "a big sign"}`;
  if (kind === "give" && !GIFT[move.give].test(t)) return "it must name the gift";
  if (kind === "accept" && (/\b(won't|never|refuse|forget it|not moving|no deal|no way)\b/i.test(t) || !YES.test(t))) return "it must clearly say yes";
  if ((kind === "refuse" || kind === "storm") && (!NO.test(t) || /\b(deal|agreed|i accept)\b(?! ?breaker)/i.test(t.replace(/no deal/i, "")))) return "it must clearly say no";
  if (/^(money|both|extra|raise)$/.test(kind) && /\b(deal|agreed|done|settled)[.!]*$/i.test(t)) return "it sounded like a yes, but this is still an offer";
  if (spots && lost(t, spots, needs)) return "it named a spot that this talk is not about";
  if (!asker && /^(money|both|extra)$/.test(kind) && /\b(i'?ll|i will|i can|let me) (pay|give) (you )?/i.test(t)) return "it mixed up who pays: the money comes to you";
  if (asker && kind !== "stuck" && /\b(you|they) (owe|pay|give) me\b|\bto me\b/i.test(t)) return "it mixed up who pays: you are the one paying";
  return "";
}
// A recorded line may only be replayed where every price, place, person and gift in it is true again.
const PEOPLE = { ice: /\btilly/i, fish: /\bbram\b|\bfishmonger/i, veg: /\bwren\b/i, coffee: /\bkit\b|\bcoffee (man|boy)/i, pizza: /\bnino\b/i, bread: /\bodd\b|\bbaker\b/i, flower: /\bhana\b|\bflorist|\bflower girl|\bweeds\b/i, cheese: /\bodile\b/i };
export function fits(say, move, { text = "", offer = {}, heard = 0, asker = false, spots = [], needs = [], names = {} } = {}) {
  const here = [offer.from, offer.to, ...(asker ? spots : [])], has = x => (offer.get || []).includes(x) || [move.extra, move.give, offer.extra].includes(x);
  if (checkLine(say, move, { heard, asker, spots: here, needs })) return false;
  if (Object.keys(PEOPLE).some(k => PEOPLE[k].test(say) && !text.includes(names[k]))) return false;
  if (!asker && Object.keys(PLACE).some(k => PLACE[k].test(say) && !here.includes(k) && !(k === "plug" && here.includes("gate")))) return false;
  if (!asker && offer.from !== offer.to && PLACE[offer.from]?.test(say) && !PLACE[offer.to]?.test(say) && /\b(to|take|for|go|move)\b/i.test(say)) return false; // it would take the spot it already has
  return !(/\b(crate|box of fish)\b/i.test(say) && !has("crate") || /\bsign\b/i.test(say) && !has("sign") || /\bhelpers?\b|\bhands\b/i.test(say) && !has("hands"));
}
// Shown only when the AI fails twice. The page labels it "written by the app".
export function plainLine(move, EXTRAS) {
  const k = move.id.split(":")[0], x = EXTRAS[move.extra || move.give];
  return { accept: "Yes. It's a deal.", refuse: "No. I'm not moving there.", storm: "No! We're done talking.", money: `I want £${move.money} to move.`, extra: `I want ${x}.`, both: `I want £${move.money} and ${x}.`, give: `Can I have your spot? I'll give you ${x}.`, agree: `All right, £${move.money}.`, raise: `I can pay £${move.money}.`, stuck: "I can't pay that. Can the manager help?" }[k] || (move.money ? `Can I have your spot for £${move.money}?` : "Can I have your spot?");
}
