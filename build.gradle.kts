plugins {
    java
    alias(libs.plugins.spring.boot)
}

group = "com.example"
version = "0.0.1-SNAPSHOT"

java {
    toolchain.languageVersion = JavaLanguageVersion.of(27)
}

repositories {
    mavenCentral()
}

dependencies {
    implementation(platform(org.springframework.boot.gradle.plugin.SpringBootPlugin.BOM_COORDINATES))
    implementation("org.springframework.boot:spring-boot-starter-thymeleaf")
    implementation("org.springframework.boot:spring-boot-starter-webmvc")
    implementation(libs.jsoup)
    implementation(platform(libs.jackson.bom))
    constraints {
        implementation(libs.thymeleaf.spring)
        implementation(libs.logback.classic)
    }

    testImplementation(platform(libs.mockito.bom))

    testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

tasks.test {
    useJUnitPlatform()
    inputs.files(fileTree("benchmark/out/study") { include("site/**", "manifest.jsonl") }).withPropertyName("fixtureOutput")
}
