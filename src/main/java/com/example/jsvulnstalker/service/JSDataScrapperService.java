package com.example.jsvulnstalker.service;

import com.example.jsvulnstalker.dto.JSDataResponseDto;
import com.example.jsvulnstalker.utils.JSNameExtractor;
import com.example.jsvulnstalker.utils.JSVersionExtractor;
import com.example.jsvulnstalker.utils.SSLHelper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.zaproxy.clientapi.core.Alert;
import org.zaproxy.clientapi.core.ClientApi;
import org.zaproxy.clientapi.core.ClientApiException;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class JSDataScrapperService {
    private final ClientApi zapClient = new ClientApi("0.0.0.0", 8090);
    private final JSNameExtractor JSNameExtractor;
    private final JSVersionExtractor JSVersionExtractor;

    /**
     * Retrieves all JS file URLs and their versions from the whole website.
     *
     * @param startUrl The starting URL of the website to scrape.
     * @return A list of JS file URLs and their versions.
     */
    public List<JSDataResponseDto> traverseAndCollectJSData(String startUrl) {
        SSLHelper.disableSSLCertificateChecking();
        try {
            // Access the start URL
            zapClient.accessUrl(startUrl);

            // Spider the site
            zapClient.spider.scan(startUrl, null, null, null, null);
            while (true) {
                Thread.sleep(2000);
                int progress = Integer.parseInt(String.valueOf(zapClient.spider.status(null)));
                if (progress >= 100) {
                    break;
                }
            }

            // Enable only the Retire.js passive scan rule
            zapClient.pscan.enableAllScanners(); // Enable all passive scan rules
            zapClient.pscan.setScannerAlertThreshold("10003", "HIGH"); // Set the threshold for Retire.js to HIGH

            // Collect Retire.js alerts
            List<Alert> retireJsAlerts = zapClient.getAlerts(startUrl, -1, -1)
                    .stream()
                    .filter(alert -> "10003".equals(alert.getPluginId())) // Retire.js Plugin ID is 10003
                    .toList();

            System.out.println("Retire.js alerts:");
            retireJsAlerts.forEach(System.out::println);

            // Extract JS Data from Retire.js alerts

            return retireJsAlerts.stream()
                    .map(alert -> {
                        String jsUrl = alert.getUrl();
                        String jsName = JSNameExtractor.extractName(alert.getDescription());
                        String jsVersion = JSVersionExtractor.extractVersion(alert.getEvidence());
                        List<String> cves = Arrays.asList(alert.getOther().split(","));

                        return JSDataResponseDto.builder()
                                .url(jsUrl)
                                .name(jsName)
                                .version(jsVersion)
                                .cves(cves)
                                .build();
                    })
                    .collect(Collectors.toList());
        } catch (ClientApiException | InterruptedException e) {
            e.printStackTrace();
            return Collections.emptyList();
        }
    }
}
