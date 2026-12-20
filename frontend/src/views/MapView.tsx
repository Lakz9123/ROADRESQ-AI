import React, { useEffect, useState } from 'react';
import { Layers, MapPin, Navigation } from 'lucide-react';
import { api } from '../api';
import { ErrorAlert, LoadingState, PriorityBadge, SimulationBanner, StatusBadge } from '../components/Badges';
import { LeafletMap } from '../components/LeafletMap';
import type { Incident, MapLayers } from '../types';

interface MapViewProps {
  refreshToken: number;
  onOpenIncident: (incidentId: number) => void;
}

export const MapView: React.FC<MapViewProps> = ({ refreshToken, onOpenIncident }) => {
  const [data, setData] = useState<MapLayers | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [includeClosed, setIncludeClosed] = useState(false);
  const [showIncidents, setShowIncidents] = useState(true);
  const [showAmbulances, setShowAmbulances] = useState(true);
  const [showHospitals, setShowHospitals] = useState(true);
  const [showRoutes, setShowRoutes] = useState(true);
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [selected, setSelected] = useState<Incident | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const layers = await api.getMapLayers(includeClosed);
      setData(layers);
      if (selected) {
        const match = layers.incidents.find((i) => i.id === selected.id) || null;
        setSelected(match);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load map layers.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [includeClosed, refreshToken]);

  if (loading && !data) return <LoadingState label="Loading geospatial coordination map..." />;
  if (error) return <ErrorAlert message={error} onRetry={load} />;
  if (!data) return null;

  const filteredIncidents =
    priorityFilter === 'ALL'
      ? data.incidents
      : data.incidents.filter((i) => (i.priority_level || 'UNASSESSED') === priorityFilter);

  const visibleIds = new Set(filteredIncidents.map((i) => i.id));
  const filteredRoutes = data.routes.filter((r) => visibleIds.has(r.incident_id));

  return (
    <div className="space-y-4">
      <SimulationBanner compact />

      {/* Map Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-card text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1 font-bold text-slate-700 mr-1">
            <Layers className="h-4 w-4 text-navy-800" /> Layers:
          </span>
          {[
            { label: `Incidents (${filteredIncidents.length})`, checked: showIncidents, set: setShowIncidents },
            { label: `Ambulances (${data.ambulances.length})`, checked: showAmbulances, set: setShowAmbulances },
            { label: `Hospitals (${data.hospitals.length})`, checked: showHospitals, set: setShowHospitals },
            { label: `Routes (${filteredRoutes.length})`, checked: showRoutes, set: setShowRoutes },
          ].map((l) => (
            <label
              key={l.label}
              className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium transition-colors ${
                l.checked
                  ? 'border-navy-800 bg-navy-900 text-white'
                  : 'border-slate-200 bg-slate-50 text-slate-600'
              }`}
            >
              <input
                type="checkbox"
                checked={l.checked}
                onChange={(e) => l.set(e.target.checked)}
                className="sr-only"
              />
              {l.label}
            </label>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          >
            <option value="ALL">All Priorities</option>
            <option value="P1_CRITICAL">P1 Critical</option>
            <option value="P2_HIGH">P2 High</option>
            <option value="P3_MODERATE">P3 Moderate</option>
            <option value="P4_LOW">P4 Low</option>
          </select>
          <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 font-medium text-slate-700">
            <input
              type="checkbox"
              checked={includeClosed}
              onChange={(e) => setIncludeClosed(e.target.checked)}
              className="rounded border-slate-300"
            />
            Show Closed
          </label>
        </div>
      </div>

      {/* Main Split Map + Side List */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-9 space-y-3">
          <LeafletMap
            center={data.center}
            zoom={12}
            heightClass="h-[580px]"
            incidents={filteredIncidents}
            ambulances={data.ambulances}
            hospitals={data.hospitals}
            routes={filteredRoutes}
            showIncidents={showIncidents}
            showAmbulances={showAmbulances}
            showHospitals={showHospitals}
            showRoutes={showRoutes}
            selectedIncidentId={selected?.id ?? null}
            onSelectIncident={(inc) => setSelected(inc)}
          />
          {/* Legend */}
          <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-[11px] font-medium text-slate-600 shadow-card">
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-red-600 ring-2 ring-red-200" /> P1 Critical Incident
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-orange-500" /> P2 High
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-emerald-600" /> Available Ambulance
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded bg-navy-900 text-[9px] font-bold text-white">
                H
              </span>
              Simulated Hospital
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-5 border-t-2 border-dashed border-blue-600" /> Sim Dispatch Route
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-0.5 w-5 border-t-2 border-dashed border-emerald-600" /> Sim Hospital Route
            </span>
          </div>
        </div>

        {/* Side Incident Inspector */}
        <div className="xl:col-span-3 flex flex-col gap-3">
          {selected && (
            <div className="rounded-xl border border-red-200 bg-white p-4 shadow-card space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-red-600">{selected.code}</span>
                <StatusBadge status={selected.status} />
              </div>
              <h3 className="text-sm font-bold text-slate-900">{selected.title}</h3>
              <p className="text-xs text-slate-500">{selected.location_name}</p>
              <PriorityBadge level={selected.priority_level} score={selected.priority_score} />
              <div className="space-y-1 pt-2 border-t border-slate-100 text-xs text-slate-600">
                <div>
                  <strong>Injured:</strong> {selected.injured_count} ({selected.critical_count}{' '}
                  critical)
                </div>
                <div>
                  <strong>Ambulance:</strong>{' '}
                  {selected.assigned_ambulance
                    ? `${selected.assigned_ambulance.code} (~${selected.response_eta_min}m)`
                    : 'Unassigned'}
                </div>
                <div>
                  <strong>Hospital:</strong>{' '}
                  {selected.suggested_hospital
                    ? `${selected.suggested_hospital.code} (${selected.hospital_distance_km} km)`
                    : 'Not selected'}
                </div>
              </div>
              <button
                onClick={() => onOpenIncident(selected.id)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-navy-900 px-3 py-2 text-xs font-semibold text-white hover:bg-navy-800"
              >
                <Navigation className="h-3.5 w-3.5" /> Open Full Workflow
              </button>
            </div>
          )}

          <div className="flex-1 rounded-xl border border-slate-200 bg-white p-3.5 shadow-card">
            <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <MapPin className="h-3.5 w-3.5 text-red-600" /> Mapped Incidents (
              {filteredIncidents.length})
            </h3>
            <div className="max-h-[380px] space-y-2 overflow-y-auto scrollbar-thin pr-1">
              {filteredIncidents.map((inc) => (
                <button
                  key={inc.id}
                  onClick={() => setSelected(inc)}
                  className={`w-full rounded-lg border p-2.5 text-left transition-colors ${
                    selected?.id === inc.id
                      ? 'border-navy-800 bg-slate-50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold text-slate-500">
                      {inc.code}
                    </span>
                    <PriorityBadge level={inc.priority_level} />
                  </div>
                  <div className="mt-1 line-clamp-1 text-xs font-semibold text-slate-900">
                    {inc.title}
                  </div>
                  <div className="line-clamp-1 text-[11px] text-slate-500">
                    {inc.location_name}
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
