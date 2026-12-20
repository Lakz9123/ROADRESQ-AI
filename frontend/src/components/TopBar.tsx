import React from 'react';
import { FilePlus2, Menu, RefreshCw, ShieldAlert } from 'lucide-react';
import type { ModuleId } from '../types';

interface TopBarProps {
  active: ModuleId;
  backendOnline: boolean;
  onOpenMobile: () => void;
  onRefresh: () => void;
  refreshing: boolean;
  onQuickReport: () => void;
}

const TITLES: Record<ModuleId, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Emergency Command Centre',
    subtitle: 'Real-time simulated coordination overview · Chennai / IIT Madras CoERS corridor',
  },
  report: {
    title: 'Accident Reporting',
    subtitle: 'Submit a validated crash incident with interactive map pinning and priority preview',
  },
  incidents: {
    title: 'Incident Management',
    subtitle: 'Track, assess, assign resources, and close crash incidents through the Golden Hour workflow',
  },
  assessment: {
    title: 'AI Priority Assessment',
    subtitle: 'Explainable deterministic rule-based triage scoring and factor contribution analysis',
  },
  ambulances: {
    title: 'Ambulance Management',
    subtitle: 'Simulated ALS, BLS, and Rescue unit readiness and assignment status',
  },
  hospitals: {
    title: 'Hospital Management',
    subtitle: 'Simulated trauma centre bed, ICU, ER bay, and blood bank capacity monitor',
  },
  map: {
    title: 'Interactive Incident Map',
    subtitle: 'Spatial view of incidents, ambulances, hospitals, and active dispatch routes',
  },
  'first-responder': {
    title: 'First Responder Assistance',
    subtitle: 'Scene safety checklist, India official helplines (112/108/1033), and call script builder',
  },
  analytics: {
    title: 'Analytics & Reports',
    subtitle: 'Interactive incident metrics, resource utilization, and SQLite CSV export',
  },
  about: {
    title: 'About ROADRESQ AI',
    subtitle: 'IIT Madras CoERS Road Safety Hackathon · Theme 3: Emergency Care that Saves Crash Victims',
  },
};

export const TopBar: React.FC<TopBarProps> = ({
  active,
  backendOnline,
  onOpenMobile,
  onRefresh,
  refreshing,
  onQuickReport,
}) => {
  const meta = TITLES[active];

  return (
    <header className="no-print sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-3.5 backdrop-blur sm:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobile}
          className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
            {meta.title}
          </h1>
          <p className="hidden truncate text-xs text-slate-500 sm:block">{meta.subtitle}</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <span className="hidden items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800 md:inline-flex">
          <ShieldAlert className="h-3.5 w-3.5" />
          FICTIONAL DEMO DATA
        </span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
            backendOnline
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${backendOnline ? 'bg-emerald-500' : 'bg-red-500'}`}
          />
          {backendOnline ? 'API Connected' : 'API Offline'}
        </span>
        <button
          onClick={onRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          title="Refresh data from FastAPI backend"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Refresh</span>
        </button>
        {active !== 'report' && (
          <button
            onClick={onQuickReport}
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-red-700 transition-colors"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            <span>Report Accident</span>
          </button>
        )}
      </div>
    </header>
  );
};
