package com.example.jsvulnstalker.fixture;

import org.jsoup.Jsoup;

import java.io.IOException;
import java.io.InputStream;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.regex.Pattern;

/** Validates the generated page before any referenced asset is opened. */
final class FixturePage {
    private static final Pattern ASSET = Pattern.compile("a[0-9]{3}\\.js");

    private FixturePage() {}

    static List<String> scriptNames(InputStream page) throws IOException {
        var document = Jsoup.parse(page, "UTF-8", "");
        var names = new LinkedHashSet<String>();
        for (var script : document.select("script")) {
            var name = script.attr("src");
            if (!ASSET.matcher(name).matches()) {
                throw new IOException("Missing or invalid script reference");
            }
            if (!names.add(name)) {
                throw new IOException("Duplicate script reference: " + name);
            }
        }
        if (names.isEmpty()) {
            throw new IOException("Fixture page contains no scripts");
        }
        return List.copyOf(names);
    }
}
