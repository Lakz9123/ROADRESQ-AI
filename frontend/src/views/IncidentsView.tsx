import React, { useEffect, useRef, useState } from 'react';
import {
  Ambulance as AmbulanceIcon,
  BrainCircuit,
  Building2,
  CheckCircle2,
  Clock,
  Loader2,
  MessageSquarePlus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { api } from '../api';
import {
  EmptyState,
  ErrorAlert,
  LoadingState,
  PriorityBadge,
  SimulationBanner,
  StatusBadge,
} from '../components/Badges';
import { WorkflowStepper } from '../components/WorkflowStepper';
import type {
  AmbulanceRecommendation,
  HospitalSuggestion,
  Incident,
  IncidentStatus,
} from '../types';
import { formatDateTime, ROAD_TYPE_LABELS, TIER_LABELS } from '../utils';

interface IncidentsViewProps {
  refreshToken: number;
  selectedIncidentId: number | null;
  onSelectIncidentId: (id: number | null) => void;
  onDataChanged: () => void;
}

export const IncidentsView: React.FC<IncidentsViewProps> = ({
  refreshToken,
  selectedIncidentId,
  onSelectIncidentId,
  onDataChanged,
}) => {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [roadFilter, setRoadFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('priority');

  // Active drawer state
  const [detail, setDetail] = useState<Incident | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const [ambRecs, setAmbRecs] = useState<AmbulanceRecommendation[] | null>(null);
  const [hospRecs, setHospRecs] = useState<HospitalSuggestion[] | null>(null);
  const [loadingAmbRecs, setLoadingAmbRecs] = useState(false);
  const [assigningAmbulanceId, setAssigningAmbulanceId] = useState<number | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState<IncidentStatus | null>(null);
  const [closureNotes, setClosureNotes] = useState('');
  const [noteText, setNoteText] = useState('');
  const ambRecsRef = useRef<HTMLDivElement | null>(null);
  const drawerBodyRef = useRef<HTMLDivElement | null>(null);

  const loadList = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await api.getIncidents({
        search: search || undefined,
        status: statusFilter,
        priority: priorityFilter,
        road_type: roadFilter,
        sort: sortBy,
      });
      setIncidents(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load incidents');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(loadList, 150);
    return () => clearTimeout(t);
  }, [search, statusFilter, priorityFilter, roadFilter, sortBy, refreshToken]);

  const loadDetail = async (id: number) => {
    setDetailLoading(true);
    setActionError(null);
    setActionSuccess(null);
    setAmbRecs(null);
    setHospRecs(null);
    try {
      const inc = await api.getIncident(id);
      setDetail(inc);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to load incident details');
    } finally {
      setDetailLoading(false);
    }
  };

  useEffect(() => {
    if (selectedIncidentId) {
      loadDetail(selectedIncidentId);
    } else {
      setDetail(null);
    }
  }, [selectedIncidentId]);

  const runAction = async (fn: () => Promise<Incident>, successMsg: string) => {
    setActionBusy(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      const updated = await fn();
      setDetail(updated);
      setActionSuccess(successMsg);
      setAmbRecs(null);
      setHospRecs(null);
      await loadList();
      onDataChanged();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleLoadAmbulanceRecs = async () => {
    if (!detail) return;
    setLoadingAmbRecs(true);
    setActionBusy(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      const recs = await api.getAmbulanceRecommendations(detail.id);
      setAmbRecs(recs);
      setTimeout(() => {
        ambRecsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to rank ambulances.');
    } finally {
      setLoadingAmbRecs(false);
      setActionBusy(false);
    }
  };

  const handleAssignAmbulance = async (rec: AmbulanceRecommendation) => {
    if (!detail) return;
    const ambulanceId = rec.ambulance?.id;
    if (!ambulanceId || typeof ambulanceId !== 'number') {
      setActionError('Selected ambulance record is missing a valid ID.');
      return;
    }
    setAssigningAmbulanceId(ambulanceId);
    setActionBusy(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      const updated = await api.assignAmbulance(detail.id, ambulanceId);
      setDetail(updated);
      setAmbRecs(null);
      setActionSuccess(
        `Assigned ${updated.assigned_ambulance?.code || rec.ambulance.code} (${
          updated.assigned_ambulance?.status || 'ASSIGNED'
        }) to ${updated.code} (~${updated.response_eta_min ?? rec.eta_min} min ETA).`
      );
      drawerBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      await loadList();
      onDataChanged();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to assign ambulance.');
    } finally {
      setAssigningAmbulanceId(null);
      setActionBusy(false);
    }
  };

  const handleLoadHospitalRecs = async () => {
    if (!detail) return;
    setActionBusy(true);
    setActionError(null);
    try {
      const recs = await api.getHospitalSuggestions(detail.id);
      setHospRecs(recs);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to rank hospitals.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!detail) return;
    if (!window.confirm(`Delete simulated record ${detail.code}? This cannot be undone.`)) return;
    setActionBusy(true);
    try {
      await api.deleteIncident(detail.id);
      onSelectIncidentId(null);
      await loadList();
      onDataChanged();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete incident.');
    } finally {
      setActionBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <SimulationBanner compact />

      {/* Filter toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-card">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-6">
          <div className="relative xl:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code, title, location, reporter..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs focus:border-navy-800 focus:outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value="ALL">All Statuses</option>
            <option value="REPORTED">Reported</option>
            <option value="ASSESSED">Assessed</option>
            <option value="AMBULANCE_ASSIGNED">Ambulance Assigned</option>
            <option value="HOSPITAL_SUGGESTED">Hospital Suggested</option>
            <option value="EN_ROUTE">En Route</option>
            <option value="ON_SCENE">On Scene</option>
            <option value="TRANSPORTING">Transporting</option>
            <option value="CLOSED">Closed</option>
          </select>
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value="ALL">All Priorities</option>
            <option value="P1_CRITICAL">P1 Critical</option>
            <option value="P2_HIGH">P2 High</option>
            <option value="P3_MODERATE">P3 Moderate</option>
            <option value="P4_LOW">P4 Low</option>
            <option value="UNASSESSED">Unassessed</option>
          </select>
          <select
            value={roadFilter}
            onChange={(e) => setRoadFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value="ALL">All Road Types</option>
            {Object.entries(ROAD_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value="priority">Sort: Highest Priority</option>
            <option value="newest">Sort: Newest First</option>
            <option value="oldest">Sort: Oldest First</option>
            <option value="injured">Sort: Most Injured</option>
          </select>
        </div>
      </div>

      {error && <ErrorAlert message={error} onRetry={loadList} />}

      {/* Table */}
      {loading && incidents.length === 0 ? (
        <LoadingState />
      ) : incidents.length === 0 ? (
        <EmptyState
          title="No matching incidents found"
          subtitle="Try clearing one of your filters or search terms to view all simulated crash records."
        />
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <th className="px-4 py-3">Incident</th>
                  <th className="px-3 py-3">Priority</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Casualties</th>
                  <th className="px-3 py-3">Ambulance</th>
                  <th className="px-3 py-3">Hospital</th>
                  <th className="px-4 py-3 text-right">Workflow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {incidents.map((inc) => (
                  <tr
                    key={inc.id}
                    onClick={() => onSelectIncidentId(inc.id)}
                    className={`cursor-pointer transition-colors hover:bg-slate-50 ${
                      selectedIncidentId === inc.id ? 'bg-blue-50/50' : ''
                    }`}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-slate-500">
                          {inc.code}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {ROAD_TYPE_LABELS[inc.road_type]}
                        </span>
                      </div>
                      <div className="mt-0.5 font-semibold text-slate-900">{inc.title}</div>
                      <div className="text-[11px] text-slate-500">{inc.location_name}</div>
                    </td>
                    <td className="px-3 py-3">
                      <PriorityBadge level={inc.priority_level} score={inc.priority_score} />
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={inc.status} />
                    </td>
                    <td className="px-3 py-3 font-mono text-slate-700">
                      {inc.injured_count} inj
                      {inc.critical_count > 0 && (
                        <span className="ml-1 text-red-600 font-semibold">
                          ({inc.critical_count} crit)
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      {inc.assigned_ambulance ? (
                        <div>
                          <div className="font-mono font-semibold text-blue-700">
                            {inc.assigned_ambulance.code}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            ETA ~{inc.response_eta_min}m
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      {inc.suggested_hospital ? (
                        <div>
                          <div className="font-mono font-semibold text-emerald-700">
                            {inc.suggested_hospital.code}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {inc.hospital_distance_km} km
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectIncidentId(inc.id);
                        }}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-navy-900 hover:bg-navy-900 hover:text-white transition-colors"
                      >
                        Manage
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detail & Coordination Workflow Drawer */}
      {selectedIncidentId && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[1px]">
          <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl">
            {/* Drawer Header */}
            <div className="flex items-start justify-between border-b border-slate-200 bg-navy-900 px-5 py-4 text-white">
              <div className="min-w-0 pr-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-red-400">
                    {detail?.code || `#${selectedIncidentId}`}
                  </span>
                  {detail && <StatusBadge status={detail.status} />}
                </div>
                <h2 className="mt-1 truncate text-base font-bold">
                  {detail?.title || 'Loading incident...'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-300">{detail?.location_name}</p>
              </div>
              <button
                onClick={() => onSelectIncidentId(null)}
                className="rounded-lg p-1.5 text-slate-300 hover:bg-navy-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Drawer Body */}
            <div
              ref={drawerBodyRef}
              className="flex-1 overflow-y-auto scrollbar-thin p-5 space-y-5"
            >
              {detailLoading || !detail ? (
                <LoadingState label="Loading coordination record..." />
              ) : (
                <>
                  {/* Sticky notification banner so feedback is always visible while scrolling */}
                  {(actionError || actionSuccess) && (
                    <div className="sticky top-0 z-10">
                      {actionError && <ErrorAlert message={actionError} />}
                      {actionSuccess && (
                        <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 shadow-sm">
                          <div className="flex items-center gap-2">
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                            <span>{actionSuccess}</span>
                          </div>
                          <button
                            onClick={() => setActionSuccess(null)}
                            className="text-emerald-600 hover:text-emerald-900"
                            aria-label="Dismiss notification"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Workflow Stepper */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                        Golden Hour Workflow Progress
                      </span>
                      <PriorityBadge level={detail.priority_level} score={detail.priority_score} />
                    </div>
                    <WorkflowStepper status={detail.status} />
                  </div>

                  {/* Summary metrics */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
                    <div className="rounded-lg border border-slate-200 p-3">
                      <span className="text-[10px] font-semibold uppercase text-slate-400">
                        Casualties
                      </span>
                      <div className="mt-1 font-mono font-bold text-slate-900">
                        {detail.injured_count} injured
                      </div>
                      <div className="text-[10px] text-red-600">
                        {detail.critical_count} critical
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 p-3">
                      <span className="text-[10px] font-semibold uppercase text-slate-400">
                        Road Type
                      </span>
                      <div className="mt-1 font-semibold text-slate-900">
                        {ROAD_TYPE_LABELS[detail.road_type]}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 p-3">
                      <span className="text-[10px] font-semibold uppercase text-slate-400">
                        Target Window
                      </span>
                      <div className="mt-1 font-mono font-bold text-navy-900">
                        &le; {detail.golden_hour_target_min} min
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 p-3">
                      <span className="text-[10px] font-semibold uppercase text-slate-400">
                        Reported
                      </span>
                      <div className="mt-1 font-medium text-slate-800">
                        {formatDateTime(detail.reported_at)}
                      </div>
                    </div>
                  </div>

                  {/* Flags & Description */}
                  <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      {detail.trapped_victims && (
                        <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-semibold text-red-700">
                          Trapped Victims
                        </span>
                      )}
                      {detail.fire_hazard && (
                        <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-semibold text-red-700">
                          Fire / Fuel Hazard
                        </span>
                      )}
                      {detail.unconscious_reported && (
                        <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-[11px] font-semibold text-orange-700">
                          Unconscious
                        </span>
                      )}
                      {detail.active_bleeding && (
                        <span className="rounded-full bg-orange-100 px-2.5 py-0.5 text-[11px] font-semibold text-orange-700">
                          Active Bleeding
                        </span>
                      )}
                      {detail.vulnerable_road_user && (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                          Vulnerable Road User
                        </span>
                      )}
                      {detail.multi_vehicle && (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                          Multi-Vehicle
                        </span>
                      )}
                    </div>
                    <p className="text-xs leading-relaxed text-slate-600">
                      {detail.description || 'No additional description provided.'}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      <strong>Reporter:</strong> {detail.reporter_name} ({detail.reporter_phone}) ·{' '}
                      <span className="font-mono">
                        {detail.latitude.toFixed(4)}, {detail.longitude.toFixed(4)}
                      </span>
                    </p>
                  </div>

                  {/* Interactive Action Controls */}
                  {detail.status !== 'CLOSED' && (
                    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                        Coordination Actions
                      </h3>

                      <div className="flex flex-wrap gap-2">
                        <button
                          disabled={actionBusy}
                          onClick={() =>
                            runAction(
                              () => api.assessIncident(detail.id),
                              'Rule-based priority assessment updated.'
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3 py-2 text-xs font-semibold text-white hover:bg-violet-700 disabled:opacity-60"
                        >
                          <BrainCircuit className="h-3.5 w-3.5" />
                          {detail.priority_level ? 'Re-Run Assessment' : 'Run Priority Assessment'}
                        </button>
                        <button
                          disabled={actionBusy}
                          onClick={handleLoadAmbulanceRecs}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                        >
                          {loadingAmbRecs ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <AmbulanceIcon className="h-3.5 w-3.5" />
                          )}
                          {detail.assigned_ambulance ? 'Reassign Ambulance' : 'Assign Ambulance'}
                        </button>
                        <button
                          disabled={actionBusy}
                          onClick={handleLoadHospitalRecs}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          <Building2 className="h-3.5 w-3.5" />
                          Suggest Hospital
                        </button>
                      </div>

                      {/* Response tracking status transitions */}
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200">
                        <span className="text-[11px] font-semibold text-slate-500">
                          Track Status:
                        </span>
                        {(['EN_ROUTE', 'ON_SCENE', 'TRANSPORTING'] as IncidentStatus[]).map((st) => {
                          const trackOrder: Partial<Record<IncidentStatus, number>> = {
                            EN_ROUTE: 1,
                            ON_SCENE: 2,
                            TRANSPORTING: 3,
                          };
                          const currentOrder = trackOrder[detail.status] ?? 0;
                          const targetOrder = trackOrder[st] ?? 0;
                          const isCurrent = detail.status === st;
                          const isBackward = currentOrder > 0 && targetOrder < currentOrder;
                          const isUpdatingThis = updatingStatus === st;
                          const isDisabled = actionBusy || isCurrent || isBackward;
                          const isValidForward =
                            st === 'TRANSPORTING'
                              ? detail.status === 'EN_ROUTE' || detail.status === 'ON_SCENE'
                              : !isBackward && !isCurrent;

                          return (
                            <button
                              key={st}
                              disabled={isDisabled || !isValidForward}
                              title={
                                isCurrent
                                  ? 'Current status'
                                  : isBackward
                                  ? 'Backward status transition not allowed'
                                  : !isValidForward
                                  ? 'Complete earlier tracking step first'
                                  : `Transition to ${st.replace('_', ' ')}`
                              }
                              onClick={async () => {
                                setUpdatingStatus(st);
                                try {
                                  await runAction(
                                    () =>
                                      api.updateIncidentStatus(
                                        detail.id,
                                        st,
                                        `Operator updated simulated status to ${st.replace('_', ' ')}.`
                                      ),
                                    `Status updated to ${st.replace('_', ' ')}.`
                                  );
                                } finally {
                                  setUpdatingStatus(null);
                                }
                              }}
                              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                                isCurrent
                                  ? 'border-navy-900 bg-navy-900 text-white'
                                  : isDisabled || !isValidForward
                                  ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                              }`}
                            >
                              {isUpdatingThis && <Loader2 className="h-3 w-3 animate-spin" />}
                              {st.replace('_', ' ')}
                            </button>
                          );
                        })}
                      </div>

                      {/* Ambulance recommendation picker */}
                      {ambRecs && (
                        <div
                          ref={ambRecsRef}
                          className="rounded-lg border border-blue-200 bg-white p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between text-xs font-bold text-blue-900">
                            <span>
                              Ranked Available Simulated Ambulances ({ambRecs.length})
                            </span>
                            <button
                              onClick={() => setAmbRecs(null)}
                              className="text-slate-400 hover:text-slate-600"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          {ambRecs.length === 0 ? (
                            <p className="text-xs text-slate-500">
                              No ambulances currently marked AVAILABLE.
                            </p>
                          ) : (
                            <>
                              <p className="text-[11px] text-blue-700">
                                Select a unit below and click <strong>Confirm Assign</strong> to
                                complete the assignment.
                              </p>
                              {ambRecs.map((rec) => {
                                const isAssigning = assigningAmbulanceId === rec.ambulance.id;
                                return (
                                  <div
                                    key={rec.ambulance.id}
                                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5 text-xs"
                                  >
                                    <div>
                                      <div className="flex items-center gap-2 font-semibold text-slate-900">
                                        <span className="font-mono text-blue-700">
                                          {rec.ambulance.code}
                                        </span>
                                        {rec.ambulance.callsign}
                                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px]">
                                          {rec.ambulance.unit_type}
                                        </span>
                                      </div>
                                      <div className="mt-0.5 text-[11px] text-slate-500">
                                        {rec.reasons.join(' · ')}
                                      </div>
                                    </div>
                                    <button
                                      disabled={actionBusy}
                                      onClick={() => handleAssignAmbulance(rec)}
                                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                                    >
                                      {isAssigning && (
                                        <Loader2 className="h-3 w-3 animate-spin" />
                                      )}
                                      {isAssigning
                                        ? 'Assigning...'
                                        : `Confirm Assign (Match ${rec.match_score})`}
                                    </button>
                                  </div>
                                );
                              })}
                            </>
                          )}
                        </div>
                      )}

                      {/* Hospital suggestion picker */}
                      {hospRecs && (
                        <div className="rounded-lg border border-emerald-200 bg-white p-3 space-y-2">
                          <div className="flex items-center justify-between text-xs font-bold text-emerald-900">
                            <span>Ranked Simulated Hospitals (Capability + Capacity + ETA)</span>
                            <button
                              onClick={() => setHospRecs(null)}
                              className="text-slate-400 hover:text-slate-600"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          {hospRecs.map((rec) => (
                            <div
                              key={rec.hospital.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5 text-xs"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5 font-semibold text-slate-900">
                                  <span>{rec.hospital.name}</span>
                                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px]">
                                    {TIER_LABELS[rec.hospital.tier]}
                                  </span>
                                </div>
                                <div className="mt-0.5 text-[11px] text-slate-500">
                                  {rec.reasons.slice(0, 3).join(' · ')}
                                </div>
                              </div>
                              <button
                                disabled={actionBusy}
                                onClick={() =>
                                  runAction(
                                    () => api.suggestHospital(detail.id, rec.hospital.id),
                                    `Selected simulated hospital ${rec.hospital.code}.`
                                  )
                                }
                                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                              >
                                Select (Score {rec.match_score})
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Assigned Resources Summary */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 p-3.5 text-xs">
                      <div className="text-[10px] font-bold uppercase text-slate-400">
                        Assigned Ambulance (Sim)
                      </div>
                      {detail.assigned_ambulance ? (
                        <div className="mt-1.5">
                          <div className="flex flex-wrap items-center gap-1.5 font-mono font-bold text-blue-700">
                            <span>
                              {detail.assigned_ambulance.code} · {detail.assigned_ambulance.unit_type}
                            </span>
                            <span className="rounded bg-cyan-50 border border-cyan-200 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-800">
                              {detail.assigned_ambulance.status}
                            </span>
                          </div>
                          <div className="font-medium text-slate-800">
                            {detail.assigned_ambulance.callsign}
                          </div>
                          <div className="mt-1 text-[11px] text-slate-500">
                            {detail.ambulance_distance_km} km away · Sim ETA ~
                            {detail.response_eta_min} min
                          </div>
                        </div>
                      ) : (
                        <p className="mt-1.5 text-slate-500">Not assigned yet</p>
                      )}
                    </div>
                    <div className="rounded-xl border border-slate-200 p-3.5 text-xs">
                      <div className="text-[10px] font-bold uppercase text-slate-400">
                        Suggested Hospital (Sim)
                      </div>
                      {detail.suggested_hospital ? (
                        <div className="mt-1.5">
                          <div className="font-bold text-emerald-700">
                            {detail.suggested_hospital.name}
                          </div>
                          <div className="text-[11px] text-slate-600">
                            {TIER_LABELS[detail.suggested_hospital.tier]}
                          </div>
                          <div className="mt-1 text-[11px] text-slate-500">
                            {detail.hospital_distance_km} km · Sim ETA ~{detail.hospital_eta_min}{' '}
                            min · ER {detail.suggested_hospital.er_bays_available}/
                            {detail.suggested_hospital.er_bays_total}
                          </div>
                        </div>
                      ) : (
                        <p className="mt-1.5 text-slate-500">Not selected yet</p>
                      )}
                    </div>
                  </div>

                  {/* Explainable priority factors */}
                  {detail.priority_reasons.length > 0 && (
                    <div className="rounded-xl border border-slate-200 p-4">
                      <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                        Explainable Priority Factors ({detail.priority_score}/100)
                      </h3>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                        Reported Severity ({detail.severity_reported}) is the initial severity
                        entered by the reporter. Final priority is calculated using 10 weighted risk
                        factors, including casualties, hazards, critical victims, and road
                        environment—so a HIGH reported severity can still produce P3 when the
                        combined score and applicable override conditions do not reach a higher
                        priority.
                      </p>
                      <div className="mt-2.5 space-y-1.5">
                        {detail.priority_reasons
                          .filter((f) => f.triggered)
                          .map((f) => (
                            <div
                              key={f.rule_id}
                              className="flex items-start justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs"
                            >
                              <div>
                                <div className="font-semibold text-slate-800">{f.label}</div>
                                <div className="text-[11px] text-slate-500">{f.explanation}</div>
                              </div>
                              <span className="shrink-0 font-mono font-bold text-red-600">
                                +{f.points}
                              </span>
                            </div>
                          ))}
                      </div>
                    </div>
                  )}

                  {/* Add Note */}
                  <div className="rounded-xl border border-slate-200 p-4 space-y-2">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                      Add Coordination Note
                    </h3>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={noteText}
                        onChange={(e) => setNoteText(e.target.value)}
                        placeholder="Log traffic diversion, caller update, or handover note..."
                        className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                      />
                      <button
                        disabled={actionBusy || noteText.trim().length < 2}
                        onClick={async () => {
                          await runAction(
                            () => api.addIncidentNote(detail.id, 'Operator Note', noteText.trim()),
                            'Note added to audit timeline.'
                          );
                          setNoteText('');
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
                      >
                        <MessageSquarePlus className="h-3.5 w-3.5" /> Add
                      </button>
                    </div>
                  </div>

                  {/* Close Incident */}
                  {detail.status !== 'CLOSED' ? (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2">
                      <h3 className="text-xs font-bold uppercase tracking-wide text-emerald-900">
                        Close Incident Workflow
                      </h3>
                      <textarea
                        rows={2}
                        value={closureNotes}
                        onChange={(e) => setClosureNotes(e.target.value)}
                        placeholder="Enter handover outcome or simulation closure summary (min 4 chars)..."
                        className="w-full rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs"
                      />
                      <button
                        disabled={actionBusy || closureNotes.trim().length < 4}
                        onClick={async () => {
                          await runAction(
                            () => api.closeIncident(detail.id, closureNotes.trim()),
                            'Incident closed and assigned ambulance released back to AVAILABLE.'
                          );
                          setClosureNotes('');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" /> Close Incident & Release Unit
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
                      <div className="font-bold">Closed at {formatDateTime(detail.closed_at)}</div>
                      <p className="mt-1">{detail.closure_notes}</p>
                    </div>
                  )}

                  {/* Audit Timeline */}
                  <div className="rounded-xl border border-slate-200 p-4">
                    <h3 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
                      <Clock className="h-3.5 w-3.5" /> Audit Timeline ({detail.events.length})
                    </h3>
                    <div className="space-y-3 border-l-2 border-slate-200 pl-4">
                      {detail.events.map((ev) => (
                        <div key={ev.id} className="relative">
                          <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full border-2 border-white bg-navy-800" />
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-slate-900">{ev.title}</span>
                            <span className="font-mono text-[10px] text-slate-400">
                              {formatDateTime(ev.created_at)}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-600">{ev.detail}</p>
                          <span className="text-[10px] font-medium text-slate-400">
                            By {ev.actor}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Footer */}
            {detail && (
              <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3">
                <button
                  onClick={handleDelete}
                  disabled={actionBusy}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Delete Demo Record
                </button>
                <button
                  onClick={() => onSelectIncidentId(null)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Close Panel
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
