import { csrfHeaders, request } from '@fullstack/api-client'
import type { BlogPost } from '@fullstack/shared-types'

export function listMyPosts(): Promise<BlogPost[]> {
  return request<BlogPost[]>('/api/blog/posts/mine')
}

export async function createPost(
  title: string,
  summary: string,
  content: string,
): Promise<BlogPost> {
  const headers = await csrfHeaders()
  return request<BlogPost>('/api/blog/posts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ title, summary, content }),
  })
}
