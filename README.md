# Street Market

[Try the DeWitt map and inspect our test misses](docs/evidence.md) · [Reuse the signed deal kit](kit)

[Watch the 78-second demo on YouTube](https://youtu.be/a0ikPuLFdc8) · [Devpost entry](https://devpost.com/software/curbplan)

A market square, minutes before the opening bell. Stalls stand in the wrong places. Drag one onto someone else's spot and the owner argues back: every stall is its own website with its own AI agent, and you have to make it a deal it will take.

Then do it for real: paste your own stallholders' messages, draw your own pitches, and get a plan with the fewest moves, a reason for each, and a message to send to every stall that moves.

![An owner bargaining over a spot](docs/game.jpg)
![The planner with a market's own notes](docs/planner.jpg)

**Play:** https://kyisaiah47.dev/hackathons/street-market/ (no account, no key)  
**Check it yourself:** https://kyisaiah47.dev/hackathons/street-market/judges runs five live checks in your browser: nine separate sites, a signed deal, a tampered deal refused, the planner against every possible layout, and today's AI allowance.

## How it uses the Open Agentic Web
- **Nine separate sites.** The square and eight stalls each have their own address, network file (`*.network.json`), manifest and copy of the [official browser runtime](https://github.com/cognizant-ai-labs/agentic-web). All nine pass its conformance check.
- **Bargaining goes through the official runtime.** The square's agent engine calls the stall's published agent by address. The stall's agent weighs the offer with its own private limits, answers in its own words, and its server signs an offer it would accept. Nothing moves until the stall's agent has said yes and the square has checked that signature.
- **It asks first.** Before the first message the page names the stalls' sites and what will be sent, and waits for your yes.
- **"Messages" shows what was really sent and received**, with the site it came from.
- **Any site can do the same.** Open a stall's address and haggle with it there, or point your own agent at its network file. The square's agent also has `plan_market`: send it stalls and pitches, get back the fewest moves with a reason for each, or a plain answer that no layout works.

## What the AI does, and what it does not
| AI | Plain code |
| --- | --- |
| Speaks and bargains for each owner | Decides whether a spot has the plug, tap, width or shade a stall needs |
| Reads messy notes into needs, and underlines the words it used | Finds the plan with the fewest moves (every option is searched, up to a limit it reports) |
| Writes the message to each stall that moves | Checks every AI line and every deal before it shows or counts |

If the AI is off, slow or over its limit, the game carries on with recorded real lines or plain lines from the app, and each one says so.

The default model is `google/gemma-4-26b-a4b-it` on Cloudflare Workers AI, inside the free daily allowance: this app stops at 4,000 units a day, about twelve full games. After that a backup, Claude Haiku 5.5 through the Anthropic API, answers instead, with a hard stop at $1 a day (`workers/claude.js`). When both are used up, the labelled lines take over. The message viewer shows every message either way. **Your own key:** press "Use your own AI key" on the square ("AI key" on a phone). OpenAI, Anthropic, OpenRouter and Otari keys fill in their own address, and any other OpenAI-compatible address can be typed in. The browser sends the key straight to that provider, never to our server. It then runs the clerk, the stalls and the planner.

## What we measured

[Independent note labels, one pass and every error](docs/reader.md). The reader underlines evidence and asks the manager about uncertain power, space or shade before planning. The tested version matched 27/34 public excerpts, missed 0/21 definite needs and added 6. Six reads used the offline fallback. Later rule changes have no new blind score.

| Check | Result |
| --- | --- |
| Messy notes read fully right | 22 of 24 on the revised prompt. The notes are ours, so this is a small test |
| One full game with live AI | 21 AI lines, none written by the app. One muddled line was caught and asked again |
| Two full games on the backup AI alone | Both won, at desktop and phone size: 22 and 24 live AI lines, one labelled app line, about one cent a game |
| The $1 stop | With the limit set to one cent and 30 requests at once, twice, it stopped below the limit. With a wrong key, the labelled lines took over |
| Planner against a separate search of all 720 layouts | Same answer 40 times of 40, on new random markets each time you open the check page, solvable or not |
| Doing nothing | Loses: four stalls cannot open |
| A visitor's own key | Fake OpenAI, Anthropic and custom-address keys typed into the page went only to that provider. None reached our server (`tests/key.mjs`) |
| Free AI used up | The site answers in chat with status 200 and asks for the visitor's key. The official site check still passes in that state |
| Tests | 31, run with `npm test` |

A 390 × 844 browser game opened with five signed handshakes and 15 live replies. An iPhone 17e simulator also reached opening in a WebKit test app. Both used automated moves. No physical phone or real vendor trial.

## What is made up
The eight stalls, their owners and the sample notes are invented. No real market has used this yet. A stall trusts what the square tells it about its neighbours. Its secret numbers are never sent, but anyone who tries every price can find the lowest one it takes. The planner knows only what you tell it: it does not know power loads, lane widths, food rules or your council's rules.

## Run it
Needs Node 22 or newer and a copy of the official kit.
```sh
git clone https://github.com/cognizant-ai-labs/agentic-web /tmp/agentic-web
npm install
npm test
AGENTIC_WEB=/tmp/agentic-web npm run build     # writes dist/square and dist/stalls/*
```
`scripts/deploy.mjs` puts them on Cloudflare. It needs `private/limits.json` with each stall's secret limits (copy `core/limits.example.json`, which has invented numbers) and your own account id. The backup AI is optional: point `ANTHROPIC_KEY_FILE` at a file with your own key and it goes up as a Worker secret. Browser tests are in `tests/play.mjs`, `own.mjs`, `more.mjs` and `notes.mjs`.

## Credits
Runtime: agentic-web by Cognizant AI Lab, Apache-2.0. Fonts: Bitter and Kalam, SIL Open Font License. Pictures were made with AI image tools and cut out by `art-source/prep.mjs`; the instructions used are in `art-source/`. Code is MIT.
