import type {
  AmbulanceStatus,
  BloodBankStatus,
  HospitalTier,
  IncidentStatus,
  PriorityLevel,
  RoadType,
} from './types';

export const PRIORITY_META: Record<
  PriorityLevel | 'UNASSESSED',
  { label: string; short: string; badge: string; dot: string; color: string }
> = {
  P1_CRITICAL: {
    label: 'P1 · Critical',
    short: 'P1 Critical',
    badge: 'bg-red-50 text-red-700 border-red-200',
    dot: 'bg-red-600',
    color: '#DC2626',
  },
  P2_HIGH: {
    label: 'P2 · High',
    short: 'P2 High',
    badge: 'bg-orange-50 text-orange-700 border-orange-200',
    dot: 'bg-orange-500',
    color: '#EA580C',
  },
  P3_MODERATE: {
    label: 'P3 · Moderate',
    short: 'P3 Moderate',
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
    dot: 'bg-amber-500',
    color: '#D97706',
  },
  P4_LOW: {
    label: 'P4 · Low',
    short: 'P4 Low',
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dot: 'bg-emerald-500',
    color: '#059669',
  },
  UNASSESSED: {
    label: 'Unassessed',
    short: 'Pending',
    badge: 'bg-slate-100 text-slate-600 border-slate-200',
    dot: 'bg-slate-400',
    color: '#64748B',
  },
};

export const STATUS_META: Record<IncidentStatus, { label: string; badge: string; stepIndex: number }> = {
  REPORTED: { label: 'Reported', badge: 'bg-slate-100 text-slate-700 border-slate-200', stepIndex: 0 },
  ASSESSED: { label: 'Assessed', badge: 'bg-violet-50 text-violet-700 border-violet-200', stepIndex: 1 },
  AMBULANCE_ASSIGNED: {
    label: 'Ambulance Assigned',
    badge: 'bg-blue-50 text-blue-700 border-blue-200',
    stepIndex: 2,
  },
  HOSPITAL_SUGGESTED: {
    label: 'Hospital Suggested',
    badge: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    stepIndex: 3,
  },
  EN_ROUTE: { label: 'En Route', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200', stepIndex: 4 },
  ON_SCENE: { label: 'On Scene', badge: 'bg-orange-50 text-orange-700 border-orange-200', stepIndex: 4 },
  TRANSPORTING: {
    label: 'Transporting',
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
    stepIndex: 4,
  },
  CLOSED: { label: 'Closed', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', stepIndex: 5 },
};

export const AMBULANCE_STATUS_META: Record<AmbulanceStatus, { label: string; badge: string; color: string }> = {
  AVAILABLE: { label: 'Available', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', color: '#059669' },
  ASSIGNED: { label: 'Assigned', badge: 'bg-cyan-50 text-cyan-700 border-cyan-200', color: '#0891B2' },
  DISPATCHED: { label: 'Dispatched', badge: 'bg-blue-50 text-blue-700 border-blue-200', color: '#2563EB' },
  ON_SCENE: { label: 'On Scene', badge: 'bg-orange-50 text-orange-700 border-orange-200', color: '#EA580C' },
  TRANSPORTING: { label: 'Transporting', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200', color: '#4F46E5' },
  MAINTENANCE: { label: 'Maintenance', badge: 'bg-slate-100 text-slate-600 border-slate-300', color: '#64748B' },
};

export const TIER_LABELS: Record<HospitalTier, string> = {
  LEVEL_1_TRAUMA: 'Level-1 Trauma Centre',
  LEVEL_2_TRAUMA: 'Level-2 Trauma Centre',
  EMERGENCY_CARE: 'Emergency Care Unit',
};

export const BLOOD_BANK_META: Record<BloodBankStatus, { label: string; badge: string }> = {
  ADEQUATE: { label: 'Adequate', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  LOW: { label: 'Low Stock', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
  CRITICAL: { label: 'Critical', badge: 'bg-red-50 text-red-700 border-red-200' },
};

export const ROAD_TYPE_LABELS: Record<RoadType, string> = {
  EXPRESSWAY: 'Expressway',
  HIGHWAY: 'Highway',
  FLYOVER: 'Flyover / Ramp',
  ARTERIAL: 'Urban Arterial',
  URBAN_STREET: 'Urban Street',
  RURAL: 'Rural Road',
};

export const WORKFLOW_STEPS = [
  'Reported',
  'Assessed',
  'Ambulance',
  'Hospital',
  'Tracking',
  'Closed',
];

export function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const CHENNAI_PRESETS = [
  { label: 'IIT Madras Main Gate', lat: 12.9916, lng: 80.2337, road_type: 'ARTERIAL' as RoadType },
  { label: 'Kathipara Flyover, Guindy', lat: 13.0074, lng: 80.2016, road_type: 'FLYOVER' as RoadType },
  { label: 'OMR Tidel Park Signal', lat: 12.9896, lng: 80.2481, road_type: 'EXPRESSWAY' as RoadType },
  { label: 'Madhya Kailash Junction', lat: 13.0062, lng: 80.2421, road_type: 'ARTERIAL' as RoadType },
  { label: 'ECR Thiruvanmiyur Stretch', lat: 12.9765, lng: 80.2621, road_type: 'HIGHWAY' as RoadType },
  { label: 'GST Rd Chromepet Approach', lat: 12.9516, lng: 80.1462, road_type: 'HIGHWAY' as RoadType },
];
