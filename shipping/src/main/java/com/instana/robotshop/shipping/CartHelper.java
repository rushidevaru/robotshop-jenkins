package com.instana.robotshop.shipping;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.IOException;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.apache.http.client.config.RequestConfig;
import org.apache.http.client.methods.CloseableHttpResponse;
import org.apache.http.client.methods.HttpPost;
import org.apache.http.entity.StringEntity;
import org.apache.http.impl.client.HttpClients;
import org.apache.http.impl.client.CloseableHttpClient;

public class CartHelper {
    private static final Logger logger = LoggerFactory.getLogger(CartHelper.class);

    private String baseUrl;

    public CartHelper(String baseUrl) {
        this.baseUrl = baseUrl;
    }

    public String addToCart(String id, String data) {
        logger.info("Adding shipping to cart {}", id);

        RequestConfig requestConfig = RequestConfig.custom()
            .setConnectTimeout(5000)
            .setConnectionRequestTimeout(5000)
            .setSocketTimeout(10000)
            .build();

        try (CloseableHttpClient httpClient = HttpClients.custom()
                .setDefaultRequestConfig(requestConfig)
                .build()) {

            HttpPost postRequest = new HttpPost(baseUrl + id);

            StringEntity payload = new StringEntity(data, "UTF-8");
            payload.setContentType("application/json");
            postRequest.setEntity(payload);

            try (CloseableHttpResponse response = httpClient.execute(postRequest)) {

                int statusCode = response.getStatusLine().getStatusCode();

                if (statusCode == 200 && response.getEntity() != null) {
                    StringBuilder buffer = new StringBuilder();

                    try (BufferedReader reader = new BufferedReader(
                            new InputStreamReader(
                                response.getEntity().getContent(), "UTF-8"))) {

                        String line;
                        while ((line = reader.readLine()) != null) {
                            buffer.append(line);
                        }
                    }

                    return buffer.toString();
                }

                logger.error("Cart service returned HTTP status {}", statusCode);
                return "";
            }

        } catch (Exception e) {
            logger.error("Failed to add shipping to cart {}", id, e);
            return "";
        }
    }
}
