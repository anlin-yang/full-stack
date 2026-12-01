package com.example.fullstack.blog.api;

import com.example.fullstack.blog.application.BlogService;
import com.example.fullstack.blog.domain.BlogPost;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/blog/posts")
public class BlogController {

    private final BlogService blogService;

    public BlogController(BlogService blogService) {
        this.blogService = blogService;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public BlogPostResponse create(
            Authentication authentication,
            @Valid @RequestBody CreateBlogPostRequest request
    ) {
        return BlogPostResponse.from(blogService.create(
                authentication.getName(),
                request.title(),
                request.summary(),
                request.content()
        ));
    }

    @GetMapping("/mine")
    public List<BlogPostResponse> mine(Authentication authentication) {
        return blogService.findMine(authentication.getName()).stream()
                .map(BlogPostResponse::from)
                .toList();
    }

    public record CreateBlogPostRequest(
            @NotBlank @Size(max = 200) String title,
            @NotBlank @Size(max = 500) String summary,
            @NotBlank @Size(max = 50_000) String content
    ) {
    }

    public record BlogPostResponse(
            long id,
            String title,
            String summary,
            String content,
            Instant createdAt,
            Instant updatedAt
    ) {
        static BlogPostResponse from(BlogPost post) {
            return new BlogPostResponse(
                    post.id(),
                    post.title(),
                    post.summary(),
                    post.content(),
                    post.createdAt(),
                    post.updatedAt()
            );
        }
    }
}
