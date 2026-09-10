import { type ComponentType, type RefObject } from 'react';
import { ChevronDown } from 'lucide-react';

export interface MobileNavItem {
  id: string;
  name: string;
  icon: ComponentType<{ className?: string }>;
}

interface MobileNavAccordionProps {
  label: string;
  icon: ComponentType<{ className?: string }>;
  items: MobileNavItem[];
  activeId: string;
  onSelect: (id: string) => void;
  isOpen: boolean;
  onToggle: () => void;
  groupRef?: RefObject<HTMLDivElement | null>;
}

export const MobileNavAccordion = ({
  label,
  icon: GroupIcon,
  items,
  activeId,
  onSelect,
  isOpen,
  onToggle,
  groupRef,
}: MobileNavAccordionProps) => {
  const isActive = items.some((i) => i.id === activeId);

  return (
    <div ref={groupRef} className="border-b border-slate-100 last:border-b-0">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className={`flex items-center gap-3 w-full px-4 py-3.5 text-right transition-colors ${
          isActive ? 'bg-emerald-50/60' : 'hover:bg-slate-50'
        }`}
      >
        <span
          className={`inline-flex items-center justify-center w-9 h-9 rounded-xl ${
            isActive ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-500'
          }`}
        >
          <GroupIcon className="w-4.5 h-4.5" />
        </span>
        <span
          className={`flex-1 text-sm font-semibold ${
            isActive ? 'text-emerald-700' : 'text-slate-700'
          }`}
        >
          {label}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="bg-slate-50/50 py-1 animate-in">
          {items.map((item) => {
            const ItemIcon = item.icon;
            const active = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item.id)}
                className={`flex items-center gap-3 w-full px-4 py-3 pe-12 text-right transition-colors ${
                  active
                    ? 'bg-emerald-50 text-emerald-700 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span
                  className={`inline-flex items-center justify-center w-7 h-7 rounded-lg ${
                    active
                      ? 'bg-emerald-100 text-emerald-600'
                      : 'bg-white text-slate-400 border border-slate-200'
                  }`}
                >
                  <ItemIcon className="w-3.5 h-3.5" />
                </span>
                <span className="text-sm">{item.name}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
