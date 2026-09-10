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
    className={`bg-white/90 backdrop-blur-md rounded-2xl border border-slate-200/60 shadow-sm hover:shadow-lg transition-all duration-300 ${className}`}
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
    default: 'bg-slate-100 text-slate-700',
    danger: 'bg-red-100 text-red-700',
    warning: 'bg-amber-100 text-amber-700',
    success: 'bg-emerald-100 text-emerald-700',
    primary: 'bg-blue-100 text-blue-700',
    info: 'bg-cyan-100 text-cyan-700',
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
    'inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-xl transition-all duration-200 outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed';
  const variants: Record<string, string> = {
    primary: 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md focus:ring-emerald-500',
    secondary: 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 focus:ring-slate-200',
    outline: 'bg-transparent hover:bg-slate-50 text-slate-700 border border-slate-300 focus:ring-slate-200',
    ghost: 'bg-transparent hover:bg-slate-100 text-slate-600',
    danger: 'bg-red-600 hover:bg-red-700 text-white shadow-md focus:ring-red-500',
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
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`relative w-full ${widths[size]} max-h-[90vh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-slate-200 outline-none transition-all duration-200 ${
          visible ? 'opacity-100 scale-100 translate-y-0' : 'opacity-0 scale-95 translate-y-2'
        }`}
      >
        <div className="flex items-center justify-between sticky top-0 bg-white/95 backdrop-blur border-b border-slate-100 px-6 py-4 z-10">
          <h3 className="text-lg font-bold text-slate-800">{title}</h3>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-500 text-xl leading-none transition-colors"
            aria-label="إغلاق"
          >
            ×
          </button>
        </div>
        <div className="p-6 text-[15px] leading-7">{children}</div>
      </div>
    </div>,
    document.body,
  );
};

export const statusVariant = (status: ProjectStatus): string => {
  switch (status) {
    case 'متعثر':
      return 'danger';
    case 'قيد التنفيذ':
      return 'warning';
    case 'دراسة مكتملة':
      return 'success';
    case 'بحاجة لدراسة':
      return 'info';
    case 'مكتمل':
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
  const color = v >= 100 ? 'bg-emerald-500' : v > 0 ? 'bg-amber-500' : 'bg-slate-300';
  return (
    <div className="flex items-center gap-3">
      <div className={`flex-1 bg-slate-100 rounded-full ${height} overflow-hidden`}>
        <div className={`${height} rounded-full transition-all duration-500 ${color}`} style={{ width: `${v}%` }} />
      </div>
      <span className="text-xs font-bold text-slate-500 tabular-nums whitespace-nowrap">{v}%</span>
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
    <span className="block text-sm font-medium text-slate-600 mb-1.5">{label}</span>
    {children}
  </label>
);

export const inputCls =
  'w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition text-sm';

export const useDebounced = <T,>(value: T, delay = 250): T => {
  const [debounced, setDebounced] = useState(value);
  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
};
