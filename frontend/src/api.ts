import type {
  Ambulance,
  AmbulanceRecommendation,
  AmbulanceStatus,
  AnalyticsSummary,
  BloodBankStatus,
  DashboardOverview,
  FirstResponderProtocols,
  Hospital,
  HospitalSuggestion,
  HospitalTier,
  Incident,
  IncidentCreatePayload,
  IncidentStatus,
  MapLayers,
  PriorityAssessmentRequest,
  PriorityAssessmentResponse,
} from './types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || '';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errData = await res.json();
      if (typeof errData.detail === 'string') {
        message = errData.detail;
      } else if (Array.isArray(errData.detail) && errData.detail.length > 0) {
        message = errData.detail
          .map((d: { msg?: string; loc?: string[] }) => `${d.loc?.slice(-1)[0] || 'field'}: ${d.msg}`)
          .join('; ');
      }
    } catch {
      // keep default status text
    }
    throw new Error(message);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

export const api = {
  health: () => request<{ status: string; simulation_mode: boolean }>('/api/health'),

  getDashboardOverview: () => request<DashboardOverview>('/api/dashboard/overview'),

  getIncidents: (params?: {
    search?: string;
    status?: string;
    priority?: string;
    road_type?: string;
    sort?: string;
  }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.status && params.status !== 'ALL') qs.set('status', params.status);
    if (params?.priority && params.priority !== 'ALL') qs.set('priority', params.priority);
    if (params?.road_type && params.road_type !== 'ALL') qs.set('road_type', params.road_type);
    if (params?.sort) qs.set('sort', params.sort);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<Incident[]>(`/api/incidents${suffix}`);
  },

  getIncident: (id: number) => request<Incident>(`/api/incidents/${id}`),

  createIncident: (payload: IncidentCreatePayload) =>
    request<Incident>('/api/incidents', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteIncident: (id: number) =>
    request<void>(`/api/incidents/${id}`, {
      method: 'DELETE',
    }),

  assessIncident: (id: number) =>
    request<Incident>(`/api/incidents/${id}/assess`, {
      method: 'POST',
    }),

  getAmbulanceRecommendations: (incidentId: number) =>
    request<AmbulanceRecommendation[]>(`/api/incidents/${incidentId}/ambulance-recommendations`),

  assignAmbulance: (incidentId: number, ambulanceId: number, actor = 'Dispatch Operator') =>
    request<Incident>(`/api/incidents/${incidentId}/assign-ambulance`, {
      method: 'POST',
      body: JSON.stringify({ ambulance_id: ambulanceId, actor }),
    }),

  getHospitalSuggestions: (incidentId: number) =>
    request<HospitalSuggestion[]>(`/api/incidents/${incidentId}/hospital-suggestions`),

  suggestHospital: (incidentId: number, hospitalId: number, actor = 'Coordination Desk') =>
    request<Incident>(`/api/incidents/${incidentId}/suggest-hospital`, {
      method: 'POST',
      body: JSON.stringify({ hospital_id: hospitalId, actor }),
    }),

  updateIncidentStatus: (
    incidentId: number,
    status: IncidentStatus,
    note = '',
    actor = 'Command Operator'
  ) =>
    request<Incident>(`/api/incidents/${incidentId}/status`, {
      method: 'POST',
      body: JSON.stringify({ status, note, actor }),
    }),

  closeIncident: (incidentId: number, closure_notes: string, actor = 'Command Supervisor') =>
    request<Incident>(`/api/incidents/${incidentId}/close`, {
      method: 'POST',
      body: JSON.stringify({ closure_notes, actor }),
    }),

  addIncidentNote: (incidentId: number, title: string, detail: string, actor = 'Command Operator') =>
    request<Incident>(`/api/incidents/${incidentId}/notes`, {
      method: 'POST',
      body: JSON.stringify({ title, detail, actor }),
    }),

  evaluatePriority: (payload: PriorityAssessmentRequest) =>
    request<PriorityAssessmentResponse>('/api/assessment/evaluate', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAmbulances: (params?: { status?: string; unit_type?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.status && params.status !== 'ALL') qs.set('status', params.status);
    if (params?.unit_type && params.unit_type !== 'ALL') qs.set('unit_type', params.unit_type);
    if (params?.search) qs.set('search', params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<Ambulance[]>(`/api/ambulances${suffix}`);
  },

  createAmbulance: (payload: {
    code: string;
    callsign: string;
    unit_type: 'ALS' | 'BLS' | 'RESCUE';
    status: AmbulanceStatus;
    base_station: string;
    current_lat: number;
    current_lng: number;
    crew_lead: string;
    crew_size: number;
    equipment: string[];
  }) =>
    request<Ambulance>('/api/ambulances', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAmbulance: (id: number, payload: { status?: AmbulanceStatus; base_station?: string }) =>
    request<Ambulance>(`/api/ambulances/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getHospitals: (params?: { tier?: string; blood_bank?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.tier && params.tier !== 'ALL') qs.set('tier', params.tier);
    if (params?.blood_bank && params.blood_bank !== 'ALL') qs.set('blood_bank', params.blood_bank);
    if (params?.search) qs.set('search', params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<Hospital[]>(`/api/hospitals${suffix}`);
  },

  createHospital: (payload: {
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
  }) =>
    request<Hospital>('/api/hospitals', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateHospital: (
    id: number,
    payload: Partial<{
      available_beds: number;
      total_beds: number;
      icu_available: number;
      icu_total: number;
      er_bays_available: number;
      er_bays_total: number;
      trauma_surgeon_on_call: boolean;
      blood_bank_status: BloodBankStatus;
    }>
  ) =>
    request<Hospital>(`/api/hospitals/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getMapLayers: (includeClosed = false) =>
    request<MapLayers>(`/api/map/layers?include_closed=${includeClosed ? 'true' : 'false'}`),

  getAnalyticsSummary: () => request<AnalyticsSummary>('/api/analytics/summary'),

  exportCsvUrl: () => `${API_BASE}/api/analytics/export-csv`,

  getFirstResponderProtocols: () =>
    request<FirstResponderProtocols>('/api/first-responder/protocols'),
};
