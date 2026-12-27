# How we test vendor notes

Before scoring, a separate AI reviewer collects and labels public excerpts without access to the reader. The reader sees only numbered names and excerpts. No manager corrections count toward the score. These are selected examples, not a field trial or a random sample.

We score each excerpt across three needs. An empty label means no stated need. A question mark means ask the manager before assigning a pitch.

* **plug** means the vendor explicitly uses or needs venue electricity. An independent supply or refusal needs no mains. Refrigeration without a named source calls for a question.
* **wide** means a working truck, trailer, van, double space or frontage over 10 feet or 3 metres. A standard single booth fits. Uncertain dimensions call for a question.
* **shade** means shade requested, sun to avoid or explicit heat damage. Unspecified cooling calls for a question. Hours are outside this score.

Correct means the full set matches, including questions. A missed need is any required yes without a yes. A false need is a yes without a required yes. Questions are not yeses. We count prompts separately. Six or fewer excerpts per model call, one pass, with the same quote checks and deterministic rules as the planner. Missing replies use the labelled offline reader. Recount saved predictions with `node tests/blind.mjs`.

## First and only pass on the fresh set

[Labels and public source URLs](blind.json) were committed in d961d67 after the reader and rubric (1e7f92a) and before [predictions](blind-results.json) in b6b36f2. The 34 excerpts come from 34 domains, mostly catering FAQs. Labels are an AI reviewer's interpretation, not vendor confirmations. Excerpts belong to their respective publishers and are quoted for evaluation.

**27/34 exact (79.4%).** All 21 definite requirements were detected. Zero missed, six extra. Of nine cases requiring a question, the reader asked four and asserted a need in the other five. It asked one extra question. All seven discrepancies are listed below. We counted six offline reads (19–24) because the reader had no usable model entries for them. All six matched. The remaining 21/28 matched using Gemma plus code. This does not measure the model alone.

| Row | Expected | Returned |
|---|---|---|
| 6 | Vendor can supply cover | Asked about shade |
| 10 | Ask about optional power | Required power |
| 11 | Ask which side faces the aisle | Required width |
| 16 | Vendor supplies power | Required power |
| 17 | Ask about seasonal shade | Required shade |
| 26 | Power, ask about shade alternatives | Power and shade |
| 28 | Ask how much space staff need | Required width |

After scoring we added rules for independent power, optional connections, uncertain frontage and shade alternatives. Unit tests use separate examples. We did not rerun this set or assign the follow-up changes a new accuracy score.

On our original 24 development examples, one intermediate run scored 21/24, adding a plug after an instruction in the note. After guarding against those instructions the frozen reader scored 22/24. It asked about the freezer supply and shade for eggs instead of asserting the two expected needs. The old six public examples reached 6/6 in development after previous tuning. The historical 1/6 and 3/6 are preserved in [the evidence log](evidence.md). Scores on different sets are not directly comparable.
