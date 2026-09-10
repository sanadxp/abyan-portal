import { csrfHeaders } from './csrf';
import { API_BASE } from '../store';
import type { Scope } from './rbac';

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

export interface UserRecord {
  id: string;
  username: string;
  display_name: string;
  role: string;
  role_id: string | null;
  role_name?: string;
  scope: Scope;
  perms?: string[];
  active: number | boolean;
  created_at?: string;
}

export interface RoleRecord {
  id: string;
  key: string;
  name: string;
  description: string;
  permissions: string[];
  is_system: boolean;
}

export const listUsers = () => authFetch('/api/users') as Promise<{ users: UserRecord[] }>;
export const createUser = (u: { username: string; displayName: string; password: string; roleId: string; scope?: Scope; perms?: string[] }) =>
  authFetch('/api/users', { method: 'POST', body: JSON.stringify(u) });
export const updateUser = (id: string, patch: Record<string, unknown>) =>
  authFetch(`/api/users/${id}`, { method: 'PUT', body: JSON.stringify(patch) });
export const deleteUser = (id: string) =>
  authFetch(`/api/users/${id}`, { method: 'DELETE' });
export const changePassword = (id: string, data: { currentPassword?: string; newPassword: string }) =>
  authFetch(`/api/users/${id}/password`, { method: 'POST', body: JSON.stringify(data) });

export const listRoles = () => authFetch('/api/roles') as Promise<{ roles: RoleRecord[] }>;
export const createRole = (r: { name: string; description?: string; permissions: string[] }) =>
  authFetch('/api/roles', { method: 'POST', body: JSON.stringify(r) });
export const updateRole = (id: string, patch: { name?: string; description?: string; permissions?: string[] }) =>
  authFetch(`/api/roles/${id}`, { method: 'PUT', body: JSON.stringify(patch) });
export const deleteRole = (id: string) =>
  authFetch(`/api/roles/${id}`, { method: 'DELETE' });
