# Check a stall agreement
MIT, Node 22+, no install, account or AI. From a terminal:

    git clone --depth 1 --branch evidence https://github.com/kyisaiah47/street-market.git market-demo
    cd market-demo
    node kit/demo.mjs

Expect original true, edited false, overBudget false. This asks the live demo bakery about a fictional £40 offer, checks its signature, edits the price and lowers the spending cap in separate tests. No purchase or game change. Add --offline for throwaway local keys.

Reuse kit/deal.mjs with core/bargain.js and core/square.js and the root LICENSE. Call weigh with your own server-side rules and verified facts. Sign only offers your policy and owner accept. Keep the private CryptoKey on that server. Pass check the receipt, independently expected terms (see demo), trusted public JWK and whole-unit budget. Use only checked fields. Get keys directly from trusted origins. A signature proves the policy would allow a move. Collect actual consent separately, mark each game/deal used once in persistent storage and check the total before committing. No replay database, payments or identity proof included.
