package com.example.jsvulnstalker;

import com.example.jsvulnstalker.fixture.FixtureCatalog;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;

import java.nio.file.Path;

@SpringBootApplication
public class JsVulnStalkerApplication {

    @Bean
    FixtureCatalog fixtureCatalog(@Value("${stalker.fixture-directory}") Path directory) {
        return new FixtureCatalog(directory);
    }

    public static void main(String[] args) {
        SpringApplication.run(JsVulnStalkerApplication.class, args);
    }

}
