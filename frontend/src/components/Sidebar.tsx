import React from 'react';
import {
  Activity,
  Ambulance,
  BarChart3,
  BrainCircuit,
  Building2,
  ClipboardList,
  FilePlus2,
  HeartPulse,
  Info,
  LayoutDashboard,
  MapPin,
  PhoneCall,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { ModuleId } from '../types';

interface SidebarProps {
  active: ModuleId;
  onSelect: (id: ModuleId) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  activeIncidentCount: number;
  p1Count: number;
}

const NAV_GROUPS: {
  label: string;
  items: { id: ModuleId; label: string; icon: React.ComponentType<{ className?: string }> }[];
}[] = [
  {
    label: 'Command Operations',
    items: [
      { id: 'dashboard', label: 'Command Centre', icon: LayoutDashboard },
      { id: 'report', label: 'Report Accident', icon: FilePlus2 },
      { id: 'incidents', label: 'Incident Management', icon: ClipboardList },
      { id: 'map', label: 'Incident Map', icon: MapPin },
    ],
  },
  {
    label: 'Coordination & AI',
    items: [
      { id: 'assessment', label: 'Priority Assessment', icon: BrainCircuit },
      { id: 'ambulances', label: 'Ambulance Fleet', icon: Ambulance },
      { id: 'hospitals', label: 'Hospital Network', icon: Building2 },
    ],
  },
  {
    label: 'Response & Insights',
    items: [
      { id: 'first-responder', label: 'First Responder Aid', icon: HeartPulse },
      { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3 },
      { id: 'about', label: 'About Project', icon: Info },
    ],
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  active,
  onSelect,
  mobileOpen,
  onCloseMobile,
  activeIncidentCount,
  p1Count,
}) => {
  const content = (
    <div className="flex h-full w-64 flex-col bg-navy-900 text-slate-200 select-none">
      {/* Brand header */}
      <div className="flex items-center justify-between border-b border-navy-800 px-5 py-4">
        <button
          onClick={() => {
            onSelect('dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-3 text-left"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-600 shadow-lg shadow-red-900/40">
            <Activity className="h-5 w-5 text-white" strokeWidth={2.5} />
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-[15px] font-bold tracking-tight text-white">
              ROADRESQ <span className="rounded bg-red-600/20 px-1.5 py-0.5 text-[10px] font-semibold text-red-400">AI</span>
            </div>
            <p className="text-[11px] font-medium text-slate-400">CoERS · Theme 3 Prototype</p>
          </div>
        </button>
        <button
          onClick={onCloseMobile}
          className="rounded-lg p-1 text-slate-400 hover:bg-navy-800 hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Live status pill */}
      <div className="mx-4 mt-4 rounded-lg border border-navy-700/80 bg-navy-850 px-3 py-2.5">
        <div className="flex items-center justify-between text-[11px]">
          <span className="flex items-center gap-1.5 font-medium text-slate-300">
            <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
            Simulation Active
          </span>
          <span className="font-mono text-slate-400">DEMO</span>
        </div>
        <div className="mt-2 flex items-center justify-between text-xs">
          <span className="text-slate-400">Active Cases</span>
          <span className="font-mono font-semibold text-white">{activeIncidentCount}</span>
        </div>
        {p1Count > 0 && (
          <div className="mt-1 flex items-center justify-between text-xs">
            <span className="flex items-center gap-1 text-red-400">
              <ShieldAlert className="h-3.5 w-3.5" /> P1 Critical
            </span>
            <span className="rounded bg-red-600 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
              {p1Count}
            </span>
          </div>
        )}
      </div>

      {/* Nav links */}
      <nav className="scrollbar-thin scrollbar-dark flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = active === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      onSelect(item.id);
                      onCloseMobile();
                    }}
                    className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-all ${
                      isActive
                        ? 'bg-navy-800 text-white shadow-sm ring-1 ring-white/10'
                        : 'text-slate-400 hover:bg-navy-850 hover:text-slate-100'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        isActive ? 'text-red-400' : 'text-slate-500 group-hover:text-slate-300'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                    {item.id === 'incidents' && activeIncidentCount > 0 && (
                      <span
                        className={`ml-auto rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                          isActive ? 'bg-red-600 text-white' : 'bg-navy-800 text-slate-300'
                        }`}
                      >
                        {activeIncidentCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Emergency 112 Card */}
      <div className="border-t border-navy-800 p-4">
        <div className="rounded-xl border border-red-500/30 bg-red-950/40 p-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-red-300">
            <PhoneCall className="h-4 w-4 text-red-400" />
            Real Emergency (India)
          </div>
          <p className="mt-1 text-[11px] leading-snug text-slate-300">
            This app uses fictional demo data. For real crashes, call immediately:
          </p>
          <div className="mt-2.5 flex items-center justify-between rounded-lg bg-red-600 px-3 py-1.5 text-white">
            <span className="text-[11px] font-medium">ERSS Helpline</span>
            <span className="font-mono text-sm font-bold tracking-wider">112</span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-64">
        {content}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 flex h-full">{content}</div>
        </div>
      )}
    </>
  );
};
