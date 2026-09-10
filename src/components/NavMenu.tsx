import { useEffect, useRef, useState, type ComponentType } from 'react';
import { ChevronDown } from 'lucide-react';

export interface NavItem {
  id: string;
  name: string;
  icon: ComponentType<{ className?: string }>;
  perm?: string;
}

interface NavMenuProps {
  label: string;
  icon: ComponentType<{ className?: string }>;
  items: NavItem[];
  activeId: string;
  onSelect: (id: string) => void;
}

export const NavMenu = ({ label, icon: Icon, items, activeId, onSelect }: NavMenuProps) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const isActive = items.some((i) => i.id === activeId);

  return (
    <div
      className="relative"
      ref={ref}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-all ${
          isActive
            ? 'bg-[rgba(8,66,160,0.1)] text-[#87a9ff]'
            : 'text-[#a1a1a1] hover:text-[#d4d4d4] hover:bg-[#2a2a2a]'
        }`}
      >
        <Icon className="w-4 h-4" />
        {label}
        <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 top-full w-64 z-[60] animate-in">
          <div className="pt-2">
            <div className="rounded-2xl bg-[#252525] border border-[#3e3e3e]/70 shadow-slate-900/5 overflow-hidden p-1.5">
            {items.map((item) => {
              const ItemIcon = item.icon;
              const active = item.id === activeId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelect(item.id);
                    setOpen(false);
                  }}
                  className={`flex items-center gap-3 w-full px-3 py-2.5 rounded-xl text-sm transition-colors text-right ${
                    active
                      ? 'bg-[rgba(8,66,160,0.1)] text-[#87a9ff] font-semibold'
                      : 'text-[#a1a1a1] hover:bg-[#2a2a2a] hover:text-[#d4d4d4]'
                  }`}
                >
                  <span className={`inline-flex items-center justify-center w-8 h-8 rounded-lg ${active ? 'bg-[rgba(8,66,160,0.15)] text-[#87a9ff]' : 'bg-[#2a2a2a] text-[#a1a1a1]'}`}>
                    <ItemIcon className="w-4 h-4" />
                  </span>
                  {item.name}
                </button>
              );
            })}
          </div>
          </div>
        </div>
      )}
    </div>
  );
};
