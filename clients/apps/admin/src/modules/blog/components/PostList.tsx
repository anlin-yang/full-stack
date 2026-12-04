import type { BlogPost } from '@fullstack/shared-types'
import { formatDateTime } from '@fullstack/utils'

export function PostList({ posts }: { posts: BlogPost[] }) {
  return (
    <div className="post-list">
      <div className="section-label">MY POSTS · {posts.length}</div>
      {posts.length === 0 ? (
        <p className="empty-posts">还没有文章，创建第一篇吧。</p>
      ) : posts.map((post) => (
        <article key={post.id}>
          <h3>{post.title}</h3>
          <p>{post.summary}</p>
          <time>{formatDateTime(post.createdAt)}</time>
        </article>
      ))}
    </div>
  )
}
