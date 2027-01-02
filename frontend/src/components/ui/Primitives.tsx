import React from 'react';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';

export const BrandLogo: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <div className="flex items-center gap-2.5 select-none">
    <div className="relative flex h-9 w-9 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#16C7B7] to-[#0E8E9E] shadow-lg shadow-[#16C7B7]/20">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M4 17C4 11.5 8.5 7 14 7H20"
          stroke="#06201E"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M16 4L20 7L16 10"
          stroke="#06201E"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="5.5" cy="17.5" r="2.2" fill="#06201E" />
      </svg>
    </div>
    {!compact && (
      <span className="text-[17px] font-bold tracking-tight text-[#F4F7FB]">
        SkillBridge <span className="text-[#16C7B7]">AI</span>
      </span>
    )}
  </div>
);

type BadgeVariant = 'teal' | 'indigo' | 'warn' | 'danger' | 'neutral';

const badgeStyles: Record<BadgeVariant, string> = {
  teal: 'bg-[#16C7B7]/12 text-[#3AE0D1] border border-[#16C7B7]/25',
  indigo: 'bg-[#8B7CFF]/12 text-[#AFA4FF] border border-[#8B7CFF]/25',
  warn: 'bg-[#F59E0B]/12 text-[#FBBF24] border border-[#F59E0B]/25',
  danger: 'bg-[#F43F5E]/12 text-[#FB7185] border border-[#F43F5E]/25',
  neutral: 'bg-slate-400/10 text-[#CBD5E1] border border-slate-400/20',
};

export const Badge: React.FC<{
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}> = ({ children, variant = 'neutral', className = '' }) => (
  <span
    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${badgeStyles[variant]} ${className}`}
  >
    {children}
  </span>
);

export const PageHeader: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
  meta?: React.ReactNode;
}> = ({ title, description, action, meta }) => (
  <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
    <div>
      {meta && <div className="mb-2 flex flex-wrap items-center gap-2">{meta}</div>}
      <h1 className="text-2xl font-bold tracking-tight text-[#F4F7FB] sm:text-[28px]">{title}</h1>
      <p className="mt-1 max-w-2xl text-sm text-[#94A3B8]">{description}</p>
    </div>
    {action && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{action}</div>}
  </div>
);

export const StatCard: React.FC<{
  label: string;
  value: string | number;
  subtext?: string;
  icon: React.ReactNode;
  accent?: 'teal' | 'indigo' | 'warn' | 'danger';
}> = ({ label, value, subtext, icon, accent = 'teal' }) => {
  const iconTone = {
    teal: 'bg-[#16C7B7]/12 text-[#16C7B7]',
    indigo: 'bg-[#8B7CFF]/12 text-[#8B7CFF]',
    warn: 'bg-[#F59E0B]/12 text-[#F59E0B]',
    danger: 'bg-[#F43F5E]/12 text-[#F43F5E]',
  }[accent];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="sb-surface-interactive p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#94A3B8]">{label}</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#F4F7FB] sm:text-[28px]">{value}</p>
        </div>
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-150 ${iconTone}`}>
          {icon}
        </div>
      </div>
      {subtext && <p className="mt-2.5 text-xs text-[#94A3B8]">{subtext}</p>}
    </motion.div>
  );
};

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="sb-surface flex flex-col items-center justify-center px-6 py-12 text-center">
    <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#16C7B7]/10 text-[#16C7B7]">
      {icon}
    </div>
    <h3 className="text-base font-semibold text-[#F4F7FB]">{title}</h3>
    <p className="mt-1.5 max-w-md text-sm text-[#94A3B8]">{description}</p>
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export const LoadingRows: React.FC<{ rows?: number }> = ({ rows = 3 }) => (
  <div className="space-y-3" aria-busy="true">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="sb-surface h-20 animate-pulse bg-[#152238]/70" />
    ))}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  wide?: boolean;
  children: React.ReactNode;
}> = ({ open, onClose, title, wide = false, children }) => {
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#060B16]/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.97, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className={`sb-surface relative max-h-[88vh] w-full overflow-y-auto p-6 ${wide ? 'max-w-4xl' : 'max-w-lg'}`}
      >
        <div className="mb-4 flex items-center justify-between gap-4 border-b border-slate-400/15 pb-3">
          <h2 className="text-lg font-semibold text-[#F4F7FB]">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#94A3B8] transition-colors hover:bg-[#0B1120] hover:text-[#F4F7FB] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#16C7B7]/45"
            aria-label="Close modal"
            title="Close (Esc)"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </motion.div>
    </div>
  );
};
