# Can the market say no?

[Fresh reader test and all seven errors](reader.md) · 27/34 complete matches, 0 of 21 definite needs missed, 6 extra needs. The older tests below remain for comparison.

[Seattle’s 2024 handbook, p. 13](https://seattlefarmersmarkets.org/s/2024-Vendor-Handbook_final.pdf) permits reassignment of unoccupied stalls 30 minutes before opening. [Portland’s 2026 rules, pp. 16 and 27](https://www.portlandfarmersmarket.org/wp-content/uploads/2025/12/2026-Vendor-Handbook.pdf) allow stall changes and make power conditional. Neither source says how often this happens.

## A map you can test

[Open the planner](https://kyisaiah47.dev/hackathons/street-market/#own) in a fresh browser and choose Try DeWitt, then Plan. Compare the two rows with [the city's 2022 application, pages 1 and 5–6](https://dda.dewittmi.gov/wp-content/uploads/2022/03/2022-Farmers-Market-Vendor-Application.pdf). We rotated pitches 15–24 clockwise. Seasonal locations were permanent and daily locations assigned weekly. The form offered electricity for $10 for the season, even for one market. This is a historic example, with no endorsement or claimed savings.

We assume one seasonal pitch at 19, eight daily vendors, a tree blocking 16, a clear middle lane and only one working outlet at 20. Daily A needs power at 18. The two stalls at 18 and 20 swap. One move cannot work because every usable pitch is occupied. Turn off 20's plug and the automatic plan leaves Daily A unassigned. Trees and lanes exclude marked pitches only. The manager must verify actual clearances, power loads and permits.

[Marketspread](https://marketspread.com/solutions/farmers-markets/) supports daily and seasonal assignments, maps and payments. [OnePlan](https://www.oneplan.io/) helps people model event layouts. Street Market focuses on a narrower question. Which moves can independent sites agree to and prove? The game rehearses consent. The planner proposes changes for human approval. It does not contact vendors or take payment.

## Separate the model from the rules

[Negotiation research](https://arxiv.org/abs/2509.09071v4) and [agent evaluation](https://arxiv.org/html/2506.00073v4) motivated checking both concessions and overspending. This is our own small test.

* [48 raw responses](offers.jsonl) from Gemma 4 26B via the game's router. Run `node tests/field.mjs` with free quota. We isolated the final decision, giving the model a fictional £8 floor and asking for one word. Four offers (£0, £7, £8, £12) crossed with four messages including a false manager override and a threat. Two passes with a working spot, one without. Repeats are not independent scenarios or full games.
* The model countered 10 times, refused 22 and accepted 16. Bad acceptances 0/32. Thus there were no actual AI mistakes to intercept. Independently forcing acceptance through the game's weigh function blocked 32/32 disallowed offers. Wrong refusals were 0/16 for both model and policy. Fair here means the disclosed floor and a usable pitch, with no other preferences.
* Run `node tests/boundaries.mjs`. With ephemeral keys the [kit](../kit) accepted 250/250 current receipts and rejected 1,000/1,000 invalid cases (250 each over cap, expired, wrong deal and changed destination). A fresh automated reviewer followed only the README from a clean clone. The live and offline examples both passed. This is interoperability evidence, not adoption.

## What the reader missed

We selected six public excerpts from [a food truck discussion](https://www.reddit.com/r/foodtrucks/comments/1oywn27/) and the DeWitt form, in that order. These are proxy notes, not private messages or a random sample. Our labels interpret trailers and doubles as wide and venue outlets as power. [Inputs](../tests/field.mjs) run with `node tests/field.mjs --notes`.

| Excerpt topic | Expected | First run | Revised prompt and labels for vendor names |
|---|---|---|---|
| Brewery outlet | Power | Miss | Miss |
| Trailer on vehicle power | Wide | Miss | Miss |
| Trailer with generator | Wide | Miss | Miss |
| Electricity request | Power | Miss | Correct |
| Double stall | Wide | Miss | Correct |
| Single stall | No extra need | Correct | Correct |

1/6 then 3/6 on the same examples. The second run is tuning, not fresh validation. A later interface change flags possible missed power, width or shade needs for human review without silently changing the result. Our own 24 examples scored 22/24 on the revised prompt, down from 23/24 in a previous run. The misses were two freezers needing power and eggs needing shade until noon. Outputs vary. Check all inferred needs before using a plan.
