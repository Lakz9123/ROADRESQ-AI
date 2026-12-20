import React, { useEffect, useState } from 'react';
import { Activity, Clock, Download, Printer, ShieldAlert, TrendingUp } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api';
import { ErrorAlert, KpiCard, LoadingState, SimulationBanner } from '../components/Badges';
import type { AnalyticsSummary } from '../types';

const PRIORITY_COLORS: Record<string, string> = {
  P1_CRITICAL: '#DC2626',
  P2_HIGH: '#EA580C',
  P3_MODERATE: '#D97706',
  P4_LOW: '#059669',
  UNASSESSED: '#64748B',
};

export const AnalyticsView: React.FC<{ refreshToken: number }> = ({ refreshToken }) => {
  const [data, setData] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const summary = await api.getAnalyticsSummary();
      setData(summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [refreshToken]);

  if (loading && !data) return <LoadingState label="Aggregating SQLite analytics..." />;
  if (error) return <ErrorAlert message={error} onRetry={load} />;
  if (!data) return null;

  const { kpis } = data;
  const totalP1Count = data.by_priority.find((p) => p.level === 'P1_CRITICAL')?.count;

  return (
    <div className="space-y-5">
      <SimulationBanner compact />

      {/* Action Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-card">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Simulated Emergency Response Analytics
          </h2>
          <p className="text-xs text-slate-500">
            Live SQLite aggregations across {kpis.total_incidents} incidents,{' '}
            {kpis.ambulances_total} ambulances, and {kpis.hospitals_total} simulated hospitals.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Printer className="h-3.5 w-3.5" /> Print Report
          </button>
          <a
            href={api.exportCsvUrl()}
            download
            className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800"
          >
            <Download className="h-3.5 w-3.5" /> Export CSV Report
          </a>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Total Logged Incidents"
          value={kpis.total_incidents}
          subtext={`${kpis.active_incidents} active · ${kpis.closed_incidents} closed`}
          icon={Activity}
          tone="navy"
        />
        <KpiCard
          label="Active P1 Critical"
          value={kpis.p1_critical_active}
          subtext={
            totalP1Count !== undefined
              ? `${totalP1Count} total P1 (active + closed)`
              : 'Active P1 critical incidents'
          }
          icon={ShieldAlert}
          tone="red"
        />
        <KpiCard
          label="Avg Simulated ETA"
          value={`${kpis.avg_eta_min} min`}
          subtext="Estimated urban road model"
          icon={Clock}
          tone="orange"
        />
        <KpiCard
          label="Golden-Hour Target Met"
          value={`${kpis.golden_hour_target_rate}%`}
          subtext="Simulated dispatch vs target"
          icon={TrendingUp}
          tone="emerald"
        />
      </div>

      {/* Chart Grid */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {/* Incidents by Status */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
          <h3 className="text-sm font-bold text-slate-900">Incidents by Workflow Status</h3>
          <p className="text-[11px] text-slate-500">Current stage count in SQLite</p>
          <div className="mt-3 h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.by_status} margin={{ top: 10, right: 12, left: -18, bottom: 26 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="label"
                  angle={-25}
                  textAnchor="end"
                  interval={0}
                  tick={{ fontSize: 10, fill: '#475569' }}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Bar dataKey="count" name="Incidents" fill="#0F1D36" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Priority Distribution */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
          <h3 className="text-sm font-bold text-slate-900">Risk Priority Distribution</h3>
          <p className="text-[11px] text-slate-500">All incidents (active + closed)</p>
          <div className="mt-3 h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data.by_priority}
                  dataKey="count"
                  nameKey="label"
                  cx="50%"
                  cy="50%"
                  innerRadius={56}
                  outerRadius={92}
                  paddingAngle={3}
                  label={({ name, value }) => `${name}: ${value}`}
                >
                  {data.by_priority.map((entry) => (
                    <Cell key={entry.level} fill={PRIORITY_COLORS[entry.level] || '#64748B'} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Road Type Stacked Severity */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
          <h3 className="text-sm font-bold text-slate-900">Severity Mix by Road Environment</h3>
          <p className="text-[11px] text-slate-500">
            Stacked incident priority across highways, flyovers, and urban corridors
          </p>
          <div className="mt-3 h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.by_road_type} margin={{ top: 10, right: 12, left: -18, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="road_type" tick={{ fontSize: 10, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="critical" stackId="a" fill="#DC2626" name="P1 Critical" />
                <Bar dataKey="high" stackId="a" fill="#EA580C" name="P2 High" />
                <Bar dataKey="moderate" stackId="a" fill="#D97706" name="P3 Moderate" />
                <Bar dataKey="low" stackId="a" fill="#059669" name="P4 / Other" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Hourly Trend */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
          <h3 className="text-sm font-bold text-slate-900">Incident Reporting Window (UTC)</h3>
          <p className="text-[11px] text-slate-500">2-hour incident volume trend</p>
          <div className="mt-3 h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data.by_hour} margin={{ top: 10, right: 12, left: -18, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="window" tick={{ fontSize: 10, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="incidents"
                  stroke="#DC2626"
                  fill="#FEE2E2"
                  strokeWidth={2.5}
                  name="Incidents"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Hospital Bed Capacity */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card xl:col-span-2">
          <h3 className="text-sm font-bold text-slate-900">
            Simulated Hospital Bed Capacity Overview
          </h3>
          <p className="text-[11px] text-slate-500">
            Available vs occupied general beds (fictional facility simulation)
          </p>
          <div className="mt-3 h-[270px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.hospital_capacity}
                margin={{ top: 10, right: 16, left: -10, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="code"
                  tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }}
                />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="available_beds" fill="#059669" name="Available Beds (Sim)" radius={[4, 4, 0, 0]} />
                <Bar dataKey="occupied_beds" fill="#CBD5E1" name="Occupied Beds (Sim)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
