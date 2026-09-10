import { useEffect, useRef, useCallback, useState } from 'react';
import { X } from 'lucide-react';
import { MobileNavAccordion, type MobileNavItem } from './MobileNavAccordion';
import { Logo } from '../Logo';

interface NavGroup {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  items: MobileNavItem[];
}

interface MobileDrawerProps {
  open: boolean;
  onClose: () => void;
  groups: NavGroup[];
  activeId: string;
  onSelect: (id: string) => void;
  user?: { username: string; display_name?: string; role_name?: string } | null;
  onLogout?: () => void;
  onLogin?: () => void;
}

export const MobileDrawer = ({
  open,
  onClose,
  groups,
  activeId,
  onSelect,
  user,
  onLogout,
  onLogin,
}: MobileDrawerProps) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const [openGroupId, setOpenGroupId] = useState<string | null>(null);
  const groupsRef = useRef(groups);
  groupsRef.current = groups;

  const groupRefsRef = useRef(new Map<string, React.RefObject<HTMLDivElement | null>>());
  const groupRefs = groupRefsRef.current;
  for (const g of groups) {
    if (!groupRefs.has(g.id)) {
      groupRefs.set(g.id, { current: null });
    }
  }

  const handleClose = useCallback(() => {
    onClose();
  }, [onClose]);

  const handleToggle = useCallback((groupId: string) => {
    setOpenGroupId((prev) => (prev === groupId ? null : groupId));
  }, []);

  useEffect(() => {
    if (!open) return;
    previousFocus.current = document.activeElement as HTMLElement;
    const timer = setTimeout(() => panelRef.current?.focus(), 50);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, handleClose]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
      previousFocus.current?.focus();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const activeGroup = groupsRef.current.find((g) => g.items.some((i) => i.id === activeId));
    if (activeGroup) {
      setOpenGroupId(activeGroup.id);
      const raf = requestAnimationFrame(() => {
        setTimeout(() => {
          const ref = groupRefs.get(activeGroup.id);
          ref?.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 350);
      });
      return () => { cancelAnimationFrame(raf); };
    }
  }, [open, activeId, groupRefs]);

  const handleSelect = (id: string) => {
    onSelect(id);
    handleClose();
  };

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-[900] bg-slate-900/50 backdrop-blur-sm transition-opacity duration-300 lg:hidden"
          onClick={handleClose}
          aria-hidden="true"
        />
      )}

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="قائمة التنقل"
        tabIndex={-1}
        className={`fixed top-0 right-0 bottom-0 z-[950] w-[min(85vw,320px)] bg-[#252525] transition-transform duration-300 ease-out lg:hidden ${
          open ? 'translate-x-0' : 'translate-x-full'
        }`}
        style={{ willChange: 'transform' }}
      >
        <div className="flex items-center justify-between px-4 py-4 border-b border-[#333333]">
          <div className="flex items-center gap-2.5">
            <Logo size={32} className="rounded-lg" />
            <span className="text-sm font-bold text-[#d4d4d4]">أبين للتنمية</span>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-[#2a2a2a] text-[#b8b8b8] transition-colors"
            aria-label="إغلاق القائمة"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {user && (
          <div className="px-4 py-3 border-b border-[#333333] bg-[rgba(8,66,160,0.08)]">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[rgba(8,66,160,0.15)] flex items-center justify-center text-[#87a9ff] font-bold text-sm">
                {(user.display_name || user.username).charAt(0)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-[#d4d4d4] truncate">
                  {user.display_name || user.username}
                </p>
                <p className="text-xs text-[#87a9ff]">{user.role_name}</p>
              </div>
            </div>
          </div>
        )}

        <nav className="overflow-y-auto overscroll-contain" style={{ height: 'calc(100vh - 64px)' }}>
          {groups.map((g) => (
            <MobileNavAccordion
              key={g.id}
              label={g.label}
              icon={g.icon}
              items={g.items}
              activeId={activeId}
              onSelect={handleSelect}
              isOpen={openGroupId === g.id}
              onToggle={() => handleToggle(g.id)}
              groupRef={groupRefs.get(g.id)}
            />
          ))}
        </nav>

        <div className="absolute bottom-0 left-0 right-0 border-t border-[#333333] bg-[#252525] px-4 py-3 safe-area-bottom">
          {user ? (
            <button
              type="button"
              onClick={() => {
                onLogout?.();
                handleClose();
              }}
              className="w-full py-2.5 text-sm font-medium text-[#ffb4ab] hover:bg-[rgba(248,113,113,0.12)] rounded-xl transition-colors"
            >
              تسجيل الخروج
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onLogin?.();
                handleClose();
              }}
              className="w-full py-2.5 text-sm font-medium text-[#87a9ff] bg-[rgba(8,66,160,0.1)] hover:bg-[rgba(8,66,160,0.15)] rounded-xl transition-colors"
            >
              تسجيل الدخول
            </button>
          )}
        </div>
      </div>
    </>
  );
};