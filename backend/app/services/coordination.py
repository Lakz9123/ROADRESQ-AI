from __future__ import annotations

import json
from datetime import datetime, timezone

from sqlalchemy.orm import Session

from ..models import Ambulance, Hospital, Incident, IncidentEvent
from ..schemas import (
    AmbulanceOut,
    AmbulanceRecommendation,
    HospitalOut,
    HospitalSuggestion,
    IncidentOut,
    PriorityFactor,
)
from .geo import estimate_eta_minutes, haversine_km

TIER_RANK = {
    "LEVEL_1_TRAUMA": 3,
    "LEVEL_2_TRAUMA": 2,
    "EMERGENCY_CARE": 1,
}

BLOOD_BANK_BONUS = {
    "ADEQUATE": 10,
    "LOW": 3,
    "CRITICAL": -8,
}


def serialize_ambulance(amb: Ambulance, db: Session | None = None) -> AmbulanceOut:
    active_id = None
    active_code = None
    for inc in amb.assigned_incidents:
        if inc.status != "CLOSED":
            active_id = inc.id
            active_code = inc.code
            break
    return AmbulanceOut(
        id=amb.id,
        code=amb.code,
        callsign=amb.callsign,
        unit_type=amb.unit_type,  # type: ignore[arg-type]
        status=amb.status,  # type: ignore[arg-type]
        base_station=amb.base_station,
        current_lat=amb.current_lat,
        current_lng=amb.current_lng,
        crew_lead=amb.crew_lead,
        crew_size=amb.crew_size,
        equipment=json.loads(amb.equipment_json or "[]"),
        is_simulated=amb.is_simulated,
        last_updated=amb.last_updated,
        active_incident_id=active_id,
        active_incident_code=active_code,
    )


def serialize_hospital(hosp: Hospital) -> HospitalOut:
    active_cases = sum(1 for inc in hosp.suggested_incidents if inc.status != "CLOSED")
    return HospitalOut(
        id=hosp.id,
        code=hosp.code,
        name=hosp.name,
        tier=hosp.tier,  # type: ignore[arg-type]
        address=hosp.address,
        latitude=hosp.latitude,
        longitude=hosp.longitude,
        total_beds=hosp.total_beds,
        available_beds=hosp.available_beds,
        icu_total=hosp.icu_total,
        icu_available=hosp.icu_available,
        er_bays_total=hosp.er_bays_total,
        er_bays_available=hosp.er_bays_available,
        ambulance_bays=hosp.ambulance_bays,
        trauma_surgeon_on_call=hosp.trauma_surgeon_on_call,
        blood_bank_status=hosp.blood_bank_status,  # type: ignore[arg-type]
        specialties=json.loads(hosp.specialties_json or "[]"),
        contact_simulated=hosp.contact_simulated,
        is_simulated=hosp.is_simulated,
        last_updated=hosp.last_updated,
        active_cases_count=active_cases,
    )


def serialize_incident(inc: Incident) -> IncidentOut:
    raw_reasons = json.loads(inc.priority_reasons_json or "[]")
    reasons = [PriorityFactor(**item) for item in raw_reasons]
    return IncidentOut(
        id=inc.id,
        code=inc.code,
        title=inc.title,
        location_name=inc.location_name,
        road_type=inc.road_type,  # type: ignore[arg-type]
        latitude=inc.latitude,
        longitude=inc.longitude,
        severity_reported=inc.severity_reported,  # type: ignore[arg-type]
        vehicle_types=json.loads(inc.vehicle_types_json or "[]"),
        injured_count=inc.injured_count,
        critical_count=inc.critical_count,
        trapped_victims=inc.trapped_victims,
        fire_hazard=inc.fire_hazard,
        unconscious_reported=inc.unconscious_reported,
        active_bleeding=inc.active_bleeding,
        vulnerable_road_user=inc.vulnerable_road_user,
        multi_vehicle=inc.multi_vehicle,
        reporter_name=inc.reporter_name,
        reporter_phone=inc.reporter_phone,
        description=inc.description,
        status=inc.status,  # type: ignore[arg-type]
        priority_score=inc.priority_score,
        priority_level=inc.priority_level,  # type: ignore[arg-type]
        priority_reasons=reasons,
        recommended_unit_type=inc.recommended_unit_type,  # type: ignore[arg-type]
        recommended_hospital_tier=inc.recommended_hospital_tier,  # type: ignore[arg-type]
        golden_hour_target_min=inc.golden_hour_target_min,
        assigned_ambulance_id=inc.assigned_ambulance_id,
        suggested_hospital_id=inc.suggested_hospital_id,
        response_eta_min=inc.response_eta_min,
        ambulance_distance_km=inc.ambulance_distance_km,
        hospital_distance_km=inc.hospital_distance_km,
        hospital_eta_min=inc.hospital_eta_min,
        closure_notes=inc.closure_notes,
        is_simulated=inc.is_simulated,
        reported_at=inc.reported_at,
        updated_at=inc.updated_at,
        closed_at=inc.closed_at,
        assigned_ambulance=serialize_ambulance(inc.assigned_ambulance) if inc.assigned_ambulance else None,
        suggested_hospital=serialize_hospital(inc.suggested_hospital) if inc.suggested_hospital else None,
        events=list(inc.events),
    )


