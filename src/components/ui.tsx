import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { ProjectStatus, Priority } from '../data/meta';

export const Card = ({
  children,
  className = '',
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}) => (
  <div
    onClick={onClick}
    className={`bg-[#252525]/90 backdrop-blur-md rounded-2xl border border-[#3e3e3e]/60 hover:bg-[#2a2a2a] transition-colors duration-200 ${className}`}
  >
    {children}
  </div>
);

export const Badge = ({
  children,
  variant = 'default',
  className = '',
}: {
  children: React.ReactNode;
  variant?: string;
  className?: string;
}) => {
  const variants: Record<string, string> = {
    default: 'bg-[rgba(148,163,184,0.15)] text-[#b8b8b8]',
    danger: 'bg-[rgba(248,113,113,0.15)] text-[#f87171]',
    warning: 'bg-[rgba(251,191,36,0.15)] text-[#fbbf24]',
    success: 'bg-[rgba(77,182,172,0.15)] text-[#4db6ac]',
    primary: 'bg-[rgba(8,66,160,0.2)] text-[#87a9ff]',
    info: 'bg-[rgba(103,232,249,0.15)] text-[#67e8f9]',
  };
  return (
    <span
      className={`px-2.5 py-1 text-xs font-semibold rounded-full ${variants[variant] || variants.default} ${className}`}
    >
      {children}
    </span>
  );
};

export const Button = ({
  children,
  icon: Icon,
  variant = 'primary',
  className = '',
  onClick,
  type = 'button',
  disabled,
}: {
  children: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  className?: string;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
}) => {
  const base =
    'inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-xl transition-all duration-200 outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-[#1f1f1f] disabled:opacity-50 disabled:cursor-not-allowed';
  const variants: Record<string, string> = {
    primary: 'bg-[#0842A0] hover:bg-[#0a52b5] text-[#e2e2e5] focus:ring-[#0842A0]',
    secondary: 'bg-[#252525] hover:bg-[#2a2a2a] text-[#d4d4d4] border border-[#3e3e3e] focus:ring-[#3e3e3e]',
    outline: 'bg-transparent hover:bg-[#2a2a2a] text-[#d4d4d4] border border-[#3e3e3e] focus:ring-[#3e3e3e]',
    ghost: 'bg-transparent hover:bg-[#2a2a2a] text-[#b8b8b8]',
    danger: 'bg-[#c62828] hover:bg-[#b71c1c] text-[#ffb4ab] focus:ring-[#f87171]',
  };
  return (
    <button type={type} onClick={onClick} disabled={disabled} className={`${base} ${variants[variant]} ${className}`}>
      {Icon && <Icon className="w-4 h-4" />}
      {children}
    </button>
  );
};

export const Modal = ({
  open,
  onClose,
  title,
  children,
  size = 'lg',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  size?: 'md' | 'lg' | 'xl';
}) => {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setMounted(true);
      const id = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(id);
    }
    setVisible(false);
    const t = setTimeout(() => setMounted(false), 220);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!mounted) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [mounted]);

  useEffect(() => {
    if (!mounted) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mounted, onClose]);

  useEffect(() => {
    if (visible) panelRef.current?.focus();
  }, [visible]);

  if (!mounted) return null;
  const widths = { md: 'max-w-md', lg: 'max-w-2xl', xl: 'max-w-4xl' };
  return createPortal(
    <div
      className={`fixed inset-0 z-[1000] flex items-center justify-center p-4 transition-opacity duration-200 ${
        visible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div className="absolute inset-0 bg-[rgba(0,0,0,0.6)] backdrop-blur-sm" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`relative w-full ${widths[size]} max-h-[90vh] overflow-y-auto bg-[#252525] rounded-2xl border border-[#3e3e3e] outline-none transition-all duration-200 ${
          visible ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 translate-y-2'
        }`}
      >
        <div className="flex items-center justify-between sticky top-0 bg-[#252525]/95 backdrop-blur border-b border-[#3e3e3e] px-6 py-4 z-10">
          <h3 className="text-lg font-bold text-[#d4d4d4]">{title}</h3>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#3c3c3c] text-[#b8b8b8] text-xl leading-none transition-colors"
            aria-label="إغلاق"
          >
            ×
          </button>
        </div>
        <div className="p-6 text-[15px] leading-7 text-[#d4d4d4]">{children}</div>
      </div>
    </div>,
    document.body,
  );
};

export const statusVariant = (status: ProjectStatus | string): string => {
  switch (status) {
    case 'متعثر':
      return 'danger';
    case 'مغلق / ملغى':
    case 'مرفوض':
      return 'danger';
    case 'قيد التنفيذ':
    case 'قيد المعالجة':
      return 'warning';
    case 'قيد المراجعة القطاعية':
    case 'قيد المراجعة التخطيطية':
      return 'warning';
    case 'بانتظار الاعتماد':
    case 'بانتظار المراجعة':
    case 'جديد':
      return 'info';
    case 'مسودة':
    case 'مغلق':
      return 'default';
    case 'معتمد':
    case 'مكتمل':
    case 'تم الحل':
      return 'success';
    default:
      return 'default';
  }
};

export const priorityVariant = (priority: Priority): string => {
  switch (priority) {
    case 'طارئ':
      return 'danger';
    case 'متوسط':
      return 'warning';
    default:
      return 'default';
  }
};

export const ProgressBar = ({ value, height = 'h-2' }: { value: number; height?: string }) => {
  const v = Math.max(0, Math.min(100, value));
  const color = v >= 100 ? 'bg-[#4db6ac]' : v > 0 ? 'bg-[#fbbf24]' : 'bg-[#3c3c3c]';
  return (
    <div className="flex items-center gap-3">
      <div className={`flex-1 bg-[#2a2a2a] rounded-full ${height} overflow-hidden`}>
        <div className={`${height} rounded-full transition-all duration-500 ${color}`} style={{ width: `${v}%` }} />
      </div>
      <span className="text-xs font-bold text-[#b8b8b8] tabular-nums whitespace-nowrap">{v}%</span>
    </div>
  );
};

export const Field = ({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) => (
  <label className="block">
    <span className="block text-sm font-medium text-[#b8b8b8] mb-1.5">{label}</span>
    {children}
  </label>
);

export const inputCls =
  'w-full px-3 py-2.5 rounded-xl border border-[#3e3e3e] bg-[#252525] text-[#d4d4d4] focus:outline-none focus:ring-2 focus:ring-[#0842A0] focus:border-[#0842A0] transition text-sm';

export const useDebounced = <T,>(value: T, delay = 250): T => {
  const [debounced, setDebounced] = useState(value);
  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
};