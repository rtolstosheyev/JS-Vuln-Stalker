# Secondary comparisons

Run from benchmark/ after the frozen test or after restoring its private data.
The supplementary scripts do not change the original study fingerprint. They
are post hoc analyses, described in [protocol.md](protocol.md).

    node --test *.test.js supplement/*.test.js
    node supplement/compare.js

Results stay under out/study/supplement/. The comparator checks archived
predictions against original decisions. It reads any gated.json and gated-N.json
runs. Estimated times sum cached call costs, actual timings include local reads,
validation and scoring decisions. Wall times are machine-dependent.

    swiftc -parse-as-library Model.swift -o ../build/study-model
    node supplement/gated.js

A fresh run replaces gated.json. Rename it to gated-1.json to preserve it.
For the optional second model, place a verified llama.cpp b13848 executable
and companion libraries in ../build/comparison/runtime/ and Qwen3-1.7B Q8_0
in ../build/comparison/qwen.gguf. The weights come from Qwen/Qwen3-1.7B-GGUF
revision 90862c4b9d2787eaed51d12237eafdfe7c5f6077. The runner verifies the
weight digest, uses an offline Unix socket with four slots and resumes an
incomplete qwen.jsonl. Move completed logs aside before a new measurement.

    node supplement/qwen.js
    node supplement/compare.js --qwen

For replay with private logs only the last command is needed. The regex and
Apple comparisons also run without Qwen. Compare exact scores and interval
bounds across replays. The cost estimate for Cascade includes a new local
regex timing so can vary. Do not commit generated outputs or manuscripts.

## Optional Claude Code comparison

From benchmark/, run `node supplement/claude.js` for an offline input check.
After signing in with `claude auth login`, set STUDY_CLAUDE_MODEL to a pinned
model ID in the environment (default alias sonnet). Only run the following
with permission to send public fixture excerpts to Anthropic and use quota.

    node supplement/claude.js --run
    node supplement/compare.js --claude

Each unique excerpt goes to a fresh CLI process with the inventory prompt,
structured output, no built-in tools and no configured external MCP servers.
A failed call stops the run. Resume with the same model and command.
Keep claude.jsonl and claude-*.json private. Record the CLI version and
resolved model IDs from modelUsage. Report this as a separate post hoc
CLI comparison. Timing includes process startup and network latency.
Token summaries omit cache reads and writes. The CLI controls sampling.

Both supplementary model flags also replay the OnEmpty policy. Keep every
nonempty static inventory, including name-only findings. Otherwise use the
corresponding hybrid. The estimated model time sums recorded durations once
per selected excerpt and excludes static analysis. This is a counterfactual
replay, not a separately timed run. Family bootstrap contrasts compare each
secondary hybrid with signatures, signatures plus metadata and the Apple
hybrid, and compare the gated policy with the full secondary hybrid.
