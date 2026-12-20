import React, { useEffect, useState } from 'react';
import {
  BedDouble,
  Building2,
  Droplets,
  Edit3,
  Plus,
  Search,
  Stethoscope,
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
import type { BloodBankStatus, Hospital, HospitalTier } from '../types';
import { BLOOD_BANK_META, TIER_LABELS } from '../utils';

interface HospitalsViewProps {
  refreshToken: number;
  onDataChanged: () => void;
}

const CapacityBar: React.FC<{ label: string; avail: number; total: number; color: string }> = ({
  label,
  avail,
  total,
  color,
}) => {
  const pct = total > 0 ? Math.min(100, Math.round((avail / total) * 100)) : 0;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-medium text-slate-600">{label}</span>
        <span className="font-mono font-bold text-slate-900">
          {avail} <span className="font-normal text-slate-400">/ {total} open</span>
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

export const HospitalsView: React.FC<HospitalsViewProps> = ({ refreshToken, onDataChanged }) => {
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState('ALL');
  const [bloodFilter, setBloodFilter] = useState('ALL');

  const [editing, setEditing] = useState<Hospital | null>(null);
  const [editAvailBeds, setEditAvailBeds] = useState(0);
  const [editAvailIcu, setEditAvailIcu] = useState(0);
  const [editAvailEr, setEditAvailEr] = useState(0);
  const [editSurgeon, setEditSurgeon] = useState(true);
  const [editBlood, setEditBlood] = useState<BloodBankStatus>('ADEQUATE');
  const [saving, setSaving] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [newForm, setNewForm] = useState({
    code: '',
    name: '',
    tier: 'LEVEL_2_TRAUMA' as HospitalTier,
    address: 'Simulated Facility · Chennai',
    latitude: 12.995,
    longitude: 80.235,
    total_beds: 180,
    available_beds: 32,
    icu_total: 24,
    icu_available: 6,
    er_bays_total: 12,
    er_bays_available: 4,
  });

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getHospitals({
        tier: tierFilter,
        blood_bank: bloodFilter,
        search: search || undefined,
      });
      setHospitals(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load hospitals.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [tierFilter, bloodFilter, search, refreshToken]);

  const openEdit = (h: Hospital) => {
    setEditing(h);
    setEditAvailBeds(h.available_beds);
    setEditAvailIcu(h.icu_available);
    setEditAvailEr(h.er_bays_available);
    setEditSurgeon(h.trauma_surgeon_on_call);
    setEditBlood(h.blood_bank_status);
  };

  const saveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    setError(null);
    try {
      await api.updateHospital(editing.id, {
        available_beds: editAvailBeds,
        icu_available: editAvailIcu,
        er_bays_available: editAvailEr,
        trauma_surgeon_on_call: editSurgeon,
        blood_bank_status: editBlood,
      });
      setEditing(null);
      await load();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update hospital capacity.');
    } finally {
      setSaving(false);
    }
  };

  const saveAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.createHospital({
        ...newForm,
        code: newForm.code.trim().toUpperCase(),
        name: newForm.name.trim(),
        ambulance_bays: 3,
        trauma_surgeon_on_call: true,
        blood_bank_status: 'ADEQUATE',
        specialties: ['Trauma Care', 'Emergency Medicine'],
        contact_simulated: 'SIM-044-9999-0000',
      });
      setShowAdd(false);
      await load();
      onDataChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add simulated hospital.');
    } finally {
      setSaving(false);
    }
  };

  const totalBedsAvail = hospitals.reduce((s, h) => s + h.available_beds, 0);
  const totalIcuAvail = hospitals.reduce((s, h) => s + h.icu_available, 0);
  const totalErAvail = hospitals.reduce((s, h) => s + h.er_bays_available, 0);

  return (
    <div className="space-y-5">
      <SimulationBanner compact />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Simulated Hospitals" value={hospitals.length} icon={Building2} tone="navy" />
        <KpiCard label="Open General Beds" value={totalBedsAvail} icon={BedDouble} tone="blue" />
        <KpiCard label="Open ICU Beds" value={totalIcuAvail} icon={Stethoscope} tone="orange" />
        <KpiCard label="Open ER Bays" value={totalErAvail} icon={Droplets} tone="emerald" />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-card">
        <div className="flex flex-1 flex-wrap items-center gap-3">
          <div className="relative min-w-[210px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search hospital name, code, address..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs"
            />
          </div>
          <select
            value={tierFilter}
            onChange={(e) => setTierFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value="ALL">All Facility Tiers</option>
            <option value="LEVEL_1_TRAUMA">Level-1 Trauma</option>
            <option value="LEVEL_2_TRAUMA">Level-2 Trauma</option>
            <option value="EMERGENCY_CARE">Emergency Care Unit</option>
          </select>
          <select
            value={bloodFilter}
            onChange={(e) => setBloodFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
          >
            <option value="ALL">All Blood Bank Status</option>
            <option value="ADEQUATE">Adequate</option>
            <option value="LOW">Low Stock</option>
            <option value="CRITICAL">Critical</option>
          </select>
        </div>
        <button
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800"
        >
          <Plus className="h-4 w-4" /> Add Simulated Hospital
        </button>
      </div>

      {error && <ErrorAlert message={error} onRetry={load} />}

      {loading && hospitals.length === 0 ? (
        <LoadingState />
      ) : hospitals.length === 0 ? (
        <EmptyState
          title="No simulated hospitals match your filters"
          subtitle="Try resetting filters or add a fictional facility record."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {hospitals.map((h) => {
            const bb = BLOOD_BANK_META[h.blood_bank_status];
            return (
              <div
                key={h.id}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-card space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-400">{h.code}</span>
                      <span className="rounded bg-navy-900/10 px-2 py-0.5 text-[10px] font-bold text-navy-900">
                        {TIER_LABELS[h.tier]}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${bb.badge}`}
                      >
                        Blood: {bb.label}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-bold text-slate-900">{h.name}</h3>
                    <p className="text-[11px] text-slate-500">{h.address}</p>
                  </div>
                  <button
                    onClick={() => openEdit(h)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Edit3 className="h-3.5 w-3.5" /> Update Sim
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                  <CapacityBar
                    label="General Beds"
                    avail={h.available_beds}
                    total={h.total_beds}
                    color="bg-blue-600"
                  />
                  <CapacityBar
                    label="ICU Beds"
                    avail={h.icu_available}
                    total={h.icu_total}
                    color={h.icu_available <= 2 ? 'bg-red-500' : 'bg-orange-500'}
                  />
                  <CapacityBar
                    label="ER Bays"
                    avail={h.er_bays_available}
                    total={h.er_bays_total}
                    color={h.er_bays_available <= 1 ? 'bg-red-500' : 'bg-emerald-600'}
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px]">
                  <div className="flex flex-wrap gap-1.5">
                    {h.specialties.map((sp) => (
                      <span
                        key={sp}
                        className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-600"
                      >
                        {sp}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-3 font-medium">
                    <span
                      className={
                        h.trauma_surgeon_on_call ? 'text-emerald-700' : 'text-amber-700'
                      }
                    >
                      {h.trauma_surgeon_on_call ? 'Surgeon On Call (Sim)' : 'No Trauma Surgeon'}
                    </span>
                    <span className="font-mono text-slate-400">{h.active_cases_count} routed</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Update Capacity Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={saveEdit}
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Update Simulated Capacity</h2>
                <p className="text-xs text-slate-500">{editing.name}</p>
              </div>
              <button type="button" onClick={() => setEditing(null)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold">Open Beds (max {editing.total_beds})</label>
                <input
                  type="number"
                  min={0}
                  max={editing.total_beds}
                  value={editAvailBeds}
                  onChange={(e) => setEditAvailBeds(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Open ICU (max {editing.icu_total})</label>
                <input
                  type="number"
                  min={0}
                  max={editing.icu_total}
                  value={editAvailIcu}
                  onChange={(e) => setEditAvailIcu(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Open ER (max {editing.er_bays_total})</label>
                <input
                  type="number"
                  min={0}
                  max={editing.er_bays_total}
                  value={editAvailEr}
                  onChange={(e) => setEditAvailEr(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold">Blood Bank Status</label>
                <select
                  value={editBlood}
                  onChange={(e) => setEditBlood(e.target.value as BloodBankStatus)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                >
                  <option value="ADEQUATE">ADEQUATE</option>
                  <option value="LOW">LOW</option>
                  <option value="CRITICAL">CRITICAL</option>
                </select>
              </div>
              <label className="mt-5 flex items-center gap-2 font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={editSurgeon}
                  onChange={(e) => setEditSurgeon(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300"
                />
                Surgeon on call
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Simulated Update'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Hospital Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <form
            onSubmit={saveAdd}
            className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Add Simulated Hospital</h2>
              <button type="button" onClick={() => setShowAdd(false)}>
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold">Code *</label>
                <input
                  required
                  value={newForm.code}
                  onChange={(e) => setNewForm({ ...newForm, code: e.target.value })}
                  placeholder="HSP-CH-07"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Tier</label>
                <select
                  value={newForm.tier}
                  onChange={(e) =>
                    setNewForm({ ...newForm, tier: e.target.value as HospitalTier })
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                >
                  <option value="LEVEL_1_TRAUMA">Level-1 Trauma</option>
                  <option value="LEVEL_2_TRAUMA">Level-2 Trauma</option>
                  <option value="EMERGENCY_CARE">Emergency Care</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="mb-1 block font-semibold">Hospital Name (Prefix [Demo]) *</label>
                <input
                  required
                  value={newForm.name}
                  onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
                  placeholder="[Demo] Besant Nagar Trauma Wing"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block font-semibold">Address *</label>
                <input
                  required
                  value={newForm.address}
                  onChange={(e) => setNewForm({ ...newForm, address: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Latitude</label>
                <input
                  type="number"
                  step="0.0001"
                  value={newForm.latitude}
                  onChange={(e) => setNewForm({ ...newForm, latitude: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold">Longitude</label>
                <input
                  type="number"
                  step="0.0001"
                  value={newForm.longitude}
                  onChange={(e) => setNewForm({ ...newForm, longitude: Number(e.target.value) })}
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
                {saving ? 'Saving...' : 'Create Facility'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
