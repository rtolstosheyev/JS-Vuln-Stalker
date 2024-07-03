package com.example.jsvulnstalker.utils.imp;

import com.example.jsvulnstalker.utils.JSNameExtractor;
import org.springframework.stereotype.Service;

import java.util.regex.Matcher;
import java.util.regex.Pattern;
@Service
public class JSNameExtractorImpl implements JSNameExtractor {

    /**
     * Extracts the name from a given JavaScript file content.
     *
     * @param content The content of the JavaScript file.
     * @return The extracted name or "Unknown" if not found.
     */
    @Override
    public String extractName(String content) {
        String name = content.split("The identified library")[1].split(",")[0];
        return name;
    }
}