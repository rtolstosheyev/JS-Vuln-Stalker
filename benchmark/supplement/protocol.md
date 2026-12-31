# Secondary analyses on the frozen local corpus

All analyses are exploratory. Primary results were already known before these
choices. Use the same 162 local files and archived Apple responses. No live sites.
Retain the original six byte-ambiguous exclusions from exact scoring.

* Match adjacent npm name and numeric triple with optional .js suffix, separators,
  version marker and v. Use the fixed export vocabulary without manifest labels.
  Abstain on conflicts. Compare full text and model excerpts. Supplement empty
  names in the signature inventory with full metadata without replacing decisions.
* Remove the hybrid's name and version checks separately and together. Preserve
  canonicalization and conflict abstention. Also score the raw union of triples.
* Gate the model on an empty static inventory, no exact static result, or empty
  signatures plus metadata. Replay cached outputs. Sum observed static durations
  and model latencies once per distinct requested input. These estimates exclude
  orchestration and validation. Compare bundled files separately.
* Paired bootstrap over eight families, 10,000 draws, seed 20261231. Keep bundles
  intact, weighted by mean multiplicity of their families. Controls keep weight
  one. Report percentile bounds on differences in exact micro F1. Also drop
  one family and all bundles containing it, and check single-library files alone.
  Intervals are descriptive given few clusters.
* Compare the local Qwen3-1.7B Q8_0 with Apple using the same prompt, excerpts,
  four-field schema and 512 output tokens. Disable thinking, use temperature zero.
  Cache identical inputs. Decoding and runtimes differ. No paid endpoints.
