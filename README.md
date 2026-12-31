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

## One benchmark, two partitions

The [protocol](benchmark/protocol.md) specifies one implementation for the
development and independent test sets. The historical samples now belong to
development. Configuration lives in benchmark/protocol.json. Outputs stay in
benchmark/out/study/ and are excluded from Git. Never publish run data, logs
or manuscripts with source code.

Run from benchmark/ with Node 26. The lockfile contains historical releases
as input data. Disable lifecycle scripts. Generation needs no model access.

    npm ci --legacy-peer-deps --ignore-scripts --no-audit --no-fund
    sh fetch.sh
    npm run bench -- generate

From the repository root, run ./gradlew build to verify every generated page
and hash. The default Spring page shows dev or test. For inference use macOS
with Swift 6.4 and Apple Foundation Models enabled. Use Grype 0.122.1 and the
pinned database in its default macOS cache. A mismatched digest stops scoring.
The snapshot is fixed for research and may be stale. From benchmark/ run

    npm run bench -- pilot
    npm run bench -- test

Review the pilot before the test. The test command runs the complete test
partition followed by three repeats and reporting. The optional dev command
scores the entire development partition. Completed model calls are reused
when rerunning a stage. Move out/study/ to private storage before starting
a distinct experiment. Never mix logs across protocols.

For replay, restore private study outputs under out/study/, regenerate the
same fixtures and run npm run bench -- replay. This checks stored predictions
and SBOMs and reads saved scanner reports without model calls or Grype.
Use npm test after generation for the Node tests. Earlier formats are
available at the pre-unification source revision in Git history. Do not
combine their metrics with the current study.

## Exploratory publication checks

See [secondary analyses](benchmark/supplement/README.md) for the metadata
comparator, hybrid ablations, paired exact-F1 interval, conditional execution
and optional second on-device model. These analyses reuse the original split
and do not modify the primary experiment.
