# Unified local study protocol

The release table is ordered. The first 16 families (the two previous study
samples) are development data. The final eight are held out. No material from
previously scored families is eligible for the final test. All splits, sample
indices, context and scanner pins live in protocol.json. Do not select variants
after viewing test scores. Reuse an existing log only to resume the same run.

## Inputs

Use distribution files without executing them. A is original, B applies
Terser with comments kept, C removes comments and masks the release string,
D minifies C. E combines two or three modules with Rollup tree shaking off.
F contains generated dependency-free controls. No runtime equivalence is
assumed. This is static analysis of local artifacts, without browser capture.
Check that names, full file hashes and model input hashes do not cross splits.

## Comparisons

B0 is Retire.js content-only. B1 is the default on-device Apple model with
a structured response, greedy decoding and at most 512 output tokens.
Input is at most 1800 UTF-16 units plus separators (head, centre and tail).
B2 combines both, requiring literal name and version support for new model
proposals. Multiple candidate versions cause abstention. Literal presence can
be coincidental, particularly in bundles. EXACT means a proposed numeric triple.
The same model prediction is reused for identical input within each run.
No labels, paths, URLs or package dictionaries enter model input. The SBOM
exporter restricts package URLs to a fixed npm vocabulary covering the corpus.
A wrong identity outside this list still counts against file-level precision.

## Endpoints

Primary comparison is B2 versus B0 micro F1 on file, package and exact release
triples, excluding byte-identical files with conflicting labels. Unavailable
versions count as misses. Secondary comparisons include names, unique PURLs,
advisory pairs relative to a manifest SBOM, negative controls and errors.
Name and version scores are also reported by transformation and by files
containing a library. Missing output is distinct from a failed model call.
Undefined ratios are NA. Time includes process launch for B1 and excludes
startup for B0. No external inference API is used.

Three additional runs each cover the same 24 test files. Report changed
sorted name/version lists among comparable pairs and failed calls separately.
Report an exploratory paired library cluster bootstrap interval on single-file
name F1 only (10,000 draws). Eight families limit generalization. Grype uses a
fixed historical snapshot. Agreement does not establish reachability or
exhaustive advisory coverage. The model may have seen public releases in
training. This protocol was specified after development experiments.
