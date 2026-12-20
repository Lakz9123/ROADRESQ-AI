import React, { useEffect, useState } from 'react';
import {
  Ambulance as AmbulanceIcon,
  Plus,
  Search,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { api } from '../api';
import {
  EmptyState,
  ErrorAlert,
  KpiCard,
  LoadingState,
  SimulationBanner,
} from '../components/Badges';
import type { Ambulance, AmbulanceStatus, AmbulanceType } from '../types';
import { AMBULANCE_STATUS_META } from '../utils';

interface AmbulancesViewProps {
  refreshToken: number;
  onDataChanged: () => void;
  onOpenIncident: (incidentId: number) => void;
}

export const AmbulancesView: React.FC<AmbulancesViewProps> = ({
  refreshToken,
  onDataChanged,
  onOpenIncident,
}) => {
  const [units, setUnits] = useState<Ambulance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [showAdd, setShowAdd] = useState(false);

  const [newCode, setNewCode] = useState('');
  const [newCallsign, setNewCallsign] = useState('');
  const [newType, setNewType] = useState<AmbulanceType>('ALS');
  const [newBase, setNewBase] = useState('Adyar Demo Hub');
  const [newCrew, setNewCrew] = useState('Param. Demo Crew');
  const [newLat, setNewLat] = useState(13.0012);
  const [newLng, setNewLng] = useState(80.2512);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getAmbulances({
        status: statusFilter,
        unit_type: typeFilter,
        search: search || undefined,
      });
      setUnits(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load ambulances.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [statusFilter, typeFilter, search, refreshToken]);

  const changeStatus = async (unit: Ambulance, nextStatus: AmbulanceStatus) => {
    try {
      await api.updateAmbulance(unit.id, { status: nextStatus });
      await load();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update unit status.');
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.createAmbulance({
        code: newCode.trim().toUpperCase(),
        callsign: newCallsign.trim(),
        unit_type: newType,
        status: 'AVAILABLE',
        base_station: newBase.trim(),
        current_lat: newLat,
        current_lng: newLng,
        crew_lead: newCrew.trim(),
        crew_size: newType === 'RESCUE' ? 4 : newType === 'ALS' ? 3 : 2,
        equipment:
          newType === 'RESCUE'
            ? ['Hydraulic Cutter', 'Extrication Kit', 'Trauma Kit']
            : newType === 'ALS'
            ? ['Defibrillator', 'Ventilator', 'Oxygen', 'Trauma Kit']
            : ['AED', 'First Aid Kit', 'Oxygen'],
      });
      setShowAdd(false);
      setNewCode('');
      setNewCallsign('');
      await load();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add simulated unit.');
    } finally {
      setSaving(false);
    }
  };

  const available = units.filter((u) => u.status === 'AVAILABLE').length;
  const deployed = units.filter((u) =>
    ['ASSIGNED', 'DISPATCHED', 'ON_SCENE', 'TRANSPORTING'].includes(u.status)
  ).length;
  const maintenance = units.filter((u) => u.status === 'MAINTENANCE').length;

  return (
    <div className="space-y-5">
      <SimulationBanner compact />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Total Fleet (Sim)" value={units.length} icon={AmbulanceIcon} tone="navy" />
        <KpiCard label="Available Units" value={available} icon={AmbulanceIcon} tone="emerald" />
        <KpiCard label="Actively Deployed" value={deployed} icon={Users} tone="blue" />
        <KpiCard label="In Maintenance" value={maintenance} icon={Wrench} tone="slate" />
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-card">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[210px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search code, callsign, base station..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value="ALL">All Unit Types</option>
            <option value="ALS">ALS (Advanced Life Support)</option>
            <option value="BLS">BLS (Basic Life Support)</option>
            <option value="RESCUE">Rescue / Extrication</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value="ALL">All Statuses</option>
            <option value="AVAILABLE">Available</option>
            <option value="ASSIGNED">Assigned</option>
            <option value="DISPATCHED">Dispatched</option>
            <option value="ON_SCENE">On Scene</option>
            <option value="TRANSPORTING">Transporting</option>
            <option value="MAINTENANCE">Maintenance</option>
          </select>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800"
        >
          <Plus className="h-4 w-4" /> Add Simulated Unit
        </button>
      </div>

      {error && <ErrorAlert message={error} onRetry={load} />}

      {loading && units.length === 0 ? (
        <LoadingState />
      ) : units.length === 0 ? (
        <EmptyState
          title="No ambulances match these filters"
          subtitle="Clear filters or add a new fictional sample ambulance unit."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {units.map((u) => {
            const st = AMBULANCE_STATUS_META[u.status];
            return (
              <div
                key={u.id}
                className="flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-card hover:border-slate-300 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-500">{u.code}</span>
                      <span className="rounded bg-navy-900 px-1.5 py-0.5 text-[10px] font-bold text-white">
                        {u.unit_type}
                      </span>
                    </div>
                    <h3 className="mt-1 text-sm font-bold text-slate-900">{u.callsign}</h3>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${st.badge}`}
                  >
                    {st.label}
                  </span>
                </div>

                <div className="mt-3 space-y-1 text-xs text-slate-600">
                  <div>
                    <strong>Base:</strong> {u.base_station}
                  </div>
                  <div>
                    <strong>Crew:</strong> {u.crew_lead} ({u.crew_size} members)
                  </div>
                  <div className="font-mono text-[11px] text-slate-400">
                    Coords: {u.current_lat.toFixed(4)}, {u.current_lng.toFixed(4)}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {u.equipment.map((eq) => (
                    <span
                      key={eq}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-600"
                    >
                      {eq}
                    </span>
                  ))}
                </div>

                {u.active_incident_id && (
                  <button
                    onClick={() => onOpenIncident(u.active_incident_id!)}
                    className="mt-3 flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100"
                  >
                    <span>Assigned: {u.active_incident_code}</span>
                    <span>Inspect →</span>
                  </button>
                )}

                <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-slate-100">
                  <span className="text-[10px] font-medium text-slate-400">Set Sim Status:</span>
                  <div className="flex gap-1.5">
                    {u.status !== 'AVAILABLE' && !u.active_incident_id && (
                      <button
                        onClick={() => changeStatus(u, 'AVAILABLE')}
                        className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        Mark Available
                      </button>
                    )}
                    {u.status !== 'MAINTENANCE' && !u.active_incident_id && (
                      <button
                        onClick={() => changeStatus(u, 'MAINTENANCE')}
                        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                      >
                        Maintenance
                      </button>
                    )}
                    {u.active_incident_id && (
                      <span className="text-[11px] text-slate-400">Active on case</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Unit Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={handleAdd}
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Add Simulated Ambulance Unit</h2>
              <button type="button" onClick={() => setShowAdd(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold">Code *</label>
                <input
                  required
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value)}
                  placeholder="AMB-CH-09"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Unit Type</label>
                <select
                  value={newType}
                  onChange={(e) => setNewType(e.target.value as AmbulanceType)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                >
                  <option value="ALS">ALS</option>
                  <option value="BLS">BLS</option>
                  <option value="RESCUE">RESCUE</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="mb-1 block font-semibold">Callsign *</label>
                <input
                  required
                  value={newCallsign}
                  onChange={(e) => setNewCallsign(e.target.value)}
                  placeholder="[Demo] ALS Sierra-9 (Besant Nagar)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block font-semibold">Base Station *</label>
                <input
                  required
                  value={newBase}
                  onChange={(e) => setNewBase(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block font-semibold">Crew Lead (Fictional) *</label>
                <input
                  required
                  value={newCrew}
                  onChange={(e) => setNewCrew(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Latitude</label>
                <input
                  type="number"
                  step="0.0001"
                  value={newLat}
                  onChange={(e) => setNewLat(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Longitude</label>
                <input
                  type="number"
                  step="0.0001"
                  value={newLng}
                  onChange={(e) => setNewLng(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Create Unit'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
