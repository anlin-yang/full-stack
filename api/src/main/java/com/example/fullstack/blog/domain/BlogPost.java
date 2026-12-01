package com.example.fullstack.blog.domain;

import java.time.Instant;

public record BlogPost(
        long id,
        long authorId,
        String title,
        String summary,
        String content,
        Instant createdAt,
        Instant updatedAt
) {
}