def log_event(
    db: Session,
    incident_id: int,
    event_type: str,
    title: str,
    detail: str = "",
    actor: str = "System",
) -> IncidentEvent:
    ev = IncidentEvent(
        incident_id=incident_id,
        event_type=event_type,
        title=title,
        detail=detail,
        actor=actor,
        created_at=datetime.now(timezone.utc),
    )
    db.add(ev)
    return ev


def recommend_ambulances(db: Session, incident: Incident) -> list[AmbulanceRecommendation]:
    units = db.query(Ambulance).all()
    preferred = incident.recommended_unit_type or ("ALS" if incident.priority_level in ("P1_CRITICAL", "P2_HIGH") else "BLS")

    recs: list[AmbulanceRecommendation] = []
    for unit in units:
        if unit.status != "AVAILABLE":
            continue
        dist = haversine_km(unit.current_lat, unit.current_lng, incident.latitude, incident.longitude)
        eta = estimate_eta_minutes(dist, unit.unit_type)
        unit_match = unit.unit_type == preferred

        # Composite score out of 100
        distance_score = max(0, 55 - int(dist * 3.8))
        type_score = 35 if unit_match else (22 if (unit.unit_type == "ALS" and preferred == "BLS") else 15 if (unit.unit_type == "RESCUE" and incident.trapped_victims) else 10)
        availability_bonus = 10
        match_score = min(100, distance_score + type_score + availability_bonus)

        reasons: list[str] = [f"{dist:.1f} km away (sim ETA ~{eta} min)"]
        if unit_match:
            reasons.append(f"Exact unit match ({unit.unit_type}) for incident profile")
        elif unit.unit_type == "ALS":
            reasons.append("ALS unit offers higher clinical capability")
        if incident.trapped_victims and unit.unit_type == "RESCUE":
            reasons.append("Equipped for extrication / trapped victims")

        recs.append(
            AmbulanceRecommendation(
                ambulance=serialize_ambulance(unit),
                distance_km=dist,
                eta_min=eta,
                match_score=match_score,
                unit_match=unit_match,
                reasons=reasons,
            )
        )

    recs.sort(key=lambda r: (-r.match_score, r.eta_min, r.distance_km))
    return recs


def recommend_hospitals(db: Session, incident: Incident) -> list[HospitalSuggestion]:
    hospitals = db.query(Hospital).all()
    preferred_tier = incident.recommended_hospital_tier or (
        "LEVEL_1_TRAUMA" if incident.priority_level in ("P1_CRITICAL", "P2_HIGH") else "LEVEL_2_TRAUMA"
    )
    preferred_rank = TIER_RANK.get(preferred_tier, 2)

    suggestions: list[HospitalSuggestion] = []
    for hosp in hospitals:
        dist = haversine_km(incident.latitude, incident.longitude, hosp.latitude, hosp.longitude)
        eta = estimate_eta_minutes(dist, "TRANSPORT")
        hosp_rank = TIER_RANK.get(hosp.tier, 1)
        tier_match = hosp_rank >= preferred_rank

        # Proximity (max 38)
        prox_score = max(0, 38 - int(dist * 2.5))
        # Trauma capability (max 28)
        cap_score = 28 if tier_match else 12
        # Bed / ICU / ER readiness (max 24)
        er_ratio = hosp.er_bays_available / max(1, hosp.er_bays_total)
        icu_ratio = hosp.icu_available / max(1, hosp.icu_total)
        cap_ready = 0
        if hosp.er_bays_available > 0:
            cap_ready += 10
        if er_ratio >= 0.25:
            cap_ready += 4
        if hosp.icu_available > 0:
            cap_ready += 6
        if icu_ratio >= 0.20:
            cap_ready += 4
        # Trauma surgeon + blood bank
        surgeon_bonus = 6 if hosp.trauma_surgeon_on_call else 0
        blood_bonus = BLOOD_BANK_BONUS.get(hosp.blood_bank_status, 0)

        match_score = max(5, min(100, prox_score + cap_score + cap_ready + surgeon_bonus + blood_bonus))

        reasons: list[str] = [f"{dist:.1f} km from scene (sim ETA ~{eta} min)"]
        if tier_match:
            reasons.append(f"Matches recommended {preferred_tier.replace('_', ' ').title()} capability")
        else:
            reasons.append(f"Lower tier ({hosp.tier.replace('_', ' ').title()}) than recommended")
        if hosp.er_bays_available > 0:
            reasons.append(f"{hosp.er_bays_available}/{hosp.er_bays_total} simulated ER bays open")
        else:
            reasons.append("0 simulated ER bays open — verify diversion status")
        if incident.priority_level in ("P1_CRITICAL", "P2_HIGH") and hosp.icu_available > 0:
            reasons.append(f"{hosp.icu_available} simulated ICU beds available")
        if hosp.trauma_surgeon_on_call:
            reasons.append("Simulated trauma surgeon on call")
        if hosp.blood_bank_status == "ADEQUATE":
            reasons.append("Blood bank flagged ADEQUATE (simulated)")
        elif hosp.blood_bank_status == "CRITICAL":
            reasons.append("Warning: Blood bank flagged CRITICAL (simulated)")

        suggestions.append(
            HospitalSuggestion(
                hospital=serialize_hospital(hosp),
                distance_km=dist,
                eta_min=eta,
                match_score=match_score,
                tier_match=tier_match,
                reasons=reasons,
            )
        )

    suggestions.sort(key=lambda s: (-s.match_score, s.eta_min, s.distance_km))
    return suggestions
