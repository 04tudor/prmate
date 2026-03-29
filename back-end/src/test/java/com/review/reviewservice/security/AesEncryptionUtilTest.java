package com.review.reviewservice.security;

import org.junit.jupiter.api.Test;

public class AesEncryptionUtilTest {
    @Test
    public void generateBase64Key() throws Exception {
        String base64Key = AesEncryptionUtil.generateBase64Key();
        System.out.println("Generated Base64 AES Key: " + base64Key);
    }
}

