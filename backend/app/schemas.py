from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

RoadType = Literal["HIGHWAY", "EXPRESSWAY", "ARTERIAL", "FLYOVER", "URBAN_STREET", "RURAL"]
SeverityReported = Literal["CRITICAL", "HIGH", "MODERATE", "LOW"]
PriorityLevel = Literal["P1_CRITICAL", "P2_HIGH", "P3_MODERATE", "P4_LOW"]
IncidentStatus = Literal[
    "REPORTED",
    "ASSESSED",
    "AMBULANCE_ASSIGNED",
    "HOSPITAL_SUGGESTED",
    "EN_ROUTE",
    "ON_SCENE",
    "TRANSPORTING",
    "CLOSED",
]
AmbulanceType = Literal["ALS", "BLS", "RESCUE"]
AmbulanceStatus = Literal["AVAILABLE", "ASSIGNED", "DISPATCHED", "ON_SCENE", "TRANSPORTING", "MAINTENANCE"]
HospitalTier = Literal["LEVEL_1_TRAUMA", "LEVEL_2_TRAUMA", "EMERGENCY_CARE"]
BloodBankStatus = Literal["ADEQUATE", "LOW", "CRITICAL"]


class PriorityFactor(BaseModel):
    rule_id: str
    label: str
    category: str
    points: int
    max_points: int
    triggered: bool
    explanation: str


class PriorityAssessmentRequest(BaseModel):
    severity_reported: SeverityReported = "MODERATE"
    road_type: RoadType = "ARTERIAL"
    injured_count: int = Field(ge=0, le=200, default=1)
    critical_count: int = Field(ge=0, le=200, default=0)
    trapped_victims: bool = False
    fire_hazard: bool = False
    unconscious_reported: bool = False
    active_bleeding: bool = False
    vulnerable_road_user: bool = False
    multi_vehicle: bool = False

    @model_validator(mode="after")
    def validate_counts(self) -> "PriorityAssessmentRequest":
        if self.critical_count > self.injured_count:
            raise ValueError("critical_count cannot exceed injured_count")
        return self


class PriorityAssessmentResponse(BaseModel):
    score: int = Field(ge=0, le=100)
    level: PriorityLevel
    level_label: str
    golden_hour_target_min: int
    recommended_unit_type: AmbulanceType
    recommended_hospital_tier: HospitalTier
    summary: str
    factors: list[PriorityFactor]
    disclaimer: str


class AmbulanceBase(BaseModel):
    code: str = Field(min_length=3, max_length=32)
    callsign: str = Field(min_length=2, max_length=100)
    unit_type: AmbulanceType = "BLS"
    status: AmbulanceStatus = "AVAILABLE"
    base_station: str = Field(min_length=2, max_length=120)
    current_lat: float = Field(ge=-90, le=90)
    current_lng: float = Field(ge=-180, le=180)
    crew_lead: str = Field(min_length=2, max_length=100)
    crew_size: int = Field(ge=1, le=8, default=2)
    equipment: list[str] = Field(default_factory=list)


class AmbulanceCreate(AmbulanceBase):
    pass


class AmbulanceUpdate(BaseModel):
    status: AmbulanceStatus | None = None
    base_station: str | None = Field(default=None, min_length=2, max_length=120)
    current_lat: float | None = Field(default=None, ge=-90, le=90)
    current_lng: float | None = Field(default=None, ge=-180, le=180)
    crew_lead: str | None = Field(default=None, min_length=2, max_length=100)
    crew_size: int | None = Field(default=None, ge=1, le=8)
    equipment: list[str] | None = None


class AmbulanceOut(AmbulanceBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    is_simulated: bool
    last_updated: datetime
    active_incident_id: int | None = None
    active_incident_code: str | None = None


class AmbulanceRecommendation(BaseModel):
    ambulance: AmbulanceOut
    distance_km: float
    eta_min: int
    match_score: int
    unit_match: bool
    reasons: list[str]


class HospitalBase(BaseModel):
    code: str = Field(min_length=3, max_length=32)
    name: str = Field(min_length=3, max_length=160)
    tier: HospitalTier = "LEVEL_2_TRAUMA"
    address: str = Field(min_length=4, max_length=220)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    total_beds: int = Field(ge=1, le=5000)
    available_beds: int = Field(ge=0, le=5000)
    icu_total: int = Field(ge=0, le=1000)
    icu_available: int = Field(ge=0, le=1000)
    er_bays_total: int = Field(ge=1, le=200)
    er_bays_available: int = Field(ge=0, le=200)
    ambulance_bays: int = Field(ge=0, le=50, default=3)
    trauma_surgeon_on_call: bool = True
    blood_bank_status: BloodBankStatus = "ADEQUATE"
    specialties: list[str] = Field(default_factory=list)
    contact_simulated: str = Field(default="SIM-044-0000-0000", max_length=40)

    @model_validator(mode="after")
    def validate_capacities(self) -> "HospitalBase":
        if self.available_beds > self.total_beds:
            raise ValueError("available_beds cannot exceed total_beds")
        if self.icu_available > self.icu_total:
            raise ValueError("icu_available cannot exceed icu_total")
        if self.er_bays_available > self.er_bays_total:
            raise ValueError("er_bays_available cannot exceed er_bays_total")
        return self


class HospitalCreate(HospitalBase):
    pass


class HospitalUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=3, max_length=160)
    tier: HospitalTier | None = None
    total_beds: int | None = Field(default=None, ge=1, le=5000)
    available_beds: int | None = Field(default=None, ge=0, le=5000)
    icu_total: int | None = Field(default=None, ge=0, le=1000)
    icu_available: int | None = Field(default=None, ge=0, le=1000)
    er_bays_total: int | None = Field(default=None, ge=1, le=200)
    er_bays_available: int | None = Field(default=None, ge=0, le=200)
    trauma_surgeon_on_call: bool | None = None
    blood_bank_status: BloodBankStatus | None = None
    specialties: list[str] | None = None


