# V2 · local inventory experiment

Keep V1 frozen. Compare standalone Retire.js 6.1.3, Apple structured output and
a conservative hybrid. Each gets the same local files. The model sees only three
equal fragments from head, centre and tail, or the full short script. Primary
budget 1800 UTF-16 units, secondary 900. Greedy, 512 output tokens, no retries.
Use identical input once per run. Date, model output and prompt hash are logged.
No scripts are executed. Training overlap is unknown.

Pilot uses the V1 development sample. Independent holdout has four previously
unused families, two releases each, four transformations per release and four
original controls. No bundles. All methods and both budgets must be reported.
Versions and package aliases are locked in the local package-lock. No tuning
on the holdout. Measure set micro F1 over (file,name) and (file,name,version).
Exclude byte-identical inputs with conflicting labels only from exact scoring.
Also count collisions at the model input level separately. Report invocation
failures independently of empty valid outputs and count missing predictions
as misses for end-to-end recall. Unknown version never earns an exact match.

EXACT denotes a single predicted numeric triple, not verified correctness.
AI is scored as returned after normalization. Hybrid requires literal presence
of a proposed new name and numeric version in the file. Separate occurrences
can be unrelated. Conflicting triples cause abstention. Preserve raw candidates.
No labels or oracle ambiguity flags enter inference. Small descriptive study,
no vulnerability evaluation or significance claims for V2.
