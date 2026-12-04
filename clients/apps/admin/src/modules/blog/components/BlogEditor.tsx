import type { FormEvent } from 'react'
import { useAsyncAction } from '@shared/hooks/useAsyncAction'
import { createPost } from '../api'
import { useMyPosts } from '../hooks/useMyPosts'
import { PostList } from './PostList'

export function BlogEditor({ onMessage }: { onMessage: (message: string) => void }) {
  const { posts, setPosts } = useMyPosts()
  const { busy, run } = useAsyncAction()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)

    await run(async () => {
      try {
        const created = await createPost(
          String(data.get('title')),
          String(data.get('summary')),
          String(data.get('content')),
        )
        setPosts((current) => [created, ...current])
        onMessage(`文章《${created.title}》已写入数据库。`)
        form.reset()
      } catch (error) {
        onMessage(error instanceof Error ? error.message : '文章保存失败，请重试。')
      }
    })
  }

  return (
    <div className="blog-editor">
      <div className="section-label">NEW BLOG POST</div>
      <h2>创建博文</h2>
      <form onSubmit={submit}>
        <label>
          标题
          <input name="title" maxLength={200} required placeholder="文章标题" />
        </label>
        <label>
          摘要
          <textarea name="summary" maxLength={500} required rows={3} placeholder="用几句话概括文章" />
        </label>
        <label>
          正文
          <textarea name="content" maxLength={50000} required rows={10} placeholder="开始写作…" />
        </label>
        <button className="primary" disabled={busy}>{busy ? '保存中…' : '保存到数据库'}</button>
      </form>

      <PostList posts={posts} />
    </div>
  )
}
