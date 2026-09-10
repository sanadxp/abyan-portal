import { Menu, LogIn } from 'lucide-react';
import { Logo } from '../Logo';

interface MobileHeaderProps {
  onMenuClick: () => void;
  onLogoClick: () => void;
  onLoginClick?: () => void;
  user?: { username: string; display_name?: string; role_name?: string } | null;
  projectCount?: number;
}

export const MobileHeader = ({
  onMenuClick,
  onLogoClick,
  onLoginClick,
  user,
  projectCount,
}: MobileHeaderProps) => (
  <header className="lg:hidden sticky top-0 z-50 bg-white/80 backdrop-blur-lg border-b border-slate-200/60 no-print">
    <div className="px-4 h-14 flex items-center justify-between">
      <button
        type="button"
        onClick={onMenuClick}
        className="w-11 h-11 flex items-center justify-center rounded-xl hover:bg-slate-100 text-slate-600 transition-colors"
        aria-label="فتح قائمة التنقل"
      >
        <Menu className="w-5 h-5" />
      </button>

      <button
        type="button"
        onClick={onLogoClick}
        className="flex items-center gap-2 group outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-xl"
        aria-label="العودة إلى الرئيسية"
      >
        <Logo size={30} className="rounded-lg shadow-sm" />
        <span className="text-sm font-bold text-slate-800">أبين للتنمية</span>
      </button>

      <div className="flex items-center gap-1">
        {projectCount !== undefined && (
          <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-1 rounded-full border border-emerald-200">
            {projectCount}
          </span>
        )}
        {user ? (
          <div className="w-9 h-9 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700 font-bold text-xs">
            {(user.display_name || user.username).charAt(0)}
          </div>
        ) : (
          onLoginClick && (
            <button
              type="button"
              onClick={onLoginClick}
              className="w-11 h-11 flex items-center justify-center rounded-xl hover:bg-slate-100 text-slate-500 transition-colors"
              aria-label="تسجيل الدخول"
            >
              <LogIn className="w-5 h-5" />
            </button>
          )
        )}
      </div>
    </div>
  </header>
);
