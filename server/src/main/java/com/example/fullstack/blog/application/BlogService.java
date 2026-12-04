package com.example.fullstack.blog.application;

import com.example.fullstack.blog.domain.BlogPost;
import com.example.fullstack.blog.infrastructure.BlogPostMapper;
import com.example.fullstack.blog.infrastructure.BlogPostMapper.MutableBlogPost;
import com.example.fullstack.identity.application.IdentityService;
import com.example.fullstack.identity.domain.UserAccount;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class BlogService {

    private final BlogPostMapper blogPostMapper;
    private final IdentityService identityService;

    public BlogService(BlogPostMapper blogPostMapper, IdentityService identityService) {
        this.blogPostMapper = blogPostMapper;
        this.identityService = identityService;
    }

    @Transactional
    public BlogPost create(String authorEmail, String title, String summary, String content) {
        UserAccount author = identityService.findRequired(authorEmail);
        MutableBlogPost post = new MutableBlogPost(
                author.id(),
                title.strip(),
                summary.strip(),
                content.strip()
        );
        blogPostMapper.insert(post);
        return blogPostMapper.findOwnedById(post.getId(), author.id())
                .orElseThrow(() -> new IllegalStateException("Created blog post was not found"));
    }

    public List<BlogPost> findMine(String authorEmail) {
        UserAccount author = identityService.findRequired(authorEmail);
        return blogPostMapper.findAllByAuthorId(author.id());
    }
}
