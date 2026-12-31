# V2 · independent local inventory check

The [protocol](protocol.md) describes the independent holdout. The original
V1 scripts live one directory above. Use Node 26 and run all commands from benchmark/.
The historical releases in both npm lockfiles are data. Never execute them.

## Offline scoring after package installation

    npm ci --legacy-peer-deps --ignore-scripts --no-audit --no-fund
    npm ci --prefix v2 --ignore-scripts --no-audit --no-fund
    node generate.js
    node v2/generate.js
    node --test v2/evidence.test.js

To replay a private run, place its pilot.jsonl and holdout.jsonl in
out/v2/ after generating the fixtures. Keep these files outside Git.

    node v2/score.js pilot
    node v2/score.js holdout
    node v2/audit.js

Audit checks full hashes, split isolation, model input hashes, cache reuse and
exact counts. Inspect out/v2/*-evidence.json for individual decisions. Raw model
strings may quote untrusted package text. Counts of withheld versions include missed names. A
prediction for a wrong name can contribute both a missing and a spurious pair.

## Fresh model run

Use an Apple Silicon Mac with Foundation Models enabled. The recorded system
was macOS 27.3 (26C62), Swift 6.4.4, system default model. Weights and token
usage are opaque. Prepare the fixtures as above. The pilot uses V1 IDs only.
If the original pilot is absent, run the V1 pilot first or restore
its predictions to out/pilot/predictions.jsonl from private storage.

    sh fetch.sh
    mkdir -p ../build
    swiftc -parse-as-library v2/Model.swift -o ../build/model-v2
    node v2/run.js pilot
    node v2/score.js pilot
    node v2/run.js holdout
    node v2/score.js holdout
    node v2/audit.js

Each invocation replaces its stage log. The 900 and 1800 budgets share a
cache within each stage. The static baseline is repeated in tables to aid
comparison and is independent of model context size.
