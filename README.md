# JS-Vuln-Stalker

Controlled study of browser JavaScript distributions. Inputs are inert local files.
The Spring form at http://127.0.0.1:8081/scraper reads the generated dev or test
page and reports file sizes and hashes. It does not crawl URLs or run ZAP.
Detection and evaluation are separate command-line steps. Never execute fixture
dependencies or deploy this corpus as an application.

## Application architecture

The Gradle 9.9.4 wrapper verifies its distribution checksum. Spring Boot
4.2.1 supplies the base dependency platform. gradle/libs.versions.toml
lists explicit versions including the Jackson and Mockito platforms and
the Thymeleaf and Logback overrides. Check the resolved test dependencies
with ./gradlew dependencies --configuration testRuntimeClasspath.
The Java toolchain requires Java 27. With SDKMAN initialized, run these
commands from the project root to select the pinned Temurin release.

    sdk env install
    sdk env
    java -version
    ./gradlew build

The version in .sdkmanrc is project-specific. Run sdk env again after
entering the checkout in a new shell unless SDKMAN auto-env is enabled.

FixtureController maps the existing /scraper form parameter url to dev or test.
FixtureCatalog accepts only a typed split. FixturePage validates the entire
list of references using jsoup before the catalog opens any script. An empty
page, an inline script or a repeated filename invalidates the fixture. Distinct
filenames with the same hash remain separate observations in page order. ScriptAsset holds the filename, streamed byte count and SHA-256.
Set STALKER_FIXTURE_DIRECTORY to point at a different trusted fixture directory.
No filename from the HTTP request is passed to the filesystem. Missing pages,
invalid script paths and symlinks return HTTP 503. Invalid splits return 400.

Run ./gradlew build to package the executable JAR and run tests. The full
manifest check runs when the generated corpus is present. The MVC tests use
temporary files and also run on a fresh checkout. Keep historical npm aliases
and the benchmark lockfile fixed when upgrading application dependencies.

## Reproduce the corpus

Use Node 26.13.1 and the committed npm lock. The 48 historical releases are
data dependencies. Their source paths and exact versions are in releases.txt.
Scripts verify package metadata before use. Distribution licenses remain with
the respective npm packages. Output and downloaded inputs are ignored by Git.

    mkdir -p build
    cd benchmark
    npm ci --legacy-peer-deps --ignore-scripts --no-audit --no-fund
    sh fetch.sh
    node generate.js

The first four release rows belong to dev. A is the original, B applies Terser
with comments retained, C removes comments and masks the literal version,
D applies B to C, E uses Rollup with tree shaking disabled, F contains synthetic
controls. Rollup may rewrite top-level this. These are identification fixtures,
with no guarantee of runtime equivalence. Manifest and split files live under out/.
From the project root run ./gradlew test with JDK 27 after generation to check
both pages against all 240 hashes. Use ./gradlew bootRun for the form.

## Replay archived results

From benchmark/ after generation with the archived out/ directory present,
run the following without model access or Grype. Replay checks stored SBOMs
against the reconstructed inventories and uses the archived scanner JSON.

    node evaluate.js pilot --replay
    node evaluate.js test --replay
    node report.js

## New local experiment

Use a separate working copy. These commands overwrite prior outputs. The run
used macOS 27.3 build 26C62, Swift 6.4.4 and Apple Foundation Models on device.
The OS can update weights. No model version identifier or token usage was exposed.
Install Grype 0.122.1 and use the exact database identified by snapshot.json
in the macOS default cache. An updated database will fail the digest check.
Age checks and updates are disabled only for this historical comparison.

    swiftc -parse-as-library Model.swift -o ../build/model
    node infer.js pilot
    node evaluate.js pilot

Review errors before proceeding. The historical pilot required a packages
object. The current parser also accepts bare arrays as used for test.

    node infer.js test
    node evaluate.js test
    for stage in repeat1 repeat2 repeat3; do node infer.js "$stage"; done
    node report.js

Manifest labels are joined after inference. Test data use 162 files, including
20 negative controls. Errors map to empty lists. Summary latencies are in ms
(p50 and p95 on uncached files). B2 shares B1 calls. Inventory JSON keeps
candidate and signature provenance. B1 SBOMs are hypotheses for scoring only.
PURLs require a recognized npm name and numeric triple. AJV checks CycloneDX
1.6 structure without optional format assertions. Grype results describe
agreement with one snapshot. They do not establish exploitability.

Metrics use set micro averages with NA for zero denominators. Library slices
include all components of bundles containing the selected library. Ambiguous
files are excluded only from exact file scoring. Stability compares sorted
lowercase names and raw versions including empty outputs. Bootstrap resamples
eight single-library clusters with replacement. This is exploratory analysis.

## Benchmark datasets

The scripts directly under `benchmark/` implement the original V1 study.
The [V2 protocol](benchmark/v2/README.md) uses the V1 pilot and an independent
holdout. Keep study outputs and manuscript files outside version control.
