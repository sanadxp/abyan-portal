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
    className="w-full text-right bg-[#252525] rounded-2xl border border-[#3e3e3e]/60 p-4 hover:bg-[#2a2a2a] hover:border-[rgba(8,66,160,0.25)] transition-all duration-200 active:scale-[0.98]"
  >
    <div className="flex items-start justify-between gap-3 mb-3">
      <div className="flex-1 min-w-0">
        <p className="text-xs font-mono text-[#71717a] mb-1">{project.id}</p>
        <h3 className="text-sm font-bold text-[#d4d4d4] line-clamp-2 leading-snug">{project.name}</h3>
      </div>
      <ChevronLeft className="w-5 h-5 text-[#52525b] shrink-0 mt-1" />
    </div>

    <div className="flex items-center gap-2 text-xs text-[#b8b8b8] mb-3">
      <span className="inline-flex items-center gap-1">
        <MapPin className="w-3.5 h-3.5" />
        {project.district}
      </span>
      <span className="text-[#52525b]">·</span>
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

    <div className="flex items-center justify-between mt-3 pt-3 border-t border-[#333333]">
      <span className="text-sm font-bold text-[#d4d4d4] tabular-nums">{formatCurrency(project.cost)}</span>
      <span className="text-xs text-[#b8b8b8] tabular-nums">{formatNum(project.beneficiaries)} مستفيد</span>
    </div>
  </button>
);
