package com.example.jsvulnstalker.utils.imp;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JSNameExtractorImplTest {

    private final JSNameExtractorImpl extractor = new JSNameExtractorImpl();

    @Test
    void extractsTextBetweenMarkerAndFirstComma() {
        String description = "The identified library jquery, version 3.4.1 is vulnerable.";

        assertThat(extractor.extractName(description)).isEqualTo(" jquery");
    }

    @Test
    void returnsRestOfTextWhenNoCommaFollowsMarker() {
        String description = "The identified library bootstrap";

        assertThat(extractor.extractName(description)).isEqualTo(" bootstrap");
    }

    @Test
    void throwsWhenMarkerIsMissing() {
        assertThatThrownBy(() -> extractor.extractName("Some unrelated alert description"))
                .isInstanceOf(ArrayIndexOutOfBoundsException.class);
    }
}
