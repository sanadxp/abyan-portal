import { MapPin, Building2, ChevronLeft } from 'lucide-react';
import { Badge, ProgressBar, statusVariant, priorityVariant } from '../ui';
import { formatCurrency, formatNum, type Project } from '../../data/meta';

interface MobileProjectCardProps {
  project: Project;
  onClick: () => void;
}

export const MobileProjectCard = ({ project, onClick }: MobileProjectCardProps) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full text-right bg-white rounded-2xl border border-slate-200/60 p-4 hover:shadow-md hover:border-emerald-200 transition-all duration-200 active:scale-[0.98]"
  >
    <div className="flex items-start justify-between gap-3 mb-3">
      <div className="flex-1 min-w-0">
        <p className="text-xs font-mono text-slate-400 mb-1">{project.id}</p>
        <h3 className="text-sm font-bold text-slate-800 line-clamp-2 leading-snug">{project.name}</h3>
      </div>
      <ChevronLeft className="w-5 h-5 text-slate-300 shrink-0 mt-1" />
    </div>

    <div className="flex items-center gap-2 text-xs text-slate-500 mb-3">
      <span className="inline-flex items-center gap-1">
        <MapPin className="w-3.5 h-3.5" />
        {project.district}
      </span>
      <span className="text-slate-300">·</span>
      <span className="inline-flex items-center gap-1 truncate">
        <Building2 className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">{project.sector}</span>
      </span>
    </div>

    <div className="flex items-center gap-2 mb-3">
      <Badge variant={statusVariant(project.status)}>{project.status}</Badge>
      <Badge variant={priorityVariant(project.priority)}>{project.priority}</Badge>
    </div>

    <ProgressBar value={project.progress} />

    <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100">
      <span className="text-sm font-bold text-slate-700 tabular-nums">{formatCurrency(project.cost)}</span>
      <span className="text-xs text-slate-500 tabular-nums">{formatNum(project.beneficiaries)} مستفيد</span>
    </div>
  </button>
);
