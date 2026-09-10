import { api, apiForm, API_BASE } from '../store';

export interface NewsPost {
  id: string;
  title: string;
  category: string;
  date: string;
  excerpt: string;
  accent: string;
  body: string;
  image: string | null;
  video: string | null;
  pinned?: boolean;
  createdAt?: string;
}

export function newsMediaUrl(id: string, type: 'image' | 'video') {
  return `${API_BASE}/api/news/${encodeURIComponent(id)}/media?type=${type}`;
}

export async function listNews(): Promise<NewsPost[]> {
  const data = await api<{ posts: NewsPost[] }>('/api/news');
  return data.posts;
}

export async function getNews(id: string): Promise<NewsPost> {
  return api<NewsPost>(`/api/news/${encodeURIComponent(id)}`);
}

export async function createNews(form: FormData) {
  return apiForm('/api/news', form, 'POST');
}

export async function updateNews(id: string, form: FormData) {
  return apiForm(`/api/news/${encodeURIComponent(id)}`, form, 'PUT');
}

export async function deleteNews(id: string) {
  return api<{ ok: boolean }>(`/api/news/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
