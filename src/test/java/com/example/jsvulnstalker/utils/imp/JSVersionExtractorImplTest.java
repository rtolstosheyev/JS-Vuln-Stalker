package com.example.jsvulnstalker.utils.imp;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import org.junit.jupiter.params.provider.ValueSource;

import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JSVersionExtractorImplTest {

    private final JSVersionExtractorImpl extractor = new JSVersionExtractorImpl();

    static Stream<Arguments> supportedFormats() {
        return Stream.of(
                Arguments.of("version: \"1.2.3\"", "1.2.3"),
                Arguments.of("version='4.5.6'", "4.5.6"),
                Arguments.of("version = 7.8.9", "7.8.9"),
                Arguments.of("/*! jQuery v3.4.1 | (c) OpenJS Foundation */", "3.4.1"),
                Arguments.of("lodash version 4.17.20", "4.17.20"),
                Arguments.of("VERSION=2.0.1", "2.0.1")
        );
    }

    @ParameterizedTest
    @MethodSource("supportedFormats")
    void extractsVersionFromSupportedFormats(String content, String expected) {
        assertThat(extractor.extractVersion(content)).isEqualTo(expected);
    }

    @Test
    void returnsFirstMatchingPatternWhenSeveralVersionsArePresent() {
        String content = "built with v9.9.9, version: \"1.0.0\"";

        assertThat(extractor.extractVersion(content)).isEqualTo("1.0.0");
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "no version here", "version: 1.2", "abcv1.2.3"})
    void returnsUnknownWhenNoVersionFound(String content) {
        assertThat(extractor.extractVersion(content)).isEqualTo("Unknown");
    }

    @Test
    void throwsOnNullContent() {
        assertThatThrownBy(() -> extractor.extractVersion(null))
                .isInstanceOf(NullPointerException.class);
    }
}
