import { csrfHeaders } from './csrf';
import { API_BASE } from '../store';

async function authFetch(url: string, options: RequestInit = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const extra = ['POST', 'PUT', 'DELETE'].includes(method) ? csrfHeaders() : {};
  const { headers: optHeaders, ...rest } = options;
  const full = url.startsWith('http') ? url : `${API_BASE}${url}`;
  const r = await fetch(full, {
    ...rest,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...extra, ...(optHeaders || {}) },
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

export interface Complaint {
  id: string;
  ref_code: string;
  citizen_name: string;
  contact: string;
  district: string;
  sector: string;
  category: string;
  description: string;
  response: string;
  status: string;
  assigned_to: string;
  due_date?: string;
  published?: number;
  response_published_at?: string;
  overdue?: boolean;
  days_left?: number | null;
  created_at: string;
  updated_at: string;
}

export interface Proposal {
  id: string;
  ref_code: string;
  citizen_name: string;
  contact: string;
  district: string;
  sector: string;
  title: string;
  description: string;
  response: string;
  status: string;
  assigned_to: string;
  due_date?: string;
  published?: number;
  response_published_at?: string;
  overdue?: boolean;
  days_left?: number | null;
  created_at: string;
  updated_at: string;
}

export interface ProjectDocument {
  id: string;
  project_id: string;
  title: string;
  category: string;
  file_name: string;
  original_name: string;
  file_path: string;
  uploaded_by: string;
  created_at: string;
}

export interface ComplaintSubmit {
  name: string;
  contact?: string;
  district?: string;
  sector?: string;
  category?: string;
  subject?: string;
  message: string;
}
export interface ProposalSubmit {
  name: string;
  contact?: string;
  district?: string;
  sector?: string;
  category?: string;
  title: string;
  message: string;
}

// Public submissions (no auth).
export const submitComplaint = (p: ComplaintSubmit) =>
  fetch(`${API_BASE}/api/complaints`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(p),
  }).then((r) => {
    if (!r.ok) throw new Error('تعذر الإرسال');
    return r.json() as Promise<{ ok: boolean; id: string; ref_code?: string }>;
  });
export const submitProposal = (p: ProposalSubmit) =>
  fetch(`${API_BASE}/api/proposals`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(p),
  }).then((r) => {
    if (!r.ok) throw new Error('تعذر الإرسال');
    return r.json() as Promise<{ ok: boolean; id: string; ref_code?: string }>;
  });

export const listComplaints = () => authFetch('/api/complaints') as Promise<{ items: Complaint[] }>;
export const respondComplaint = (id: string, b: { status?: string; response?: string; published?: boolean; due_date?: string }) =>
  authFetch(`/api/complaints/${id}`, { method: 'PUT', body: JSON.stringify(b) });
export const listProposals = () => authFetch('/api/proposals') as Promise<{ items: Proposal[] }>;
export const respondProposal = (id: string, b: { status?: string; response?: string; published?: boolean; due_date?: string }) =>
  authFetch(`/api/proposals/${id}`, { method: 'PUT', body: JSON.stringify(b) });

export const listDocuments = (projectId: string) =>
  authFetch(`/api/documents?projectId=${encodeURIComponent(projectId)}`) as Promise<{ items: ProjectDocument[] }>;
export const deleteDocument = (id: string) => authFetch(`/api/documents/${id}`, { method: 'DELETE' });
export type DocRow = ProjectDocument;
export const fileUrl = (filename: string) => `${API_BASE}/uploads/documents/${encodeURIComponent(filename)}`;

export async function uploadDocument(projectId: string, file: File, meta: { title?: string; category?: string } = {}) {
  const fd = new FormData();
  fd.append('file', file);
  fd.append('projectId', projectId);
  if (meta.title) fd.append('title', meta.title);
  if (meta.category) fd.append('category', meta.category);
  const headers = csrfHeaders() as Record<string, string>;
  delete (headers as any)['Content-Type'];
  const r = await fetch(`${API_BASE}/api/documents`, {
    method: 'POST',
    credentials: 'include',
    headers,
    body: fd,
  });
  if (!r.ok) {
    let m = 'تعذر الرفع';
    try { const d = await r.json(); if (d.error) m = d.error; } catch { /* ignore */ }
    throw new Error(m);
  }
  return r.json();
}
