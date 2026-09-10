import { api, apiForm, API_BASE } from '../store';

export interface Publication {
  id: string;
  title: string;
  category: string;
  description: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export function fileUrl(id: string, inline = false) {
  return `${API_BASE}/api/publications/${encodeURIComponent(id)}/file${inline ? '?inline=1' : ''}`;
}

export async function listPublications(q?: string, category?: string): Promise<Publication[]> {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (category) params.set('category', category);
  const qs = params.toString();
  const data = await api<{ publications: Publication[] }>(`/api/publications${qs ? `?${qs}` : ''}`);
  return data.publications;
}

export async function uploadPublication(form: FormData): Promise<unknown> {
  return apiForm('/api/publications', form, 'POST');
}

export async function updatePublication(id: string, form: FormData): Promise<unknown> {
  return apiForm(`/api/publications/${encodeURIComponent(id)}`, form, 'PUT');
}

export async function deletePublication(id: string): Promise<unknown> {
  return api<{ ok: boolean }>(`/api/publications/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
