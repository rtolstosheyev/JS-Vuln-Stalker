package com.example.jsvulnstalker.controller;

import com.example.jsvulnstalker.fixture.FixtureCatalog;
import com.example.jsvulnstalker.fixture.FixtureCatalog.Split;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;

@Controller
@RequestMapping("/scraper")
public class FixtureController {
    private final FixtureCatalog catalog;

    public FixtureController(FixtureCatalog catalog) {
        this.catalog = catalog;
    }

    @GetMapping
    public String form() {
        return "scraper";
    }

    @PostMapping
    public String inventory(@RequestParam("url") String page, Model model) {
        var split = switch (page) {
            case "dev" -> Split.DEV;
            case "test" -> Split.TEST;
            default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Expected dev or test");
        };
        try {
            model.addAttribute("jsList", catalog.inventory(split));
            model.addAttribute("split", page);
            return "scraper";
        } catch (IOException e) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Check local fixture", e);
        }
    }
}
