# How we test vendor notes

Before scoring, a separate AI reviewer collects and labels public excerpts without access to the reader. The reader sees only numbered names and excerpts. No manager corrections count toward the score. These are selected examples, not a field trial or a random sample.

We score each excerpt across three needs. An empty label means no stated need. A question mark means ask the manager before assigning a pitch.

* **plug** means the vendor explicitly uses or needs venue electricity. An independent supply or refusal needs no mains. Refrigeration without a named source calls for a question.
* **wide** means a working truck, trailer, van, double space or frontage over 10 feet or 3 metres. A standard single booth fits. Uncertain dimensions call for a question.
* **shade** means shade requested, sun to avoid or explicit heat damage. Unspecified cooling calls for a question. Hours are outside this score.

Correct means the full set matches, including questions. A missed need is any required yes without a yes. A false need is a yes without a required yes. Questions are not yeses. We count prompts separately. Six or fewer excerpts per model call, one pass, with the same quote checks and deterministic rules as the planner. Missing replies use the labelled offline reader. Recount saved predictions with `node tests/blind.mjs`.
