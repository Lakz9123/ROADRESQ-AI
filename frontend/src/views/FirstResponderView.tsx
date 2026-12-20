import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  HeartPulse,
  PhoneCall,
  Scale,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { api } from '../api';
import { ErrorAlert, LoadingState } from '../components/Badges';
import type { FirstResponderProtocols, Incident } from '../types';

export const FirstResponderView: React.FC<{ refreshToken: number }> = ({ refreshToken }) => {
  const [protocols, setProtocols] = useState<FirstResponderProtocols | null>(null);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [checkedSteps, setCheckedSteps] = useState<string[]>([]);
  const [selectedIncId, setSelectedIncId] = useState<string>('');
  const [customLocation, setCustomLocation] = useState('');
  const [carriageway, setCarriageway] = useState('');
  const [customInjured, setCustomInjured] = useState('2');
  const [customHazards, setCustomHazards] = useState('No visible fire');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setLoading(true);
    Promise.all([api.getFirstResponderProtocols(), api.getIncidents({ sort: 'newest' })])
      .then(([p, list]) => {
        setProtocols(p);
        setIncidents(list.filter((i) => i.status !== 'CLOSED'));
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load guidance.'))
      .finally(() => setLoading(false));
  }, [refreshToken]);

  if (loading && !protocols) return <LoadingState label="Loading first responder guidance..." />;
  if (error) return <ErrorAlert message={error} />;
  if (!protocols) return null;

  const toggleStep = (id: string) => {
    setCheckedSteps((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const chosen = incidents.find((i) => String(i.id) === selectedIncId);
  const baseLocation = chosen
    ? `${chosen.location_name} (approx GPS: ${chosen.latitude.toFixed(4)}, ${chosen.longitude.toFixed(4)})`
    : customLocation || '[State exact street, landmark, or highway km marker]';
  const scriptLocation = carriageway.trim()
    ? `${baseLocation} — ${carriageway.trim()}`
    : baseLocation;
  const scriptInjured = chosen
    ? `${chosen.injured_count} injured (${chosen.critical_count} appearing critical)`
    : `${customInjured} person(s) appear injured`;
  const scriptHazards = chosen
    ? [
        chosen.trapped_victims && 'victims possibly trapped',
        chosen.fire_hazard && 'fire/fuel leak hazard',
        chosen.unconscious_reported && 'unconscious person reported',
        chosen.active_bleeding && 'severe bleeding visible',
      ]
        .filter(Boolean)
        .join(', ') || 'no fire or trapped victims observed'
    : customHazards;

  const callScript = `Hello, I am reporting a road traffic accident at ${scriptLocation}. There are ${scriptInjured}. Observed hazards: ${scriptHazards}. Please send an ambulance and traffic assistance. I am staying at a safe distance and my phone line is open for callbacks.`;

  const copyScript = () => {
    navigator.clipboard?.writeText(callScript);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const progress = Math.round(
    (checkedSteps.length / Math.max(1, protocols.scene_safety_checklist.length)) * 100
  );

  return (
    <div className="space-y-5">
      {/* Safety Disclaimer */}
      <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-950">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        <div>
          <strong>Educational Guidance Only — Not Medical Diagnosis:</strong> {protocols.disclaimer}
        </div>
      </div>

      {/* India Official Emergency Contacts */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {protocols.emergency_contacts_india.map((c) => (
          <div
            key={c.number}
            className={`rounded-xl border p-4 shadow-card ${
              c.priority === 'PRIMARY'
                ? 'border-red-300 bg-gradient-to-br from-navy-900 to-navy-800 text-white'
                : 'border-slate-200 bg-white text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                  c.priority === 'PRIMARY'
                    ? 'bg-red-600 text-white'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                <PhoneCall className="h-3 w-3" /> India Helpline
              </span>
              <span
                className={`font-mono text-2xl font-extrabold ${
                  c.priority === 'PRIMARY' ? 'text-red-400' : 'text-navy-900'
                }`}
              >
                {c.number}
              </span>
            </div>
            <h3 className="mt-2.5 text-sm font-bold">{c.name}</h3>
            <p
              className={`mt-1 text-xs leading-relaxed ${
                c.priority === 'PRIMARY' ? 'text-slate-300' : 'text-slate-600'
              }`}
            >
              {c.description}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Interactive Checklist */}
        <div className="xl:col-span-7 rounded-xl border border-slate-200 bg-white p-5 shadow-card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ClipboardCheck className="h-5 w-5 text-red-600" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Interactive Scene-Safety & Golden Hour Checklist
                </h2>
                <p className="text-[11px] text-slate-500">
                  Tap steps as you review or practice first-responder coordination
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-mono font-bold text-navy-900">{progress}%</span>
              {checkedSteps.length > 0 && (
                <button
                  onClick={() => setCheckedSteps([])}
                  className="text-[11px] font-medium text-slate-500 hover:text-red-600"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="space-y-2.5">
            {protocols.scene_safety_checklist.map((item) => {
              const done = checkedSteps.includes(item.id);
              return (
                <button
                  key={item.id}
                  onClick={() => toggleStep(item.id)}
                  className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-all ${
                    done
                      ? 'border-emerald-300 bg-emerald-50/70'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                      done
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-slate-300 bg-white text-slate-500'
                    }`}
                  >
                    {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : item.step}
                  </div>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-sm font-semibold ${
                          done ? 'text-emerald-900 line-through' : 'text-slate-900'
                        }`}
                      >
                        {item.title}
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                        {item.category}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600">{item.detail}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: 112 Call Script Builder + Good Samaritan */}
        <div className="xl:col-span-5 space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card space-y-4">
            <div className="flex items-center gap-2">
              <HeartPulse className="h-5 w-5 text-red-600" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">112 Emergency Call Script Helper</h2>
                <p className="text-[11px] text-slate-500">
                  Generate a concise, calm briefing for an operator
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Pre-fill from Demo Incident (Optional)
                </label>
                <select
                  value={selectedIncId}
                  onChange={(e) => setSelectedIncId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                >
                  <option value="">Custom manual entry</option>
                  {incidents.map((inc) => (
                    <option key={inc.id} value={inc.id}>
                      {inc.code} — {inc.location_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Carriageway / Direction of Travel (Optional)
                </label>
                <input
                  value={carriageway}
                  onChange={(e) => setCarriageway(e.target.value)}
                  placeholder="e.g., Northbound lane towards Guindy"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              {!selectedIncId && (
                <>
                  <div>
                    <label className="mb-1 block font-semibold text-slate-700">
                      Exact Location / Landmark
                    </label>
                    <input
                      value={customLocation}
                      onChange={(e) => setCustomLocation(e.target.value)}
                      placeholder="e.g., Pillar 42, OMR near Tidel Park"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Injured</label>
                      <input
                        value={customInjured}
                        onChange={(e) => setCustomInjured(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-semibold text-slate-700">Hazards</label>
                      <input
                        value={customHazards}
                        onChange={(e) => setCustomHazards(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-800">
              “{callScript}”
            </div>

            <button
              onClick={copyScript}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800"
            >
              {copied ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Copied to Clipboard
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" /> Copy 112 Call Script
                </>
              )}
            </button>
          </div>

          {/* Good Samaritan Note */}
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-5 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-blue-950">
              <Scale className="h-5 w-5 text-blue-700" />
              {protocols.good_samaritan_note.title}
            </div>
            <p className="text-xs leading-relaxed text-blue-900/90">
              {protocols.good_samaritan_note.summary}
            </p>
          </div>
        </div>
      </div>

      {/* DO / DON'T Guidance */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
        <h2 className="mb-3 text-sm font-bold text-slate-900">Bystander DOs &amp; DON&apos;Ts</h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {protocols.do_dont_guidance.map((pair, idx) => (
            <React.Fragment key={idx}>
              <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-xs text-emerald-950">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  <strong>DO:</strong> {pair.do}
                </span>
              </div>
              <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50/60 p-3 text-xs text-red-950">
                <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                <span>
                  <strong>DON&apos;T:</strong> {pair.dont}
                </span>
              </div>
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
};
