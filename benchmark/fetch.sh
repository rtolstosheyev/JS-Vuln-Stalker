#!/bin/sh
set -eu
mkdir -p cache
curl -fsSL https://raw.githubusercontent.com/RetireJS/retire.js/46c10534043892c7a1ff42002ae3e42e4762d848/repository/jsrepository-v5.json -o cache/signatures.json
for file in bom-1.6 jsf-0.82 spdx; do
  curl -fsSL "https://raw.githubusercontent.com/CycloneDX/specification/1.6/schema/$file.schema.json" -o cache/$file.json
done
shasum -a 256 -c checksums.txt
