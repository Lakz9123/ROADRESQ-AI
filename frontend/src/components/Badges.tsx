import React from 'react';
import { AlertCircle, AlertTriangle, Loader2, ShieldAlert } from 'lucide-react';
import type { IncidentStatus, PriorityLevel } from '../types';
import { PRIORITY_META, STATUS_META } from '../utils';

export const PriorityBadge: React.FC<{ level: PriorityLevel | null; score?: number | null }> = ({
  level,
  score,
}) => {
  const key = level || 'UNASSESSED';
  const meta = PRIORITY_META[key];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${meta.badge}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.short}
      {typeof score === 'number' && <span className="font-mono opacity-80">({score})</span>}
    </span>
  );
};

export const StatusBadge: React.FC<{ status: IncidentStatus }> = ({ status }) => {
  const meta = STATUS_META[status];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${meta.badge}`}
    >
      {meta.label}
    </span>
  );
};

export const SimulationBanner: React.FC<{ compact?: boolean }> = ({ compact }) => (
  <div
    className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/90 bg-amber-50/90 px-4 text-amber-900 ${
      compact ? 'py-2 text-xs' : 'py-2.5 text-xs sm:text-[13px]'
    }`}
  >
    <div className="flex items-start gap-2 sm:items-center">
      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 sm:mt-0" />
      <span>
        <strong>Simulation Notice:</strong> All incidents, ambulances, hospital beds, and ETAs shown
        here are <strong>fictional sample data</strong> for the IIT Madras CoERS Hackathon. This is
        not a live emergency dispatch or medical diagnosis system.
      </span>
    </div>
    <span className="rounded-md bg-red-600 px-2 py-0.5 font-mono text-[11px] font-bold text-white whitespace-nowrap">
      Real Emergency (India): Call 112
    </span>
  </div>
);

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Loading live simulation data...' }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white py-14 text-slate-500">
    <Loader2 className="h-7 w-7 animate-spin text-navy-800" />
    <p className="mt-3 text-sm font-medium">{label}</p>
  </div>
);

export const ErrorAlert: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
    <div className="flex items-center gap-2.5">
      <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
      <span>{message}</span>
    </div>
    {onRetry && (
      <button
        onClick={onRetry}
        className="rounded-lg border border-red-300 bg-white px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
      >
        Retry
      </button>
    )}
  </div>
);

export const EmptyState: React.FC<{ title: string; subtitle: string; action?: React.ReactNode }> = ({
  title,
  subtitle,
  action,
}) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
    <AlertTriangle className="h-7 w-7 text-slate-400" />
    <h3 className="mt-3 text-sm font-semibold text-slate-800">{title}</h3>
    <p className="mt-1 max-w-md text-xs text-slate-500">{subtitle}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const KpiCard: React.FC<{
  label: string;
  value: string | number;
  subtext?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'navy' | 'red' | 'orange' | 'emerald' | 'blue' | 'slate';
  onClick?: () => void;
}> = ({ label, value, subtext, icon: Icon, tone = 'navy', onClick }) => {
  const toneStyles: Record<string, { bg: string; text: string; ring: string }> = {
    navy: { bg: 'bg-navy-900/5', text: 'text-navy-900', ring: 'border-slate-200' },
    red: { bg: 'bg-red-50', text: 'text-red-600', ring: 'border-red-200/80' },
    orange: { bg: 'bg-orange-50', text: 'text-orange-600', ring: 'border-orange-200/80' },
    emerald: { bg: 'bg-emerald-50', text: 'text-emerald-600', ring: 'border-emerald-200/80' },
    blue: { bg: 'bg-blue-50', text: 'text-blue-600', ring: 'border-blue-200/80' },
    slate: { bg: 'bg-slate-100', text: 'text-slate-600', ring: 'border-slate-200' },
  };
  const s = toneStyles[tone];

  return (
    <div
      onClick={onClick}
      className={`rounded-xl border ${s.ring} bg-white p-4 shadow-card transition-all ${
        onClick ? 'cursor-pointer hover:border-slate-300 hover:shadow-md' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${s.bg}`}>
          <Icon className={`h-4 w-4 ${s.text}`} />
        </div>
      </div>
      <div className="mt-2 font-mono text-2xl font-bold tracking-tight text-slate-900">{value}</div>
      {subtext && <p className="mt-1 text-[11px] font-medium text-slate-500">{subtext}</p>}
    </div>
  );
};
