package com.example.jsvulnstalker.controller;

import com.example.jsvulnstalker.dto.JSDataResponseDto;
import com.example.jsvulnstalker.service.JSDataScrapperService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@Controller
@RequiredArgsConstructor
public class ScrapperController {

    private final JSDataScrapperService jsDataScrapperService;

    @RequestMapping(value = "/scraper", method = RequestMethod.GET)
    public String scraper() {
        return "scraper";
    }

    @RequestMapping(value = "/scraper", method = RequestMethod.POST)
    public String scrapeJS(@RequestParam String url, Model model) {
       List<JSDataResponseDto> jsList = jsDataScrapperService.traverseAndCollectJSData(url);
       model.addAttribute("jsList", jsList);
       return "scraper";
    }


}
