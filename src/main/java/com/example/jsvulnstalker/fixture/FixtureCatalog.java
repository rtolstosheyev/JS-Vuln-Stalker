package com.example.jsvulnstalker.fixture;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.DigestInputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;

import static java.nio.file.LinkOption.NOFOLLOW_LINKS;

public final class FixtureCatalog {
    public enum Split {
        DEV("dev.html"), TEST("test.html");

        private final String filename;

        Split(String filename) {
            this.filename = filename;
        }
    }

    private final Path site;

    public FixtureCatalog(Path site) {
        this.site = site;
    }

    public List<ScriptAsset> inventory(Split split) throws IOException {
        List<String> names;
        try (var page = open(split.filename)) {
            names = FixturePage.scriptNames(page);
        }
        var assets = new ArrayList<ScriptAsset>(names.size());
        for (var name : names) {
            assets.add(describe(name));
        }
        return List.copyOf(assets);
    }

    private InputStream open(String filename) throws IOException {
        var file = site.resolve(filename);
        if (!Files.isDirectory(site, NOFOLLOW_LINKS) || !Files.isRegularFile(file, NOFOLLOW_LINKS)) {
            throw new IOException("Missing or invalid fixture file: " + filename);
        }
        return Files.newInputStream(file, NOFOLLOW_LINKS);
    }

    private ScriptAsset describe(String name) throws IOException {
        try (var stream = new DigestInputStream(open(name), MessageDigest.getInstance("SHA-256"))) {
            long bytes = stream.transferTo(OutputStream.nullOutputStream());
            var hash = HexFormat.of().formatHex(stream.getMessageDigest().digest());
            return new ScriptAsset(name, bytes, hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
