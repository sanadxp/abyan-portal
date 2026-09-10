import { csrfHeaders } from './csrf';
import { API_BASE } from '../store';

async function authFetch(url: string, options: RequestInit = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const extra = ['POST', 'PUT', 'DELETE'].includes(method) ? csrfHeaders() : {};
  const { headers: optHeaders, ...rest } = options;
  const full = url.startsWith('http') ? url : `${API_BASE}${url}`;
  const r = await fetch(full, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...extra, ...(optHeaders || {}) },
    ...rest,
  });
  if (!r.ok) {
    let m = 'تعذر تنفيذ العملية';
    try {
      const d = await r.json();
      if (d.error) m = d.error;
    } catch {
      /* ignore */
    }
    throw new Error(m);
  }
  if (r.status === 204) return null;
  return r.json();
}

export interface MissingItem {
  id: string;
  name: string;
  issues: string[];
}
export interface MissingData {
  total: number;
  count: number;
  summary: { progress: number; beneficiaries: number; updatedAt: number };
  items: MissingItem[];
}
export const getMissingData = () => authFetch('/api/projects/missing') as Promise<MissingData>;

export interface SessionRecord {
  id: string;
  user_id: string;
  username: string;
  display_name: string;
  created_at: string;
  last_seen: string;
  expires_at: string;
  ip: string;
  user_agent: string;
}
export const listSessions = () => authFetch('/api/auth/sessions') as Promise<{ sessions: SessionRecord[] }>;
export const revokeSession = (id: string) =>
  authFetch(`/api/auth/sessions/${id}`, { method: 'DELETE' });

export interface AuditEntry {
  id: number;
  ts: string;
  actor: string;
  role: string;
  action: string;
  entity: string;
  entity_id: string;
  ip: string;
  detail: string;
}
export const listAudit = (limit = 500) =>
  authFetch(`/api/audit?limit=${limit}`) as Promise<{ entries: AuditEntry[] }>;
