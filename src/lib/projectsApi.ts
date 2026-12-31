import { api, apiForm } from '../store';
import type { Project } from '../data/meta';

export interface ImportRowError {
  row: number;
  reason: string;
}

export interface ImportResult {
  inserted: number;
  skipped: number;
  errors: ImportRowError[];
}

export async function importProjects(form: FormData): Promise<ImportResult> {
  return apiForm<ImportResult>('/api/projects/import', form, 'POST');
}

export async function listProjects(): Promise<Project[]> {
  return api<Project[]>('/api/projects');
}
