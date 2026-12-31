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
