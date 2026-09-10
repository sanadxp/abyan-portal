import { useCallback, useEffect, useState } from 'react';
import type { Project } from './data/meta';
import { csrfHeaders } from './lib/csrf';

export const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '';
const API = '/api/projects';

const FETCH_TIMEOUT_MS = 20_000;

async function fetchWithTimeout(url: string, init?: RequestInit, timeoutMs = FETCH_TIMEOUT_MS): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

export interface ProjectInput {
  name: string;
  sector: string;
  pillar: string;
  district: string;
  location: string;
  status: Project['status'];
  priority: Project['priority'];
  progress: number;
  cost: number;
  beneficiaries: number;
  components: string;
  studyStatus: string;
  agency: string;
  notes: string;
}

export async function api<T>(url: string, options?: RequestInit): Promise<T> {
  const method = (options?.method || 'GET').toUpperCase();
  const extra = ['POST', 'PUT', 'DELETE'].includes(method) ? csrfHeaders() : {};
  const { headers: optHeaders, ...rest } = options || {};
  const res = await fetchWithTimeout(`${API_BASE}${url}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...extra, ...(optHeaders || {}) },
    ...rest,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function apiForm<T>(url: string, form: FormData, method = 'POST'): Promise<T> {
  const res = await fetchWithTimeout(`${API_BASE}${url}`, {
    credentials: 'include',
    method,
    headers: csrfHeaders(),
    body: form,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

const PROJECTS_CACHE_KEY = 'abyan_projects_cache';
const CACHE_TTL_MS = 60_000;

function readCache(): Project[] | null {
  try {
    const raw = sessionStorage.getItem(PROJECTS_CACHE_KEY);
    if (!raw) return null;
    const { data, ts } = JSON.parse(raw);
    if (Date.now() - ts > CACHE_TTL_MS) return null;
    return data;
  } catch {
    return null;
  }
}

function writeCache(data: Project[]) {
  try {
    sessionStorage.setItem(PROJECTS_CACHE_KEY, JSON.stringify({ data, ts: Date.now() }));
  } catch { /* quota exceeded — ignore */ }
}

function clearCache() {
  try { sessionStorage.removeItem(PROJECTS_CACHE_KEY); } catch { /* ignore */ }
}

export function useProjects() {
  const [projects, setProjects] = useState<Project[]>(() => readCache() ?? []);
  const [ready, setReady] = useState(() => readCache() !== null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api<Project[]>(API);
      setProjects(data);
      setError(null);
      writeCache(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذر تحميل البيانات');
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const addProject = useCallback(
    async (input: ProjectInput): Promise<Project> => {
      const created = await api<Project>(API, { method: 'POST', body: JSON.stringify(input) });
      setProjects((prev) => [created, ...prev]);
      clearCache();
      return created;
    },
    [],
  );

  const updateProject = useCallback(async (id: string, patch: Partial<ProjectInput>) => {
    const updated = await api<Project>(`${API}/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    setProjects((prev) => prev.map((p) => (p.id === id ? updated : p)));
    clearCache();
  }, []);

  const deleteProject = useCallback(async (id: string) => {
    await api<{ ok: boolean }>(`${API}/${encodeURIComponent(id)}`, { method: 'DELETE' });
    setProjects((prev) => prev.filter((p) => p.id !== id));
    clearCache();
  }, []);

  const resetData = useCallback(async () => {
    await api<{ ok: boolean }>('/api/reset', { method: 'POST' });
    clearCache();
    await load();
  }, [load]);

  return { projects, addProject, updateProject, deleteProject, resetData, ready, error, reload: load };
}
