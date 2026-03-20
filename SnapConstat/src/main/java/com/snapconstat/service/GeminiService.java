package com.snapconstat.service;

import com.snapconstat.dto.GeminiApiResponse;
import com.snapconstat.exception.GeminiApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;

@Service
public class GeminiService {

    private static final Logger log = LoggerFactory.getLogger(GeminiService.class);

    private final RestTemplate restTemplate;

    @Value("${gemini.api.key}")
    private String apiKey;

    @Value("${gemini.model}")
    private String geminiModel;

    public GeminiService(RestTemplate restTemplate) {
        this.restTemplate = restTemplate;
    }

    /**
     * Sends an image + text prompt to Gemini and returns the raw text response.
     *
     * @param imageBytes  raw bytes of the uploaded image
     * @param mimeType    MIME type (e.g. "image/jpeg")
     * @param prompt      the text prompt to send alongside the image
     * @return the raw text content from Gemini (should be JSON)
     */
    public String analyzeImage(byte[] imageBytes, String mimeType, String prompt) {
        String base64Image = Base64.getEncoder().encodeToString(imageBytes);

        // Build request payload
        Map<String, Object> inlineData = Map.of(
                "mimeType", mimeType,
                "data", base64Image
        );
        Map<String, Object> imagePart = Map.of("inlineData", inlineData);
        Map<String, Object> textPart  = Map.of("text", prompt);

        Map<String, Object> content = Map.of(
                "parts", List.of(imagePart, textPart)
        );

        Map<String, Object> generationConfig = Map.of(
                "temperature", 0.2,
                "topP", 0.8,
                "maxOutputTokens", 2048,
                "responseMimeType", "application/json"
        );

        Map<String, Object> requestBody = Map.of(
                "contents", List.of(content),
                "generationConfig", generationConfig
        );

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);

        String url = "https://generativelanguage.googleapis.com/v1beta/models/"
                + geminiModel + ":generateContent?key=" + apiKey;

        log.debug("Sending request to Gemini API model: {}", geminiModel);

        ResponseEntity<GeminiApiResponse> response;
        try {
            response = restTemplate.exchange(
                    url,
                    HttpMethod.POST,
                    new HttpEntity<>(requestBody, headers),
                    GeminiApiResponse.class
            );
        } catch (Exception ex) {
            throw new GeminiApiException("Failed to call Gemini API: " + ex.getMessage(), ex);
        }

        GeminiApiResponse body = response.getBody();
        if (body == null || body.getCandidates() == null || body.getCandidates().isEmpty()) {
            throw new GeminiApiException("Gemini returned an empty response.");
        }

        try {
            String text = body.getCandidates()
                    .get(0)
                    .getContent()
                    .getParts()
                    .get(0)
                    .getText();

            log.debug("Gemini response text: {}", text);
            return text;
        } catch (NullPointerException | IndexOutOfBoundsException ex) {
            throw new GeminiApiException("Could not extract text from Gemini response structure.");
        }
    }

    /**
     * Sends multiple images + a text prompt to Gemini in a single request.
     */
    public String analyzeMultipleImages(List<byte[]> imageBytesList, List<String> mimeTypes, String prompt) {
        List<Map<String, Object>> parts = new ArrayList<>();

        for (int i = 0; i < imageBytesList.size(); i++) {
            String base64 = Base64.getEncoder().encodeToString(imageBytesList.get(i));
            parts.add(Map.of("inlineData", Map.of(
                    "mimeType", mimeTypes.get(i),
                    "data", base64
            )));
        }
        parts.add(Map.of("text", prompt));

        Map<String, Object> content = Map.of("parts", parts);

        Map<String, Object> generationConfig = Map.of(
                "temperature", 0.2,
                "topP", 0.8,
                "maxOutputTokens", 4096,
                "responseMimeType", "application/json"
        );

        Map<String, Object> requestBody = Map.of(
                "contents", List.of(content),
                "generationConfig", generationConfig
        );

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);

        String url = "https://generativelanguage.googleapis.com/v1beta/models/"
                + geminiModel + ":generateContent?key=" + apiKey;

        log.debug("Sending multi-image request to Gemini API ({} images)", imageBytesList.size());

        ResponseEntity<GeminiApiResponse> response;
        try {
            response = restTemplate.exchange(
                    url,
                    HttpMethod.POST,
                    new HttpEntity<>(requestBody, headers),
                    GeminiApiResponse.class
            );
        } catch (Exception ex) {
            throw new GeminiApiException("Failed to call Gemini API (multi-image): " + ex.getMessage(), ex);
        }

        GeminiApiResponse body = response.getBody();
        if (body == null || body.getCandidates() == null || body.getCandidates().isEmpty()) {
            throw new GeminiApiException("Gemini returned an empty response (multi-image).");
        }

        try {
            return body.getCandidates().get(0).getContent().getParts().get(0).getText();
        } catch (NullPointerException | IndexOutOfBoundsException ex) {
            throw new GeminiApiException("Could not extract text from Gemini multi-image response.");
        }
    }
}
