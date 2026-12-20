import React, { useEffect, useState } from 'react';
import { BrainCircuit, CheckCircle2, Info, Play, RefreshCw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../api';
import { ErrorAlert, PriorityBadge, SimulationBanner } from '../components/Badges';
import type {
  Incident,
  PriorityAssessmentRequest,
  PriorityAssessmentResponse,
  RoadType,
  SeverityReported,
} from '../types';
import { ROAD_TYPE_LABELS } from '../utils';

interface AssessmentViewProps {
  refreshToken: number;
  onDataChanged: () => void;
}

const SCENARIO_PRESETS: { name: string; req: PriorityAssessmentRequest }[] = [
  {
    name: 'Expressway Pileup (P1)',
    req: {
      severity_reported: 'CRITICAL',
      road_type: 'EXPRESSWAY',
      injured_count: 5,
      critical_count: 2,
      trapped_victims: true,
      fire_hazard: true,
      unconscious_reported: true,
      active_bleeding: true,
      vulnerable_road_user: false,
      multi_vehicle: true,
    },
  },
  {
    name: '2W vs Car Urban (P2)',
    req: {
      severity_reported: 'HIGH',
      road_type: 'ARTERIAL',
      injured_count: 2,
      critical_count: 1,
      trapped_victims: false,
      fire_hazard: false,
      unconscious_reported: false,
      active_bleeding: true,
      vulnerable_road_user: true,
      multi_vehicle: true,
    },
  },
  {
    name: 'Minor Fender Bender (P4)',
    req: {
      severity_reported: 'LOW',
      road_type: 'URBAN_STREET',
      injured_count: 1,
      critical_count: 0,
      trapped_victims: false,
      fire_hazard: false,
      unconscious_reported: false,
      active_bleeding: false,
      vulnerable_road_user: false,
      multi_vehicle: true,
    },
  },
];

export const AssessmentView: React.FC<AssessmentViewProps> = ({ refreshToken, onDataChanged }) => {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string>('');
  const [form, setForm] = useState<PriorityAssessmentRequest>(SCENARIO_PRESETS[1].req);
  const [result, setResult] = useState<PriorityAssessmentResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appliedMsg, setAppliedMsg] = useState<string | null>(null);

  useEffect(() => {
    api
      .getIncidents({ sort: 'newest' })
      .then((list) => setIncidents(list.filter((i) => i.status !== 'CLOSED')))
      .catch(() => {});
  }, [refreshToken]);

  const evaluate = async (req: PriorityAssessmentRequest) => {
    setLoading(true);
    setError(null);
    setAppliedMsg(null);
    try {
      const res = await api.evaluatePriority({
        ...req,
        critical_count: Math.min(req.critical_count, req.injured_count),
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to evaluate priority.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    evaluate(form);
  }, []);

  const loadFromIncident = (idStr: string) => {
    setSelectedIncidentId(idStr);
    setAppliedMsg(null);
    const inc = incidents.find((i) => String(i.id) === idStr);
    if (!inc) return;
    const req: PriorityAssessmentRequest = {
      severity_reported: inc.severity_reported,
      road_type: inc.road_type,
      injured_count: inc.injured_count,
      critical_count: inc.critical_count,
      trapped_victims: inc.trapped_victims,
      fire_hazard: inc.fire_hazard,
      unconscious_reported: inc.unconscious_reported,
      active_bleeding: inc.active_bleeding,
      vulnerable_road_user: inc.vulnerable_road_user,
      multi_vehicle: inc.multi_vehicle,
    };
    setForm(req);
    evaluate(req);
  };

  const applyToSelectedIncident = async () => {
    if (!selectedIncidentId) return;
    setLoading(true);
    setError(null);
    try {
      const updated = await api.assessIncident(Number(selectedIncidentId));
      setAppliedMsg(
        `Applied rule-based assessment to ${updated.code}: ${updated.priority_level} (${updated.priority_score}/100).`
      );
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to apply assessment.');
    } finally {
      setLoading(false);
    }
  };

  const chartData =
    result?.factors.map((f) => ({
      name: f.rule_id.replace(/^R\d+_/, '').replace(/_/g, ' '),
      points: f.points,
      max: f.max_points,
      triggered: f.triggered,
    })) || [];

  return (
    <div className="space-y-5">
      <SimulationBanner compact />
      {error && <ErrorAlert message={error} />}

      {/* Scenario presets & load existing incident */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-slate-700">Scenario Presets:</span>
          {SCENARIO_PRESETS.map((p) => (
            <button
              key={p.name}
              onClick={() => {
                setSelectedIncidentId('');
                setForm(p.req);
                evaluate(p.req);
              }}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-navy-900 hover:text-white transition-colors"
            >
              {p.name}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <select
            value={selectedIncidentId}
            onChange={(e) => loadFromIncident(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          >
            <option value="">Load active incident from SQLite...</option>
            {incidents.map((inc) => (
              <option key={inc.id} value={inc.id}>
                {inc.code} — {inc.title.slice(0, 38)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Input Workbench */}
        <div className="xl:col-span-5 space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card space-y-4">
            <div className="flex items-center gap-2">
              <BrainCircuit className="h-5 w-5 text-violet-600" />
              <h2 className="text-sm font-bold text-slate-900">Rule-Based Triage Parameters</h2>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] leading-relaxed text-slate-600">
              <strong className="text-slate-700">Reported Severity vs. Final Priority:</strong>{' '}
              Reported Severity is the initial severity entered by the reporter. Final priority is
              calculated using 10 weighted risk factors, including casualties, hazards, critical
              victims, and road environment. A <strong>HIGH</strong> reported severity can still
              produce <strong>P3</strong> when the combined score and applicable override conditions
              do not reach a higher priority.
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Reported Severity
                </label>
                <select
                  value={form.severity_reported}
                  onChange={(e) =>
                    setForm({ ...form, severity_reported: e.target.value as SeverityReported })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  <option value="CRITICAL">Critical (+24)</option>
                  <option value="HIGH">High (+16)</option>
                  <option value="MODERATE">Moderate (+8)</option>
                  <option value="LOW">Low (+3)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Road Environment
                </label>
                <select
                  value={form.road_type}
                  onChange={(e) => setForm({ ...form, road_type: e.target.value as RoadType })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                >
                  {Object.entries(ROAD_TYPE_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Total Injured: <span className="font-mono">{form.injured_count}</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={10}
                  value={form.injured_count}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setForm({
                      ...form,
                      injured_count: val,
                      critical_count: Math.min(form.critical_count, val),
                    });
                  }}
                  className="w-full accent-navy-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Critical Count: <span className="font-mono">{form.critical_count}</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, form.injured_count)}
                  value={form.critical_count}
                  onChange={(e) => setForm({ ...form, critical_count: Number(e.target.value) })}
                  className="w-full accent-red-600"
                />
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase text-slate-500">
                Clinical & Scene Risk Flags
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(
                  [
                    ['trapped_victims', 'Trapped Victims (+16)'],
                    ['fire_hazard', 'Fire / Fuel Hazard (+14)'],
                    ['unconscious_reported', 'Unconscious Victim (+14)'],
                    ['active_bleeding', 'Active Bleeding (+10)'],
                    ['vulnerable_road_user', 'Vulnerable User (+8)'],
                    ['multi_vehicle', 'Multi-Vehicle (+6)'],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
                      form[key]
                        ? 'border-red-300 bg-red-50 text-red-900'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={form[key]}
                      onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
                      className="h-4 w-4 rounded border-slate-300 text-red-600"
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <button
                disabled={loading}
                onClick={() => evaluate(form)}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-navy-800 disabled:opacity-60"
              >
                {loading ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
                Evaluate Priority Score
              </button>
              {selectedIncidentId && (
                <button
                  disabled={loading}
                  onClick={applyToSelectedIncident}
                  className="rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-violet-700 disabled:opacity-60"
                >
                  Apply to Selected Incident
                </button>
              )}
            </div>

            {appliedMsg && (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                {appliedMsg}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-blue-950">
            <div className="flex items-center gap-1.5 font-bold">
              <Info className="h-4 w-4 text-blue-700" /> Transparent Methodology (Honesty Note)
            </div>
            <p className="mt-1.5 leading-relaxed text-blue-900/90">
              This module intentionally uses an <strong>explainable deterministic rule engine</strong>{' '}
              (10 weighted rules capped at 100 points) rather than an unvalidated black-box ML model.
              Every point contribution is auditable by emergency coordinators. It is a hackathon
              decision-support prototype and <strong>not</strong> a medical diagnosis.
            </p>
          </div>
        </div>

        {/* Right: Results & Factor Chart */}
        <div className="xl:col-span-7 space-y-4">
          {result && (
            <>
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Calculated Risk Score
                    </p>
                    <div className="mt-1 flex items-center gap-3">
                      <span className="font-mono text-4xl font-extrabold text-slate-900">
                        {result.score}
                        <span className="text-lg font-medium text-slate-400">/100</span>
                      </span>
                      <PriorityBadge level={result.level} />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs">
                    <div className="rounded-lg bg-slate-50 px-3 py-2">
                      <div className="text-[10px] font-semibold uppercase text-slate-400">
                        Target Arrival
                      </div>
                      <div className="font-mono text-base font-bold text-navy-900">
                        &le; {result.golden_hour_target_min} min
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-50 px-3 py-2">
                      <div className="text-[10px] font-semibold uppercase text-slate-400">
                        Recommended Unit
                      </div>
                      <div className="text-base font-bold text-blue-700">
                        {result.recommended_unit_type}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-50 px-3 py-2">
                      <div className="text-[10px] font-semibold uppercase text-slate-400">
                        Hospital Tier
                      </div>
                      <div className="text-sm font-bold text-emerald-700">
                        {result.recommended_hospital_tier.replace(/_/g, ' ')}
                      </div>
                    </div>
                  </div>
                </div>
                <p className="mt-3 rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                  {result.summary}
                </p>
              </div>

              {/* Contribution Chart */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
                <h3 className="text-sm font-bold text-slate-900">
                  Point Contribution Breakdown by Rule
                </h3>
                <p className="text-[11px] text-slate-500">
                  Red/Orange bars indicate triggered rules raising incident priority
                </p>
                <div className="mt-3 h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartData}
                      layout="vertical"
                      margin={{ top: 4, right: 20, left: 24, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                      <XAxis type="number" domain={[0, 26]} tick={{ fontSize: 11, fill: '#64748B' }} />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={118}
                        tick={{ fontSize: 10, fill: '#334155' }}
                      />
                      <Tooltip />
                      <Bar dataKey="points" name="Points Added" radius={[0, 5, 5, 0]}>
                        {chartData.map((entry, idx) => (
                          <Cell
                            key={idx}
                            fill={
                              !entry.triggered
                                ? '#E2E8F0'
                                : entry.points >= 14
                                ? '#DC2626'
                                : entry.points >= 8
                                ? '#EA580C'
                                : '#2563EB'
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Detailed Rule Table */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
                <h3 className="mb-3 text-sm font-bold text-slate-900">
                  Full Audit Table of Evaluated Rules
                </h3>
                <div className="space-y-2">
                  {result.factors.map((f) => (
                    <div
                      key={f.rule_id}
                      className={`flex items-start justify-between gap-3 rounded-lg border px-3 py-2.5 text-xs ${
                        f.triggered
                          ? 'border-slate-200 bg-slate-50/80'
                          : 'border-slate-100 bg-white opacity-60'
                      }`}
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[10px] font-bold text-slate-400">
                            {f.rule_id}
                          </span>
                          <span className="font-semibold text-slate-900">{f.label}</span>
                          <span className="rounded bg-slate-200/60 px-1.5 py-0.5 text-[10px] text-slate-600">
                            {f.category}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-600">{f.explanation}</p>
                      </div>
                      <span
                        className={`shrink-0 font-mono text-xs font-bold ${
                          f.points > 0 ? 'text-red-600' : 'text-slate-400'
                        }`}
                      >
                        +{f.points}/{f.max_points}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
