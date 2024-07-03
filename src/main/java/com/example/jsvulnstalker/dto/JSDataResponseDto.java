package com.example.jsvulnstalker.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;

import java.util.List;

@AllArgsConstructor
@Data
@Builder
public class JSDataResponseDto {
    private String url;
    private String name;
    private String version;
    private List<String> cves;
}
