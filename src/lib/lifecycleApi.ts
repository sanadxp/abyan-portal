import { csrfHeaders } from './csrf';
import { API_BASE } from '../store';
import type { ProjectAction } from '../data/workflow';

async function req<T>(url: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const extra = ['POST', 'PUT', 'DELETE'].includes(method) ? csrfHeaders() : {};
  const full = url.startsWith('http') ? url : `${API_BASE}${url}`;
  const { headers: optHeaders, ...rest } = options;
  const r = await fetch(full, {
    ...rest,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...extra, ...(optHeaders as Record<string, string> || {}) },
  });
  if (!r.ok) {
    let m = 'تعذر تنفيذ العملية';
    try {
      const d = await r.json();
      if (d.error) m = d.error;
    } catch { /* ignore */ }
    throw new Error(m);
  }
  if (r.status === 204) return null as T;
  return r.json();
}

export interface TransitionInput {
  to_status: string;
  note?: string;
  progress?: number;
  executor?: string;
  planned_start?: string;
  planned_end?: string;
  actual_beneficiaries?: number;
  approval_note?: string;
  closure_type?: string;
  closure_note?: string;
}

export const listProjectActions = (projectId: string) =>
  req<{ items: ProjectAction[] }>(`/api/projects/${encodeURIComponent(projectId)}/actions`);

export const addProjectNote = (projectId: string, note: string) =>
  req<{ ok: boolean }>(`/api/projects/${encodeURIComponent(projectId)}/actions`, {
    method: 'POST',
    body: JSON.stringify({ note, action: 'note' }),
  });

export const transitionProject = (projectId: string, input: TransitionInput) =>
  req(`/api/projects/${encodeURIComponent(projectId)}/transition`, {
    method: 'POST',
    body: JSON.stringify(input),
  });

export const listAllActions = (limit = 200) =>
  req<{ items: (ProjectAction & { project_name?: string; project_district?: string })[] }>(`/api/actions?limit=${limit}`);

export interface Partner {
  id: string;
  name: string;
  type: string;
  type_label: string;
  sectors: string;
  districts: string;
  contact: string;
  address: string;
  created_at?: string;
  commitments?: number;
}

export interface Commitment {
  id: string;
  partner_id: string;
  partner_name: string;
  contact: string;
  project_id: string;
  district: string;
  sector: string;
  pillar: string;
  milestones: string;
  status: string;
  notes: string;
  created_by?: string;
  created_at?: string;
  updated_at?: string;
}

export const listPartners = () => req<{ items: Partner[] }>('/api/partners');
export const createPartner = (b: Partial<Partner>) =>
  req<Partner>('/api/partners', { method: 'POST', body: JSON.stringify(b) });
export const updatePartner = (id: string, b: Partial<Partner>) =>
  req<Partner>(`/api/partners/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(b) });
export const deletePartner = (id: string) =>
  req<{ ok: boolean }>(`/api/partners/${encodeURIComponent(id)}`, { method: 'DELETE' });

export const listCommitments = () => req<{ items: Commitment[] }>('/api/commitments');
export const createCommitment = (b: Partial<Commitment>) =>
  req<Commitment>('/api/commitments', { method: 'POST', body: JSON.stringify(b) });
export const updateCommitment = (id: string, b: Partial<Commitment>) =>
  req<Commitment>(`/api/commitments/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(b) });
export const deleteCommitment = (id: string) =>
  req<{ ok: boolean }>(`/api/commitments/${encodeURIComponent(id)}`, { method: 'DELETE' });

export interface MatrixRow {
  district: string;
  pillar: string;
  needs: number;
  needsCost: number;
  approved: number;
  inProgress: number;
  stalled: number;
  commitments: number;
  activeCommitments: number;
  gap: number;
  coverage: number;
}

export const getMatchingMatrix = () => req<{ items: MatrixRow[] }>('/api/matching-matrix');

export interface DistrictQuality {
  district: string;
  total: number;
  missingProgress: number;
  missingBeneficiaries: number;
  missingUpdatedAt: number;
  missingExecutor: number;
  missingDates: number;
  filled: number;
  fields: number;
  completeness: number;
}

export const getDataQuality = () => req<{ items: DistrictQuality[] }>('/api/data-quality');

export interface MonthlyReport {
  id: string;
  year: number;
  month: number;
  title: string;
  status: string;
  generated_by?: string;
  generated_at?: string;
  published_at?: string;
  snapshot?: MonthlySnapshot;
}

export interface MonthlySnapshot {
  year: number;
  month: number;
  title: string;
  period: string;
  generated_at: string;
  totals: {
    projects: number;
    updatedThisMonth: number;
    totalCost: number;
    totalBeneficiaries: number;
    urgent: number;
    approved: number;
    completed: number;
    stalled: number;
  };
  byStatus: Record<string, number>;
  byPillar: Record<string, { count: number; cost: number }>;
  byDistrict: Record<string, { count: number; cost: number; stalled: number }>;
  actions: { action: string; count: number }[];
  transitions: { status: string; count: number }[];
  highlights: string[];
}

export const listMonthlyReports = () => req<{ items: MonthlyReport[] }>('/api/reports/monthly');
export const generateMonthlyReport = (year?: number, month?: number) =>
  req<MonthlyReport>('/api/reports/monthly', { method: 'POST', body: JSON.stringify({ year, month }) });
export const getMonthlyReport = (id: string) =>
  req<MonthlyReport>(`/api/reports/monthly/${encodeURIComponent(id)}`);
export const publishMonthlyReport = (id: string) =>
  req<MonthlyReport>(`/api/reports/monthly/${encodeURIComponent(id)}/publish`, { method: 'POST' });

export interface TrackedRequest {
  type: string;
  table: string;
  ref_code: string;
  title: string;
  district: string;
  sector: string;
  status: string;
  due_date: string | null;
  overdue: boolean;
  response: string;
  response_published_at: string | null;
  created_at: string;
  updated_at: string;
}

export const trackRequest = (ref: string) =>
  req<TrackedRequest>(`/api/track?ref=${encodeURIComponent(ref)}`);

export interface PublishedResponse {
  id: string;
  ref_code: string;
  district: string;
  sector: string;
  category?: string;
  title?: string;
  description: string;
  response: string;
  status: string;
  created_at: string;
  updated_at: string;
  response_published_at: string;
}

export const listPublicResponses = (type: 'complaints' | 'proposals') =>
  req<{ items: PublishedResponse[] }>(`/api/public-responses?type=${type}`);
