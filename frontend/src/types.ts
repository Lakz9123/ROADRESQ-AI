export type RoadType =
  | 'HIGHWAY'
  | 'EXPRESSWAY'
  | 'ARTERIAL'
  | 'FLYOVER'
  | 'URBAN_STREET'
  | 'RURAL';

export type SeverityReported = 'CRITICAL' | 'HIGH' | 'MODERATE' | 'LOW';
export type PriorityLevel = 'P1_CRITICAL' | 'P2_HIGH' | 'P3_MODERATE' | 'P4_LOW';
export type IncidentStatus =
  | 'REPORTED'
  | 'ASSESSED'
  | 'AMBULANCE_ASSIGNED'
  | 'HOSPITAL_SUGGESTED'
  | 'EN_ROUTE'
  | 'ON_SCENE'
  | 'TRANSPORTING'
  | 'CLOSED';

export type AmbulanceType = 'ALS' | 'BLS' | 'RESCUE';
export type AmbulanceStatus =
  | 'AVAILABLE'
  | 'ASSIGNED'
  | 'DISPATCHED'
  | 'ON_SCENE'
  | 'TRANSPORTING'
  | 'MAINTENANCE';

export type HospitalTier = 'LEVEL_1_TRAUMA' | 'LEVEL_2_TRAUMA' | 'EMERGENCY_CARE';
export type BloodBankStatus = 'ADEQUATE' | 'LOW' | 'CRITICAL';

export type ModuleId =
  | 'dashboard'
  | 'report'
  | 'incidents'
  | 'assessment'
  | 'ambulances'
  | 'hospitals'
  | 'map'
  | 'first-responder'
  | 'analytics'
  | 'about';

export interface PriorityFactor {
  rule_id: string;
  label: string;
  category: string;
  points: number;
  max_points: number;
  triggered: boolean;
  explanation: string;
}

export interface PriorityAssessmentRequest {
  severity_reported: SeverityReported;
  road_type: RoadType;
  injured_count: number;
  critical_count: number;
  trapped_victims: boolean;
  fire_hazard: boolean;
  unconscious_reported: boolean;
  active_bleeding: boolean;
  vulnerable_road_user: boolean;
  multi_vehicle: boolean;
}

export interface PriorityAssessmentResponse {
  score: number;
  level: PriorityLevel;
  level_label: string;
  golden_hour_target_min: number;
  recommended_unit_type: AmbulanceType;
  recommended_hospital_tier: HospitalTier;
  summary: string;
  factors: PriorityFactor[];
  disclaimer: string;
}

export interface Ambulance {
  id: number;
  code: string;
  callsign: string;
  unit_type: AmbulanceType;
  status: AmbulanceStatus;
  base_station: string;
  current_lat: number;
  current_lng: number;
  crew_lead: string;
  crew_size: number;
  equipment: string[];
  is_simulated: boolean;
  last_updated: string;
  active_incident_id: number | null;
  active_incident_code: string | null;
}

export interface AmbulanceRecommendation {
  ambulance: Ambulance;
  distance_km: number;
  eta_min: number;
  match_score: number;
  unit_match: boolean;
  reasons: string[];
}

export interface Hospital {
  id: number;
  code: string;
  name: string;
  tier: HospitalTier;
  address: string;
  latitude: number;
  longitude: number;
  total_beds: number;
  available_beds: number;
  icu_total: number;
  icu_available: number;
  er_bays_total: number;
  er_bays_available: number;
  ambulance_bays: number;
  trauma_surgeon_on_call: boolean;
  blood_bank_status: BloodBankStatus;
  specialties: string[];
  contact_simulated: string;
  is_simulated: boolean;
  last_updated: string;
  active_cases_count: number;
}

export interface HospitalSuggestion {
  hospital: Hospital;
  distance_km: number;
  eta_min: number;
  match_score: number;
  tier_match: boolean;
  reasons: string[];
}

export interface IncidentEvent {
  id: number;
  incident_id: number;
  incident_code?: string;
  event_type: string;
  title: string;
  detail: string;
  actor: string;
  created_at: string;
}

