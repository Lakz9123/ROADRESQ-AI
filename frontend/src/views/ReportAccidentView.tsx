import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  MapPin,
  Send,
  ShieldAlert,
} from 'lucide-react';
import { api } from '../api';
import { ErrorAlert, PriorityBadge, SimulationBanner } from '../components/Badges';
import { LeafletMap } from '../components/LeafletMap';
import type {
  Incident,
  PriorityAssessmentResponse,
  RoadType,
  SeverityReported,
} from '../types';
import { CHENNAI_PRESETS, ROAD_TYPE_LABELS } from '../utils';

interface ReportAccidentViewProps {
  onIncidentCreated: (incident: Incident) => void;
}

const VEHICLE_OPTIONS = [
  'Car',
  'Two-Wheeler',
  'Auto-Rickshaw',
  'Bus',
  'Truck',
  'Van',
  'SUV',
  'Bicycle',
  'Pedestrian',
];

export const ReportAccidentView: React.FC<ReportAccidentViewProps> = ({ onIncidentCreated }) => {
  const [title, setTitle] = useState('');
  const [locationName, setLocationName] = useState('');
  const [roadType, setRoadType] = useState<RoadType>('ARTERIAL');
  const [latitude, setLatitude] = useState(12.9916);
  const [longitude, setLongitude] = useState(80.2337);
  const [severity, setSeverity] = useState<SeverityReported>('HIGH');
  const [vehicleTypes, setVehicleTypes] = useState<string[]>(['Car', 'Two-Wheeler']);
  const [injuredCount, setInjuredCount] = useState(2);
  const [criticalCount, setCriticalCount] = useState(1);
  const [trappedVictims, setTrappedVictims] = useState(false);
  const [fireHazard, setFireHazard] = useState(false);
  const [unconscious, setUnconscious] = useState(false);
  const [activeBleeding, setActiveBleeding] = useState(true);
  const [vulnerableRoadUser, setVulnerableRoadUser] = useState(true);
  const [multiVehicle, setMultiVehicle] = useState(true);
  const [reporterName, setReporterName] = useState('');
  const [reporterPhone, setReporterPhone] = useState('');
  const [description, setDescription] = useState('');
  const [autoAssess, setAutoAssess] = useState(true);

  const [preview, setPreview] = useState<PriorityAssessmentResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [created, setCreated] = useState<Incident | null>(null);

  // Live explainable priority preview from FastAPI rule engine
  useEffect(() => {
    const timer = setTimeout(async () => {
      try {
        const safeCritical = Math.min(criticalCount, injuredCount);
        const res = await api.evaluatePriority({
          severity_reported: severity,
          road_type: roadType,
          injured_count: Math.max(0, injuredCount),
          critical_count: Math.max(0, safeCritical),
          trapped_victims: trappedVictims,
          fire_hazard: fireHazard,
          unconscious_reported: unconscious,
          active_bleeding: activeBleeding,
          vulnerable_road_user: vulnerableRoadUser,
          multi_vehicle: multiVehicle,
        });
        setPreview(res);
      } catch {
        // Silent fail on live preview
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [
    severity,
    roadType,
    injuredCount,
    criticalCount,
    trappedVictims,
    fireHazard,
    unconscious,
    activeBleeding,
    vulnerableRoadUser,
    multiVehicle,
  ]);

  const toggleVehicle = (v: string) => {
    setVehicleTypes((prev) =>
      prev.includes(v) ? prev.filter((item) => item !== v) : [...prev, v]
    );
  };

  const applyPreset = (p: (typeof CHENNAI_PRESETS)[number]) => {
    setLatitude(p.lat);
    setLongitude(p.lng);
    setRoadType(p.road_type);
    if (!locationName) setLocationName(p.label);
    if (!title) setTitle(`Simulated Road Crash near ${p.label.split(',')[0]}`);
  };

  const validate = () => {
    const errs: Record<string, string> = {};
    if (title.trim().length < 4) errs.title = 'Enter a descriptive title (min 4 characters).';
    if (locationName.trim().length < 4)
      errs.locationName = 'Enter a street or landmark location (min 4 characters).';
    if (reporterName.trim().length < 2)
      errs.reporterName = 'Enter a reporter name or role (demo label allowed).';
    if (injuredCount < 0) errs.injuredCount = 'Cannot be negative.';
    if (criticalCount < 0) errs.criticalCount = 'Cannot be negative.';
    if (criticalCount > injuredCount)
      errs.criticalCount = 'Critical count cannot exceed total injured count.';
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180)
      errs.coords = 'Coordinates must be valid latitude/longitude values.';
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      const incident = await api.createIncident({
        title: title.trim(),
        location_name: locationName.trim(),
        road_type: roadType,
        latitude,
        longitude,
        severity_reported: severity,
        vehicle_types: vehicleTypes,
        injured_count: injuredCount,
        critical_count: criticalCount,
        trapped_victims: trappedVictims,
        fire_hazard: fireHazard,
        unconscious_reported: unconscious,
        active_bleeding: activeBleeding,
        vulnerable_road_user: vulnerableRoadUser,
        multi_vehicle: multiVehicle,
        reporter_name: reporterName.trim(),
        reporter_phone: reporterPhone.trim() || 'Not Provided',
        description: description.trim(),
        auto_assess: autoAssess,
      });
      setCreated(incident);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit incident.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetForm = () => {
    setCreated(null);
    setTitle('');
    setLocationName('');
    setReporterName('');
    setReporterPhone('');
    setDescription('');
    setError(null);
    setFieldErrors({});
  };

  if (created) {
    return (
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-card text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h2 className="mt-3 text-lg font-bold text-slate-900">
            Simulated Incident Saved to SQLite
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Record <span className="font-mono font-bold text-navy-900">{created.code}</span> has been
            logged{created.priority_level ? ' and automatically assessed' : ''}.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <PriorityBadge level={created.priority_level} score={created.priority_score} />
            <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-0.5 text-xs font-medium text-slate-700">
              {created.location_name}
            </span>
          </div>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              onClick={() => onIncidentCreated(created)}
              className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800"
            >
              Open Coordination Workflow
            </button>
            <button
              onClick={resetForm}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Report Another Demo Crash
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <SimulationBanner compact />
      {error && <ErrorAlert message={error} />}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left: Form Inputs */}
        <div className="xl:col-span-8 space-y-5">
          {/* Core details */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card space-y-4">
            <h2 className="text-sm font-bold text-slate-900">1. Crash Summary & Location</h2>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Incident Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Two-Wheeler & Car Collision near Madhya Kailash"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none focus:ring-2 focus:ring-navy-800/10"
                />
                {fieldErrors.title && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.title}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Location / Landmark <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                  placeholder="e.g., Sardar Patel Rd, Adyar, Chennai"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-navy-800 focus:outline-none focus:ring-2 focus:ring-navy-800/10"
                />
                {fieldErrors.locationName && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.locationName}</p>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Road Environment
                </label>
                <select
                  value={roadType}
                  onChange={(e) => setRoadType(e.target.value as RoadType)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-navy-800 focus:outline-none"
                >
                  {Object.entries(ROAD_TYPE_LABELS).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Chennai presets */}
            <div>
              <span className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <MapPin className="h-3.5 w-3.5 text-red-500" /> Quick Demo Corridor Presets (Click map to fine-tune pin)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {CHENNAI_PRESETS.map((p) => (
                  <button
                    type="button"
                    key={p.label}
                    onClick={() => applyPreset(p)}
                    className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-navy-700 hover:bg-navy-900 hover:text-white transition-colors"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <LeafletMap
              pickerMode
              pickedCoords={{ lat: latitude, lng: longitude }}
              onPickCoords={(lat, lng) => {
                setLatitude(lat);
                setLongitude(lng);
              }}
              center={[latitude, longitude]}
              zoom={13}
              heightClass="h-[250px]"
            />

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Latitude</label>
                <input
                  type="number"
                  step="0.00001"
                  value={latitude}
                  onChange={(e) => setLatitude(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Longitude</label>
                <input
                  type="number"
                  step="0.00001"
                  value={longitude}
                  onChange={(e) => setLongitude(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs"
                />
              </div>
            </div>
            {fieldErrors.coords && <p className="text-xs text-red-600">{fieldErrors.coords}</p>}
          </div>

          {/* Severity & hazards */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card space-y-4">
            <h2 className="text-sm font-bold text-slate-900">2. Casualties, Vehicles & Risk Flags</h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Reported Severity
                </label>
                <select
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as SeverityReported)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="CRITICAL">Critical</option>
                  <option value="HIGH">High</option>
                  <option value="MODERATE">Moderate</option>
                  <option value="LOW">Low</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Total Injured
                </label>
                <input
                  type="number"
                  min={0}
                  max={200}
                  value={injuredCount}
                  onChange={(e) => setInjuredCount(Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
                {fieldErrors.injuredCount && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.injuredCount}</p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Critical Victims
                </label>
                <input
                  type="number"
                  min={0}
                  max={200}
                  value={criticalCount}
                  onChange={(e) => setCriticalCount(Math.max(0, Number(e.target.value)))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                />
                {fieldErrors.criticalCount && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.criticalCount}</p>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Vehicles / Road Users Involved
              </label>
              <div className="flex flex-wrap gap-2">
                {VEHICLE_OPTIONS.map((v) => {
                  const active = vehicleTypes.includes(v);
                  return (
                    <button
                      type="button"
                      key={v}
                      onClick={() => toggleVehicle(v)}
                      className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? 'border-navy-900 bg-navy-900 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {v}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-700">
                Observed Red Flags & Hazards (feeds explainable priority engine)
              </label>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  { label: 'Trapped / Extrication', checked: trappedVictims, set: setTrappedVictims },
                  { label: 'Fire / Fuel Spill', checked: fireHazard, set: setFireHazard },
                  { label: 'Unconscious Victim', checked: unconscious, set: setUnconscious },
                  { label: 'Severe Active Bleeding', checked: activeBleeding, set: setActiveBleeding },
                  { label: 'Vulnerable Road User', checked: vulnerableRoadUser, set: setVulnerableRoadUser },
                  { label: 'Multi-Vehicle Collision', checked: multiVehicle, set: setMultiVehicle },
                ].map((item) => (
                  <label
                    key={item.label}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
                      item.checked
                        ? 'border-red-300 bg-red-50 text-red-900'
                        : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={item.checked}
                      onChange={(e) => item.set(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-red-600 focus:ring-red-500"
                    />
                    {item.label}
                  </label>
                ))}
              </div>
            </div>
          </div>

          {/* Reporter details */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card space-y-4">
            <h2 className="text-sm font-bold text-slate-900">3. Reporter Details & Notes</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Reporter Name / Role <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={reporterName}
                  onChange={(e) => setReporterName(e.target.value)}
                  placeholder="e.g., Bystander — Demo User"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                {fieldErrors.reporterName && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.reporterName}</p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Phone (Simulated / Optional)
                </label>
                <input
                  type="text"
                  value={reporterPhone}
                  onChange={(e) => setReporterPhone(e.target.value)}
                  placeholder="e.g., SIM-90000-12345"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Additional Scene Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Observed hazards, traffic blockage, access ramp notes..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={autoAssess}
                onChange={(e) => setAutoAssess(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-navy-900"
              />
              Run Explainable Rule-Based Priority Assessment automatically on submission
            </label>
          </div>
        </div>

        {/* Right: Live Priority Preview */}
        <div className="xl:col-span-4 space-y-4">
          <div className="sticky top-24 space-y-4">
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Live Priority Preview</h3>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500">
                  RULE ENGINE
                </span>
              </div>
              {preview ? (
                <div className="mt-4 space-y-4">
                  <div className="flex items-end justify-between">
                    <div>
                      <div className="font-mono text-4xl font-extrabold text-slate-900">
                        {preview.score}
                        <span className="text-base font-medium text-slate-400">/100</span>
                      </div>
                      <div className="mt-1">
                        <PriorityBadge level={preview.level} />
                      </div>
                    </div>
                    <div className="text-right text-xs">
                      <div className="text-slate-500">Target Arrival</div>
                      <div className="font-mono text-base font-bold text-navy-900">
                        &le; {preview.golden_hour_target_min} min
                      </div>
                    </div>
                  </div>

                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full transition-all duration-300 ${
                        preview.score >= 70
                          ? 'bg-red-600'
                          : preview.score >= 48
                          ? 'bg-orange-500'
                          : preview.score >= 26
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                      }`}
                      style={{ width: `${preview.score}%` }}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg bg-slate-50 p-2.5">
                      <span className="text-[10px] font-semibold uppercase text-slate-400">
                        Recommended Unit
                      </span>
                      <div className="mt-0.5 font-bold text-slate-900">
                        {preview.recommended_unit_type}
                      </div>
                    </div>
                    <div className="rounded-lg bg-slate-50 p-2.5">
                      <span className="text-[10px] font-semibold uppercase text-slate-400">
                        Facility Tier
                      </span>
                      <div className="mt-0.5 font-bold text-slate-900">
                        {preview.recommended_hospital_tier.replace(/_/g, ' ')}
                      </div>
                    </div>
                  </div>

                  <div>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase text-slate-500">
                      Triggered Risk Factors
                    </p>
                    <div className="space-y-1.5 max-h-[210px] overflow-y-auto scrollbar-thin pr-1">
                      {preview.factors
                        .filter((f) => f.triggered)
                        .map((f) => (
                          <div
                            key={f.rule_id}
                            className="flex items-center justify-between rounded-md bg-slate-50 px-2.5 py-1.5 text-[11px]"
                          >
                            <span className="text-slate-700">{f.label}</span>
                            <span className="font-mono font-bold text-red-600">+{f.points}</span>
                          </div>
                        ))}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="mt-4 text-xs text-slate-500">Calculating score...</p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white shadow-sm hover:bg-red-700 disabled:opacity-60 transition-colors"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Saving Incident...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" /> Submit Simulated Incident
                  </>
                )}
              </button>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-[11px] leading-relaxed text-amber-900">
              <div className="flex items-center gap-1.5 font-bold">
                <ShieldAlert className="h-4 w-4 text-amber-600" />
                Real Accident? Call 112 First
              </div>
              <p className="mt-1">
                Submitting here ONLY creates a fictional demo record inside the local SQLite
                database. It does not alert police, hospitals, or ambulance services.
              </p>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};
