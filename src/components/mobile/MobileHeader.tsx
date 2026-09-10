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
  <header className="lg:hidden sticky top-0 z-50 bg-[#1f1f1f]/80 backdrop-blur-lg border-b border-[#3e3e3e]/60 no-print">
    <div className="px-4 h-14 flex items-center justify-between">
      <button
        type="button"
        onClick={onMenuClick}
        className="w-11 h-11 flex items-center justify-center rounded-xl hover:bg-[#2a2a2a] text-[#a1a1a1] transition-colors"
        aria-label="فتح قائمة التنقل"
      >
        <Menu className="w-5 h-5" />
      </button>

      <button
        type="button"
        onClick={onLogoClick}
        className="flex items-center gap-2 group outline-none focus-visible:ring-2 focus-visible:ring-[#0842A0] rounded-xl"
        aria-label="العودة إلى الرئيسية"
      >
        <Logo size={30} className="rounded-lg" />
        <span className="text-sm font-bold text-[#d4d4d4]">أبين للتنمية</span>
      </button>

      <div className="flex items-center gap-1">
        {projectCount !== undefined && (
          <span className="text-[11px] font-medium text-[#87a9ff] bg-[rgba(8,66,160,0.1)] px-2 py-1 rounded-full border border-[rgba(8,66,160,0.25)]">
            {projectCount}
          </span>
        )}
        {user ? (
          <div className="w-9 h-9 rounded-full bg-[rgba(8,66,160,0.15)] flex items-center justify-center text-[#87a9ff] font-bold text-xs">
            {(user.display_name || user.username).charAt(0)}
          </div>
        ) : (
          onLoginClick && (
            <button
              type="button"
              onClick={onLoginClick}
              className="w-11 h-11 flex items-center justify-center rounded-xl hover:bg-[#2a2a2a] text-[#a1a1a1] transition-colors"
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
