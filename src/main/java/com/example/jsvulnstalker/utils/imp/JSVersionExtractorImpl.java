package com.example.jsvulnstalker.utils.imp;

import com.example.jsvulnstalker.utils.JSVersionExtractor;
import org.springframework.stereotype.Service;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class JSVersionExtractorImpl implements JSVersionExtractor {
    // Define common version patterns
    private static final String[] VERSION_PATTERNS = {
            "\\bversion\\s*[:=]\\s*['\"]?(\\d+\\.\\d+\\.\\d+)['\"]?",  // version: "1.2.3"
            "\\bv(\\d+\\.\\d+\\.\\d+)\\b",                            // v1.2.3
            "\\bversion\\s*(\\d+\\.\\d+\\.\\d+)\\b"                   // version 1.2.3
    };

    /**
     * Extracts the version from a given JavaScript file content.
     *
     * @param content The content of the JavaScript file.
     * @return The extracted version or "Unknown" if not found.
     */
    @Override
    public String extractVersion(String content) {
        for (String pattern : VERSION_PATTERNS) {
            Pattern regex = Pattern.compile(pattern, Pattern.CASE_INSENSITIVE);
            Matcher matcher = regex.matcher(content);
            if (matcher.find()) {
                return matcher.group(1);
            }
        }
        return "Unknown";
    }
}
