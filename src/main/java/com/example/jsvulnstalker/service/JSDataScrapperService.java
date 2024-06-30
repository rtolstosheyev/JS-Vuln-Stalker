package com.example.jsvulnstalker.service;

import com.example.jsvulnstalker.dto.JSDataResponseDto;
import com.example.jsvulnstalker.utils.JSNameExtractor;
import com.example.jsvulnstalker.utils.JSVersionExtractor;
import io.github.bonigarcia.wdm.WebDriverManager;
import lombok.RequiredArgsConstructor;
import org.openqa.selenium.*;
import org.openqa.selenium.firefox.FirefoxDriver;
import org.openqa.selenium.firefox.FirefoxOptions;
import org.openqa.selenium.support.ui.ExpectedConditions;
import org.openqa.selenium.support.ui.WebDriverWait;
import org.springframework.stereotype.Service;

import java.net.MalformedURLException;
import java.net.URL;
import java.time.Duration;
import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class JSDataScrapperService {
    private final JSVersionExtractor jsVersionExtractor;
    private final JSNameExtractor jsNameExtractor;

    /**
     * Retrieves all JS file URLs and their versions from the whole website.
     *
     * @param startUrl The starting URL of the website to scrape.
     * @return A list of JS file URLs and their versions.
     */
    public List<JSDataResponseDto> traverseAndCollectJSData(String startUrl) {
        FirefoxOptions options = new FirefoxOptions();
        WebDriverManager.firefoxdriver().setup();

        // Set script timeout to 60 seconds
        options.setCapability("timeouts", Map.of("script", Duration.ofSeconds(60).toMillis()));

        System.out.println("Starting FirefoxDriver");
        System.out.println("Start URL: " + startUrl);

        WebDriver driver = new FirefoxDriver(options);
        Queue<String> queue = new LinkedList<>();
        Set<String> visited = new HashSet<>();
        List<JSDataResponseDto> jsDataList = new ArrayList<>();

        queue.add(startUrl);
        String baseDomain = getBaseDomain(startUrl);

        try {
            while (!queue.isEmpty()) {
                String url = queue.poll();
                if (url == null || visited.contains(url)) {
                    continue;
                }

                visited.add(url);
                driver.get(url);

                // Wait for the page to load
                new WebDriverWait(driver, Duration.ofSeconds(10)).until(
                        ExpectedConditions.presenceOfElementLocated(By.tagName("body"))
                );

                // Collect all JS file URLs and inline JS content
                List<WebElement> scriptElements = getElementsWithRetry(driver, By.tagName("script"));
                jsDataList.addAll(scriptElements.stream().map(element -> {
                    String src = getAttributeWithRetry(element, "src");
                    String content = null;
                    if (src == null || src.isEmpty()) {
                        content = getAttributeWithRetry(element, "innerHTML");
                    } else {
                        // Use JavaScript to fetch the external script content with retry logic
                        content = fetchScriptContentWithRetry(driver, src, 3);
                    }

                    String version = jsVersionExtractor.extractVersion(content != null ? content : "");
                    String name = jsNameExtractor.extractName(src != null ? src : "");
                    return JSDataResponseDto.builder()
                            .url(src)
                            .name(name)
                            .version(version)
                            .build();
                }).collect(Collectors.toList()));

                // Collect all links on the current page and add them to the queue
                List<WebElement> links = getElementsWithRetry(driver, By.tagName("a"));
                for (WebElement link : links) {
                    String href = getLinkHref(link);
                    if (href != null && !visited.contains(href) && isSameDomain(href, baseDomain)) {
                        queue.add(href);
                    }
                }
            }
        } finally {
            // Close the driver
            driver.quit();
        }

        return jsDataList;
    }

    /**
     * Safely gets the href attribute of a link element, handling potential stale element references.
     *
     * @param link The WebElement representing the link.
     * @return The href attribute of the link, or null if it cannot be retrieved.
     */
    private String getLinkHref(WebElement link) {
        try {
            return link.getAttribute("href");
        } catch (StaleElementReferenceException e) {
            System.err.println("Stale element reference: " + e.getMessage());
            return null;
        }
    }

    /**
     * Retrieves elements with retry logic to handle stale element references.
     *
     * @param driver The WebDriver instance.
     * @param by     The locator used to find the elements.
     * @return A list of WebElements.
     */
    private List<WebElement> getElementsWithRetry(WebDriver driver, By by) {
        int attempts = 0;
        while (attempts < 3) {
            try {
                return driver.findElements(by);
            } catch (StaleElementReferenceException e) {
                attempts++;
                System.err.println("Stale element reference encountered, retrying... (" + attempts + ")");
            }
        }
        return Collections.emptyList();
    }

    /**
     * Safely gets the attribute of an element, handling potential stale element references.
     *
     * @param element The WebElement.
     * @param attribute The attribute to retrieve.
     * @return The attribute value, or null if it cannot be retrieved.
     */
    private String getAttributeWithRetry(WebElement element, String attribute) {
        int attempts = 0;
        while (attempts < 3) {
            try {
                return element.getAttribute(attribute);
            } catch (StaleElementReferenceException e) {
                attempts++;
                System.err.println("Stale element reference encountered, retrying... (" + attempts + ")");
            }
        }
        return null;
    }

    /**
     * Fetches the script content with retry logic to handle document unload errors.
     *
     * @param driver The WebDriver instance.
     * @param src    The source URL of the script.
     * @param retries The number of retry attempts.
     * @return The script content as a string.
     */
    private String fetchScriptContentWithRetry(WebDriver driver, String src, int retries) {
        int attempts = 0;
        while (attempts < retries) {
            try {
                Object result = ((JavascriptExecutor) driver).executeAsyncScript(
                        "var callback = arguments[arguments.length - 1];" +
                                "fetch(arguments[0]).then(response => response.text()).then(callback).catch(callback);", src);
                if (result instanceof String) {
                    return (String) result;
                } else if (result instanceof LinkedHashMap) {
                    // Handle potential LinkedHashMap result
                    System.err.println("Unexpected result type: LinkedHashMap. Returning null.");
                    return null;
                }
            } catch (WebDriverException e) {
                if (e.getMessage().contains("Document was unloaded")) {
                    attempts++;
                    System.err.println("Document was unloaded error encountered, retrying... (" + attempts + ")");
                } else {
                    throw e;
                }
            }
        }
        return null;
    }

    /**
     * Checks if a URL belongs to the same domain as the base domain.
     *
     * @param url        The URL to check.
     * @param baseDomain The base domain to compare against.
     * @return True if the URL belongs to the same domain, false otherwise.
     */
    private boolean isSameDomain(String url, String baseDomain) {
        return getBaseDomain(url).equals(baseDomain);
    }

    /**
     * Extracts the base domain from a given URL.
     *
     * @param url The URL to extract the base domain from.
     * @return The base domain of the URL.
     */
    private String getBaseDomain(String url) {
        try {
            URL parsedUrl = new URL(url);
            return parsedUrl.getHost();
        } catch (MalformedURLException e) {
            System.err.println("Malformed URL: " + e.getMessage());
            return "";
        }
    }
}