export interface Incident {
  id: number;
  code: string;
  title: string;
  location_name: string;
  road_type: RoadType;
  latitude: number;
  longitude: number;
  severity_reported: SeverityReported;
  vehicle_types: string[];
  injured_count: number;
  critical_count: number;
  trapped_victims: boolean;
  fire_hazard: boolean;
  unconscious_reported: boolean;
  active_bleeding: boolean;
  vulnerable_road_user: boolean;
  multi_vehicle: boolean;
  reporter_name: string;
  reporter_phone: string;
  description: string;
  status: IncidentStatus;
  priority_score: number | null;
  priority_level: PriorityLevel | null;
  priority_reasons: PriorityFactor[];
  recommended_unit_type: AmbulanceType | null;
  recommended_hospital_tier: HospitalTier | null;
  golden_hour_target_min: number;
  assigned_ambulance_id: number | null;
  suggested_hospital_id: number | null;
  response_eta_min: number | null;
  ambulance_distance_km: number | null;
  hospital_distance_km: number | null;
  hospital_eta_min: number | null;
  closure_notes: string | null;
  is_simulated: boolean;
  reported_at: string;
  updated_at: string;
  closed_at: string | null;
  assigned_ambulance: Ambulance | null;
  suggested_hospital: Hospital | null;
  events: IncidentEvent[];
}

export interface IncidentCreatePayload {
  title: string;
  location_name: string;
  road_type: RoadType;
  latitude: number;
  longitude: number;
  severity_reported: SeverityReported;
  vehicle_types: string[];
  injured_count: number;
  critical_count: number;
  trapped_victims: boolean;
  fire_hazard: boolean;
  unconscious_reported: boolean;
  active_bleeding: boolean;
  vulnerable_road_user: boolean;
  multi_vehicle: boolean;
  reporter_name: string;
  reporter_phone: string;
  description: string;
  auto_assess: boolean;
}

export interface AnalyticsSummary {
  kpis: {
    total_incidents: number;
    active_incidents: number;
    closed_incidents: number;
    p1_critical_active: number;
    p2_high_active: number;
    total_injured: number;
    active_injured: number;
    avg_eta_min: number;
    golden_hour_target_rate: number;
    ambulances_total: number;
    ambulances_available: number;
    ambulances_active: number;
    hospitals_total: number;
    available_beds: number;
    total_beds: number;
    icu_available: number;
    icu_total: number;
    er_available: number;
    er_total: number;
  };
  by_status: { status: string; label: string; count: number }[];
  by_priority: { level: string; label: string; count: number }[];
  by_road_type: {
    road_type: string;
    total: number;
    critical: number;
    high: number;
    moderate: number;
    low: number;
  }[];
  by_hour: { window: string; incidents: number }[];
  hospital_capacity: {
    name: string;
    code: string;
    tier: string;
    available_beds: number;
    occupied_beds: number;
    icu_available: number;
    icu_total: number;
    er_available: number;
    er_total: number;
    occupancy_pct: number;
  }[];
  ambulance_status: { status: string; label: string; count: number }[];
  ambulance_types: { type: string; count: number }[];
  is_simulated: boolean;
}

export interface DashboardOverview {
  summary: AnalyticsSummary;
  priority_queue: Incident[];
  recent_events: IncidentEvent[];
  is_simulated: boolean;
}

export interface MapRoute {
  id: string;
  kind: 'AMBULANCE_DISPATCH' | 'HOSPITAL_TRANSPORT';
  incident_id: number;
  incident_code: string;
  unit_code: string;
  eta_min: number | null;
  distance_km: number | null;
  positions: [number, number][];
}

export interface MapLayers {
  center: [number, number];
  incidents: Incident[];
  ambulances: Ambulance[];
  hospitals: Hospital[];
  routes: MapRoute[];
  is_simulated: boolean;
}

export interface FirstResponderProtocols {
  disclaimer: string;
  emergency_contacts_india: {
    number: string;
    name: string;
    description: string;
    priority: string;
  }[];
  scene_safety_checklist: {
    id: string;
    step: number;
    title: string;
    detail: string;
    category: string;
  }[];
  do_dont_guidance: {
    do: string;
    dont: string;
  }[];
  good_samaritan_note: {
    title: string;
    summary: string;
  };
}
