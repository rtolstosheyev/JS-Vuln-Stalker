package com.example.jsvulnstalker.fixture;

import tools.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.HashMap;

import static org.junit.jupiter.api.Assertions.*;
import static org.junit.jupiter.api.Assumptions.assumeTrue;

class FixtureTest {
    @Test
    void rejectsRelativeReferencesAndSymlinks(@TempDir Path site) throws IOException {
        Files.writeString(site.resolve("a001.js"), "abc");
        site = Files.createDirectory(site.resolve("site"));
        var catalog = new FixtureCatalog(site);
        var page = site.resolve("dev.html");
        Files.writeString(page, "<script src='../a001.js'></script>");
        assertThrows(IOException.class, () -> catalog.inventory(FixtureCatalog.Split.DEV));
        Files.writeString(page, "<script src='a001.js'></script>");
        Files.createSymbolicLink(site.resolve("a001.js"), site.getParent().resolve("a001.js"));
        Files.createSymbolicLink(site.resolve("test.html"), page);
        assertThrows(IOException.class, () -> catalog.inventory(FixtureCatalog.Split.DEV));
        assertThrows(IOException.class, () -> catalog.inventory(FixtureCatalog.Split.TEST));
    }

    @Test
    void preservesOrderAndDistinctFilesWithIdenticalBytes(@TempDir Path site) throws IOException {
        Files.writeString(site.resolve("test.html"),
                "<script src='a002.js'></script><script src='a001.js'></script>");
        Files.writeString(site.resolve("a001.js"), "same");
        Files.writeString(site.resolve("a002.js"), "same");
        var assets = new FixtureCatalog(site).inventory(FixtureCatalog.Split.TEST);
        assertEquals(2, assets.size());
        assertEquals("a002.js", assets.getFirst().filename());
        assertEquals("a001.js", assets.getLast().filename());
        assertEquals(assets.getFirst().sha256(), assets.getLast().sha256());
    }

    @Test
    void generatedPagesMatchEveryManifestHash() throws Exception {
        var path = Path.of("benchmark/out/study/manifest.jsonl");
        assumeTrue(Files.exists(path), "Generate benchmark first");
        var mapper = new ObjectMapper();
        var expected = new HashMap<String, String>();
        for (var line : Files.readAllLines(path)) {
            var row = mapper.readTree(line);
            expected.put(row.path("split").asString() + "/" + row.path("artifact_id").asString()
                    + ".js", row.path("sha256").asString());
        }
        assertEquals(438, expected.size());
        var catalog = new FixtureCatalog(Path.of("benchmark/out/study/site"));
        for (var page : new String[]{"dev", "test"}) {
            var assets = catalog.inventory(FixtureCatalog.Split.valueOf(page.toUpperCase(java.util.Locale.ROOT)));
            assertEquals(page.equals("dev") ? 276 : 162, assets.size());
            for (var asset : assets) {
                assertTrue(asset.bytes() > 0);
                assertEquals(expected.remove(page + "/" + asset.filename()), asset.sha256());
            }
        }
        assertTrue(expected.isEmpty());
    }
}