class HospitalOut(HospitalBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    is_simulated: bool
    last_updated: datetime
    active_cases_count: int = 0


class HospitalSuggestion(BaseModel):
    hospital: HospitalOut
    distance_km: float
    eta_min: int
    match_score: int
    tier_match: bool
    reasons: list[str]


class IncidentEventOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    incident_id: int
    event_type: str
    title: str
    detail: str
    actor: str
    created_at: datetime


class IncidentCreate(BaseModel):
    title: str = Field(min_length=4, max_length=160)
    location_name: str = Field(min_length=4, max_length=200)
    road_type: RoadType = "ARTERIAL"
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    severity_reported: SeverityReported = "MODERATE"
    vehicle_types: list[str] = Field(default_factory=list)
    injured_count: int = Field(ge=0, le=200, default=1)
    critical_count: int = Field(ge=0, le=200, default=0)
    trapped_victims: bool = False
    fire_hazard: bool = False
    unconscious_reported: bool = False
    active_bleeding: bool = False
    vulnerable_road_user: bool = False
    multi_vehicle: bool = False
    reporter_name: str = Field(min_length=2, max_length=120)
    reporter_phone: str = Field(default="Not Provided", max_length=40)
    description: str = Field(default="", max_length=1500)
    auto_assess: bool = True

    @field_validator("title", "location_name", "reporter_name")
    @classmethod
    def strip_required(cls, v: str) -> str:
        s = v.strip()
        if not s:
            raise ValueError("Field cannot be blank")
        return s

    @model_validator(mode="after")
    def validate_counts(self) -> "IncidentCreate":
        if self.critical_count > self.injured_count:
            raise ValueError("critical_count cannot exceed injured_count")
        return self


class IncidentUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=4, max_length=160)
    location_name: str | None = Field(default=None, min_length=4, max_length=200)
    road_type: RoadType | None = None
    severity_reported: SeverityReported | None = None
    injured_count: int | None = Field(default=None, ge=0, le=200)
    critical_count: int | None = Field(default=None, ge=0, le=200)
    trapped_victims: bool | None = None
    fire_hazard: bool | None = None
    unconscious_reported: bool | None = None
    active_bleeding: bool | None = None
    vulnerable_road_user: bool | None = None
    multi_vehicle: bool | None = None
    description: str | None = Field(default=None, max_length=1500)


class AssignAmbulanceRequest(BaseModel):
    ambulance_id: int
    actor: str = "Dispatch Operator"


class SuggestHospitalRequest(BaseModel):
    hospital_id: int
    actor: str = "Coordination Desk"


class StatusUpdateRequest(BaseModel):
    status: IncidentStatus
    note: str = Field(default="", max_length=500)
    actor: str = "Command Operator"


class CloseIncidentRequest(BaseModel):
    closure_notes: str = Field(min_length=4, max_length=1000)
    actor: str = "Command Supervisor"


class AddNoteRequest(BaseModel):
    title: str = Field(default="Operator Note", min_length=2, max_length=120)
    detail: str = Field(min_length=2, max_length=1000)
    actor: str = "Command Operator"


class IncidentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    title: str
    location_name: str
    road_type: RoadType
    latitude: float
    longitude: float
    severity_reported: SeverityReported
    vehicle_types: list[str]
    injured_count: int
    critical_count: int
    trapped_victims: bool
    fire_hazard: bool
    unconscious_reported: bool
    active_bleeding: bool
    vulnerable_road_user: bool
    multi_vehicle: bool
    reporter_name: str
    reporter_phone: str
    description: str
    status: IncidentStatus
    priority_score: int | None
    priority_level: PriorityLevel | None
    priority_reasons: list[PriorityFactor]
    recommended_unit_type: AmbulanceType | None
    recommended_hospital_tier: HospitalTier | None
    golden_hour_target_min: int
    assigned_ambulance_id: int | None
    suggested_hospital_id: int | None
    response_eta_min: int | None
    ambulance_distance_km: float | None
    hospital_distance_km: float | None
    hospital_eta_min: int | None
    closure_notes: str | None
    is_simulated: bool
    reported_at: datetime
    updated_at: datetime
    closed_at: datetime | None
    assigned_ambulance: AmbulanceOut | None = None
    suggested_hospital: HospitalOut | None = None
    events: list[IncidentEventOut] = Field(default_factory=list)
