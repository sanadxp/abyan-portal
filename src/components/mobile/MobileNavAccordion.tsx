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
    <div ref={groupRef} className="border-b border-[#333333] last:border-b-0">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className={`flex items-center gap-3 w-full px-4 py-3.5 text-right transition-colors ${
          isActive ? 'bg-[rgba(8,66,160,0.08)]' : 'hover:bg-[#2a2a2a]'
        }`}
      >
        <span
          className={`inline-flex items-center justify-center w-9 h-9 rounded-xl ${
            isActive ? 'bg-[rgba(8,66,160,0.15)] text-[#87a9ff]' : 'bg-[#2a2a2a] text-[#a1a1a1]'
          }`}
        >
          <GroupIcon className="w-4.5 h-4.5" />
        </span>
        <span
          className={`flex-1 text-sm font-semibold ${
            isActive ? 'text-[#87a9ff]' : 'text-[#d4d4d4]'
          }`}
        >
          {label}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-[#71717a] transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="bg-[#2a2a2a]/50 py-1 animate-in">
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
                    ? 'bg-[rgba(8,66,160,0.1)] text-[#87a9ff] font-semibold'
                    : 'text-[#a1a1a1] hover:bg-[#2a2a2a]'
                }`}
              >
                <span
                  className={`inline-flex items-center justify-center w-7 h-7 rounded-lg ${
                    active
                      ? 'bg-[rgba(8,66,160,0.15)] text-[#87a9ff]'
                      : 'bg-[#252525] text-[#71717a] border border-[#3e3e3e]'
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
