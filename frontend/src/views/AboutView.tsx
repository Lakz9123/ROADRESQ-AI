import React from 'react';
import {
  Activity,
  Award,
  BrainCircuit,
  Code2,
  Database,
  HeartPulse,
  PhoneCall,
  ShieldAlert,
} from 'lucide-react';
import { SimulationBanner } from '../components/Badges';

const WORKFLOW = [
  { step: '01', title: 'Accident Reported', desc: 'Validated crash report with map coordinates, casualties & hazard flags.' },
  { step: '02', title: 'Incident Assessment', desc: 'Explainable rule-based scoring assigns P1–P4 priority and target window.' },
  { step: '03', title: 'Ambulance Assignment', desc: 'Haversine + unit-type matching ranks available simulated ALS/BLS/Rescue units.' },
  { step: '04', title: 'Hospital Suggestion', desc: 'Capability, simulated ICU/ER beds, blood bank & ETA suggest best-fit facility.' },
  { step: '05', title: 'Response Tracking', desc: 'Live status transitions: En Route → On Scene → Transporting with audit trail.' },
  { step: '06', title: 'Incident Closure', desc: 'Closure summary logged in SQLite; simulated unit released back to AVAILABLE.' },
];

const TECH_STACK = [
  { name: 'React + TypeScript + Vite', role: 'Modular SPA frontend & typed API client' },
  { name: 'Tailwind CSS', role: 'Emergency command-centre design system' },
  { name: 'Python FastAPI', role: 'REST API, Pydantic validation & rule engines' },
  { name: 'SQLite + SQLAlchemy', role: 'Persistent relational storage & audit timeline' },
  { name: 'Leaflet + OpenStreetMap', role: 'Interactive pins, routes & location picker' },
  { name: 'Recharts', role: 'Real-time operational charts & factor breakdowns' },
];

export const AboutView: React.FC = () => (
  <div className="space-y-5">
    <SimulationBanner />

    {/* Hero */}
    <div className="rounded-2xl bg-gradient-to-br from-navy-900 via-navy-850 to-navy-800 p-6 text-white shadow-card sm:p-8">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-[11px] font-bold uppercase tracking-wider">
          <Award className="h-3.5 w-3.5" /> IIT Madras CoERS Road Safety Hackathon
        </span>
        <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-slate-200">
          Theme 3: Emergency Care that Saves Crash Victims
        </span>
      </div>
      <h2 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl">
        ROADRESQ AI — Golden Hour Emergency Coordination
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">
        A full-stack command-centre prototype designed to demonstrate how structured crash
        reporting, explainable incident prioritization, geospatial resource matching, hospital
        readiness awareness, and bystander guidance can streamline post-crash emergency care
        coordination during the critical Golden Hour.
      </p>
    </div>

    {/* Core Workflow */}
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
      <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
        <Activity className="h-4 w-4 text-red-600" /> End-to-End Coordination Workflow
      </h3>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {WORKFLOW.map((w) => (
          <div key={w.step} className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <span className="font-mono text-xs font-extrabold text-red-600">{w.step}</span>
            <h4 className="mt-1 text-sm font-bold text-slate-900">{w.title}</h4>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">{w.desc}</p>
          </div>
        ))}
      </div>
    </div>

    <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
      {/* Architecture & Tech Stack */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <Code2 className="h-4 w-4 text-blue-600" /> Technical Architecture
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {TECH_STACK.map((t) => (
            <div key={t.name} className="rounded-lg border border-slate-200 p-3">
              <div className="text-xs font-bold text-slate-900">{t.name}</div>
              <div className="mt-0.5 text-[11px] text-slate-500">{t.role}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Explainability & Ethics */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-card space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
          <BrainCircuit className="h-4 w-4 text-violet-600" /> Explainability, Safety &amp; Honesty
        </h3>
        <div className="space-y-2.5 text-xs leading-relaxed text-slate-600">
          <div className="flex items-start gap-2.5 rounded-lg bg-slate-50 p-3">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <p>
              <strong>Fictional Simulation Data:</strong> All ambulances, hospitals, capacity counts,
              coordinates, caller details, and ETAs are explicitly labelled fictional demo records
              stored locally in SQLite.
            </p>
          </div>
          <div className="flex items-start gap-2.5 rounded-lg bg-slate-50 p-3">
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
            <p>
              <strong>No Unverified Medical Claims:</strong> The priority engine uses transparent,
              deterministic weighted rules (0–100) for operator review — never claiming clinical
              diagnosis, real hospital integration, or live ambulance dispatch.
            </p>
          </div>
          <div className="flex items-start gap-2.5 rounded-lg bg-red-50 p-3 text-red-900">
            <PhoneCall className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <p>
              <strong>Official India Helplines:</strong> Always contact <strong>112</strong>{' '}
              (ERSS), <strong>108</strong> (Ambulance), <strong>1033</strong> (NHAI Highway
              Helpline), or <strong>1073</strong> (Road Accident Emergency Service) during real
              emergencies.
            </p>
          </div>
        </div>
      </div>
    </div>

    <div className="rounded-xl border border-slate-200 bg-white p-4 text-center text-xs text-slate-500 shadow-card">
      <HeartPulse className="mx-auto mb-1.5 h-5 w-5 text-red-500" />
      Built as a working full-stack demonstration prototype for the{' '}
      <strong className="text-slate-700">IIT Madras CoERS Road Safety Hackathon</strong> · Theme 3.
    </div>
  </div>
);
