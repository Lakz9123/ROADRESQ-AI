import React, { useEffect, useState } from 'react';
import {
  Activity,
  Ambulance as AmbulanceIcon,
  ArrowRight,
  BedDouble,
  Clock,
  HeartPulse,
  MapPin,
  PhoneCall,
  ShieldAlert,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api';
import { ErrorAlert, KpiCard, LoadingState, PriorityBadge, SimulationBanner, StatusBadge } from '../components/Badges';
import { LeafletMap } from '../components/LeafletMap';
import type { DashboardOverview, MapLayers, ModuleId } from '../types';
import { formatRelativeTime } from '../utils';

interface DashboardViewProps {
  refreshToken: number;
  onNavigate: (module: ModuleId) => void;
  onOpenIncident: (incidentId: number) => void;
}

const PRIORITY_COLORS: Record<string, string> = {
  P1_CRITICAL: '#DC2626',
  P2_HIGH: '#EA580C',
  P3_MODERATE: '#D97706',
  P4_LOW: '#059669',
  UNASSESSED: '#64748B',
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  refreshToken,
  onNavigate,
  onOpenIncident,
}) => {
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [mapData, setMapData] = useState<MapLayers | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, ml] = await Promise.all([api.getDashboardOverview(), api.getMapLayers(false)]);
      setData(ov);
      setMapData(ml);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard overview');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [refreshToken]);

  if (loading && !data) return <LoadingState label="Loading Emergency Command Centre..." />;
  if (error) return <ErrorAlert message={error} onRetry={load} />;
  if (!data) return null;

  const { kpis, by_priority, by_status } = data.summary;

  return (
    <div className="space-y-5">
      <SimulationBanner />

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <KpiCard
          label="Active Incidents"
          value={kpis.active_incidents}
          subtext={`${kpis.total_incidents} total · ${kpis.closed_incidents} closed`}
          icon={Activity}
          tone="navy"
          onClick={() => onNavigate('incidents')}
        />
        <KpiCard
          label="P1 Critical Active"
          value={kpis.p1_critical_active}
          subtext={`${kpis.p2_high_active} P2 High priority`}
          icon={ShieldAlert}
          tone="red"
          onClick={() => onNavigate('incidents')}
        />
        <KpiCard
          label="Available Ambulances"
          value={`${kpis.ambulances_available}/${kpis.ambulances_total}`}
          subtext={`${kpis.ambulances_active} actively deployed (sim)`}
          icon={AmbulanceIcon}
          tone="blue"
          onClick={() => onNavigate('ambulances')}
        />
        <KpiCard
          label="Open ICU Beds (Sim)"
          value={`${kpis.icu_available}/${kpis.icu_total}`}
          subtext={`${kpis.er_available}/${kpis.er_total} ER bays open`}
          icon={BedDouble}
          tone="emerald"
          onClick={() => onNavigate('hospitals')}
        />
        <KpiCard
          label="Avg Simulated ETA"
          value={`${kpis.avg_eta_min}m`}
          subtext={`${kpis.golden_hour_target_rate}% within target`}
          icon={Clock}
          tone="orange"
          onClick={() => onNavigate('analytics')}
        />
        <KpiCard
          label="Active Casualties"
          value={kpis.active_injured}
          subtext={`${kpis.total_injured} reported across demo`}
          icon={HeartPulse}
          tone="slate"
          onClick={() => onNavigate('first-responder')}
        />
      </div>

      {/* Golden Hour Workflow Strip */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Golden Hour Coordination Pipeline</h2>
            <p className="text-xs text-slate-500">
              End-to-end live count of simulated crash records across workflow stages
            </p>
          </div>
          <button
            onClick={() => onNavigate('incidents')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-navy-800 hover:text-red-600"
          >
            Manage Queue <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
          {by_status.map((item) => (
            <button
              key={item.status}
              onClick={() => onNavigate('incidents')}
              className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-left transition hover:border-slate-300 hover:bg-slate-100"
            >
              <div className="font-mono text-lg font-bold text-slate-900">{item.count}</div>
              <div className="mt-0.5 truncate text-[11px] font-medium text-slate-600">
                {item.label}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Main Split: Live Map Preview + Charts */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-7 rounded-xl border border-slate-200 bg-white p-4 shadow-card">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-red-600" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">Live Simulated Situation Map</h2>
                <p className="text-[11px] text-slate-500">
                  Red: Incidents · Circles: Ambulances · Navy H: Hospitals · Dashed: Routes
                </p>
              </div>
            </div>
            <button
              onClick={() => onNavigate('map')}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Full Map <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {mapData && (
            <LeafletMap
              center={mapData.center}
              zoom={12}
              heightClass="h-[340px]"
              incidents={mapData.incidents}
              ambulances={mapData.ambulances}
              hospitals={mapData.hospitals}
              routes={mapData.routes}
              onSelectIncident={(inc) => onOpenIncident(inc.id)}
            />
          )}
        </div>

        <div className="xl:col-span-5 grid grid-cols-1 gap-5">
          {/* Priority Distribution Pie */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card">
            <h2 className="text-sm font-bold text-slate-900">Priority Distribution</h2>
            <p className="text-[11px] text-slate-500">Rule-based risk tiering across all records</p>
            <div className="mt-2 flex flex-col items-center gap-4 sm:flex-row">
              <div className="h-[160px] w-[160px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={by_priority}
                      dataKey="count"
                      nameKey="label"
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={68}
                      paddingAngle={3}
                    >
                      {by_priority.map((entry) => (
                        <Cell key={entry.level} fill={PRIORITY_COLORS[entry.level] || '#64748B'} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full space-y-2">
                {by_priority.map((p) => (
                  <div key={p.level} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-slate-700">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: PRIORITY_COLORS[p.level] || '#64748B' }}
                      />
                      {p.label}
                    </span>
                    <span className="font-mono font-bold text-slate-900">{p.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Road type / Status bar */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card">
            <h2 className="text-sm font-bold text-slate-900">Incidents by Road Environment</h2>
            <p className="text-[11px] text-slate-500">Crash distribution across corridor categories</p>
            <div className="mt-2 h-[155px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.summary.by_road_type} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                  <XAxis dataKey="road_type" tick={{ fontSize: 10, fill: '#64748B' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#64748B' }} />
                  <Tooltip />
                  <Bar dataKey="total" name="Incidents" fill="#0F1D36" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Split: Active Priority Queue + Recent Timeline & 112 Card */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="xl:col-span-8 rounded-xl border border-slate-200 bg-white p-4 shadow-card">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900">Active Priority Queue</h2>
              <p className="text-[11px] text-slate-500">
                Sorted by rule-based priority score (highest risk first)
              </p>
            </div>
            <button
              onClick={() => onNavigate('incidents')}
              className="text-xs font-semibold text-navy-800 hover:text-red-600"
            >
              View all →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-3">Incident</th>
                  <th className="py-2 px-3">Priority</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3">Ambulance</th>
                  <th className="py-2 pl-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.priority_queue.map((inc) => (
                  <tr key={inc.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 pr-3">
                      <div className="font-mono text-[11px] font-semibold text-slate-500">
                        {inc.code}
                      </div>
                      <div className="font-semibold text-slate-900 line-clamp-1">{inc.title}</div>
                      <div className="text-[11px] text-slate-500 line-clamp-1">
                        {inc.location_name} · {inc.injured_count} injured
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <PriorityBadge level={inc.priority_level} score={inc.priority_score} />
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge status={inc.status} />
                    </td>
                    <td className="py-3 px-3">
                      {inc.assigned_ambulance ? (
                        <div>
                          <div className="font-mono font-semibold text-blue-700">
                            {inc.assigned_ambulance.code}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            Sim ETA ~{inc.response_eta_min}m
                          </div>
                        </div>
                      ) : (
                        <span className="text-[11px] font-medium text-amber-700">Unassigned</span>
                      )}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <button
                        onClick={() => onOpenIncident(inc.id)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 hover:border-navy-800 hover:bg-navy-900 hover:text-white transition-colors"
                      >
                        Coordinate
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="xl:col-span-4 space-y-5">
          {/* Official 112 Guidance Card */}
          <div className="rounded-xl border border-red-200 bg-gradient-to-br from-navy-900 to-navy-800 p-4 text-white shadow-card">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600/90 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                <PhoneCall className="h-3 w-3" /> India Emergency
              </span>
              <span className="font-mono text-xl font-extrabold text-red-400">112</span>
            </div>
            <h3 className="mt-2.5 text-sm font-bold">Official Emergency Contact Guidance</h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              In a real road crash, dial <strong>112</strong> (ERSS), <strong>108</strong>{' '}
              (Ambulance), or <strong>1033</strong> (Highway Helpline). Never rely on this prototype.
            </p>
            <button
              onClick={() => onNavigate('first-responder')}
              className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
            >
              Open First Responder Guide & 112 Script <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Activity feed */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card">
            <h2 className="text-sm font-bold text-slate-900">Recent Coordination Log</h2>
            <p className="text-[11px] text-slate-500">Latest audit events persisted in SQLite</p>
            <div className="mt-3 max-h-[260px] space-y-3 overflow-y-auto scrollbar-thin pr-1">
              {data.recent_events.map((ev) => (
                <button
                  key={ev.id}
                  onClick={() => onOpenIncident(ev.incident_id)}
                  className="flex w-full gap-2.5 rounded-lg p-2 text-left hover:bg-slate-50 transition-colors"
                >
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-red-500" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-slate-800">
                        {ev.title}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] text-slate-400">
                        {formatRelativeTime(ev.created_at)}
                      </span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">{ev.detail}</p>
                    <span className="mt-0.5 inline-block font-mono text-[10px] font-medium text-blue-700">
                      {ev.incident_code}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
