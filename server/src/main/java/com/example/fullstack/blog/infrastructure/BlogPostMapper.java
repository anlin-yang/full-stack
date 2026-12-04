package com.example.fullstack.blog.infrastructure;

import com.example.fullstack.blog.domain.BlogPost;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Options;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;
import java.util.Optional;

@Mapper
public interface BlogPostMapper {

    @Insert("""
            INSERT INTO blog_post (author_id, title, summary, content)
            VALUES (#{authorId}, #{title}, #{summary}, #{content})
            """)
    @Options(useGeneratedKeys = true, keyProperty = "id")
    int insert(MutableBlogPost post);

    @Select("""
            SELECT id, author_id, title, summary, content, created_at, updated_at
            FROM blog_post
            WHERE id = #{id} AND author_id = #{authorId}
            """)
    Optional<BlogPost> findOwnedById(@Param("id") long id, @Param("authorId") long authorId);

    @Select("""
            SELECT id, author_id, title, summary, content, created_at, updated_at
            FROM blog_post
            WHERE author_id = #{authorId}
            ORDER BY created_at DESC, id DESC
            """)
    List<BlogPost> findAllByAuthorId(@Param("authorId") long authorId);

    final class MutableBlogPost {
        private Long id;
        private final long authorId;
        private final String title;
        private final String summary;
        private final String content;

        public MutableBlogPost(long authorId, String title, String summary, String content) {
            this.authorId = authorId;
            this.title = title;
            this.summary = summary;
            this.content = content;
        }

        public Long getId() {
            return id;
        }

        public void setId(Long id) {
            this.id = id;
        }

        public long getAuthorId() {
            return authorId;
        }

        public String getTitle() {
            return title;
        }

        public String getSummary() {
            return summary;
        }

        public String getContent() {
            return content;
        }
    }
}
