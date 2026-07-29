package com.example.fullstack.identity.domain;

import java.time.Instant;

public record UserAccount(
        long id,
        String email,
        String displayName,
        String passwordHash,
        boolean enabled,
        Instant createdAt
) {
}
