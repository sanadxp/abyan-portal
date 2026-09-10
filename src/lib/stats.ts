import type { Project } from '../data/meta';

export const avgBeneficiaries = (projects: Project[]): number => {
  const withBen = projects.filter((p) => (p.beneficiaries || 0) > 0);
  if (withBen.length === 0) return 0;
  const sum = withBen.reduce((s, p) => s + (p.beneficiaries || 0), 0);
  return Math.round(sum / withBen.length);
};
