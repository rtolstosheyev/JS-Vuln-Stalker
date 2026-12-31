package com.example.jsvulnstalker.controller;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class FixtureControllerTest {
    @TempDir
    static Path site;

    @Autowired
    MockMvc mvc;

    @DynamicPropertySource
    static void configure(DynamicPropertyRegistry registry) {
        registry.add("stalker.fixture-directory", () -> site.toString());
    }

    @BeforeEach
    void writePage() throws IOException {
        Files.writeString(site.resolve("dev.html"), "<script src='a001.js'></script>");
        Files.writeString(site.resolve("a001.js"), "abc");
    }

    @Test
    void getShowsEmptyScraperForm() throws Exception {
        mvc.perform(get("/scraper")).andExpect(status().isOk())
                .andExpect(view().name("scraper"))
                .andExpect(model().attributeDoesNotExist("jsList"));
    }

    @Test
    void rendersActualAssetAndHash() throws Exception {
        mvc.perform(post("/scraper").param("url", "dev"))
                .andExpect(status().isOk()).andExpect(view().name("scraper"))
                .andExpect(content().string(containsString("a001.js")))
                .andExpect(content().string(containsString("<td>3</td>")))
                .andExpect(content().string(containsString(
                        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")));
    }

    @Test
    void postWithoutUrlReturnsBadRequest() throws Exception {
        mvc.perform(post("/scraper")).andExpect(status().isBadRequest());
    }

    @ParameterizedTest
    @ValueSource(strings = {"https://example.org", "../dev", "file:///tmp/test", ""})
    void rejectsUnknownSplit(String value) throws Exception {
        mvc.perform(post("/scraper").param("url", value)).andExpect(status().isBadRequest());
    }

    @ParameterizedTest
    @ValueSource(strings = {
            "<html></html>",
            "<script></script>",
            "<script src='a001.js'></script><script src='a001.js'></script>",
            "<script src='a001.js'></script><script src='a002.js'></script>"
    })
    void rejectsInvalidFixturesWithoutPartialInventory(String html) throws Exception {
        Files.writeString(site.resolve("dev.html"), html);
        mvc.perform(post("/scraper").param("url", "dev"))
                .andExpect(status().isServiceUnavailable());
    }

    @Test
    void missingFixtureReturnsUnavailable() throws Exception {
        mvc.perform(post("/scraper").param("url", "test")).andExpect(status().isServiceUnavailable());
    }
}
