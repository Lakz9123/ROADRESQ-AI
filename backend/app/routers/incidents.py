from __future__ import annotations

import json
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Ambulance, Hospital, Incident
from ..schemas import (
    AddNoteRequest,
    AmbulanceRecommendation,
    AssignAmbulanceRequest,
    CloseIncidentRequest,
    HospitalSuggestion,
    IncidentCreate,
    IncidentOut,
    IncidentUpdate,
    PriorityAssessmentRequest,
    StatusUpdateRequest,
    SuggestHospitalRequest,
)
from ..services.coordination import (
    log_event,
    recommend_ambulances,
    recommend_hospitals,
    serialize_incident,
)
from ..services.geo import estimate_eta_minutes, haversine_km
from ..services.priority_engine import evaluate_priority

router = APIRouter(prefix="/api/incidents", tags=["Incidents"])

AMB_STATUS_MAP = {
    "AMBULANCE_ASSIGNED": "ASSIGNED",
    "EN_ROUTE": "DISPATCHED",
    "ON_SCENE": "ON_SCENE",
    "TRANSPORTING": "TRANSPORTING",
    "CLOSED": "AVAILABLE",
}

ALLOWED_STATUS_TRANSITIONS: dict[str, set[str]] = {
    "REPORTED": {"ASSESSED", "AMBULANCE_ASSIGNED", "HOSPITAL_SUGGESTED", "EN_ROUTE", "CLOSED"},
    "ASSESSED": {"AMBULANCE_ASSIGNED", "HOSPITAL_SUGGESTED", "EN_ROUTE", "CLOSED"},
    "AMBULANCE_ASSIGNED": {"HOSPITAL_SUGGESTED", "EN_ROUTE", "ON_SCENE", "CLOSED"},
    "HOSPITAL_SUGGESTED": {"EN_ROUTE", "ON_SCENE", "CLOSED"},
    "EN_ROUTE": {"ON_SCENE", "TRANSPORTING", "CLOSED"},
    "ON_SCENE": {"TRANSPORTING", "CLOSED"},
    "TRANSPORTING": {"CLOSED"},
    "CLOSED": set(),
}


def _next_incident_code(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    existing = db.query(Incident.code).all()
    max_num = 0
    prefix = f"INC-{year}-"
    for (code,) in existing:
        if code.startswith(prefix):
            try:
                num = int(code.replace(prefix, ""))
                if num > max_num:
                    max_num = num
            except ValueError:
                continue
    return f"{prefix}{max_num + 1:03d}"


def _get_incident_or_404(db: Session, incident_id: int) -> Incident:
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail=f"Incident #{incident_id} not found.")
    return inc


@router.get("", response_model=list[IncidentOut])
def list_incidents(
    search: str | None = Query(default=None, description="Search by code, title, location, or reporter"),
    status_filter: str | None = Query(default=None, alias="status"),
    priority: str | None = Query(default=None),
    road_type: str | None = Query(default=None),
    sort: str = Query(default="newest", pattern="^(newest|priority|oldest|injured)$"),
    db: Session = Depends(get_db),
) -> list[IncidentOut]:
    query = db.query(Incident)
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        query = query.filter(
            or_(
                Incident.code.ilike(pattern),
                Incident.title.ilike(pattern),
                Incident.location_name.ilike(pattern),
                Incident.reporter_name.ilike(pattern),
                Incident.description.ilike(pattern),
            )
        )
    if status_filter and status_filter != "ALL":
        query = query.filter(Incident.status == status_filter)
    if priority and priority != "ALL":
        if priority == "UNASSESSED":
            query = query.filter(Incident.priority_level.is_(None))
        else:
            query = query.filter(Incident.priority_level == priority)
    if road_type and road_type != "ALL":
        query = query.filter(Incident.road_type == road_type)

    if sort == "priority":
        query = query.order_by(Incident.priority_score.desc().nullslast(), Incident.reported_at.desc())
    elif sort == "oldest":
        query = query.order_by(Incident.reported_at.asc())
    elif sort == "injured":
        query = query.order_by(Incident.injured_count.desc(), Incident.reported_at.desc())
    else:
        query = query.order_by(Incident.reported_at.desc())

    return [serialize_incident(inc) for inc in query.all()]


@router.post("", response_model=IncidentOut, status_code=status.HTTP_201_CREATED)
def create_incident(payload: IncidentCreate, db: Session = Depends(get_db)) -> IncidentOut:
    now = datetime.now(timezone.utc)
    inc = Incident(
        code=_next_incident_code(db),
        title=payload.title,
        location_name=payload.location_name,
        road_type=payload.road_type,
        latitude=payload.latitude,
        longitude=payload.longitude,
        severity_reported=payload.severity_reported,
        vehicle_types_json=json.dumps(payload.vehicle_types),
        injured_count=payload.injured_count,
        critical_count=payload.critical_count,
        trapped_victims=payload.trapped_victims,
        fire_hazard=payload.fire_hazard,
        unconscious_reported=payload.unconscious_reported,
        active_bleeding=payload.active_bleeding,
        vulnerable_road_user=payload.vulnerable_road_user,
        multi_vehicle=payload.multi_vehicle,
        reporter_name=payload.reporter_name,
        reporter_phone=payload.reporter_phone.strip() or "Not Provided",
        description=payload.description.strip(),
        status="REPORTED",
        is_simulated=True,
        reported_at=now,
        updated_at=now,
    )
    db.add(inc)
    db.flush()

    log_event(
        db,
        inc.id,
        "REPORTED",
        "Incident Reported (Simulated Entry)",
        f"Logged by {inc.reporter_name} at {inc.location_name} ({inc.injured_count} injured, {inc.critical_count} critical).",
        actor=inc.reporter_name,
    )

    if payload.auto_assess:
        assessment = evaluate_priority(
            PriorityAssessmentRequest(
                severity_reported=inc.severity_reported,  # type: ignore[arg-type]
                road_type=inc.road_type,  # type: ignore[arg-type]
                injured_count=inc.injured_count,
                critical_count=inc.critical_count,
                trapped_victims=inc.trapped_victims,
                fire_hazard=inc.fire_hazard,
                unconscious_reported=inc.unconscious_reported,
                active_bleeding=inc.active_bleeding,
                vulnerable_road_user=inc.vulnerable_road_user,
                multi_vehicle=inc.multi_vehicle,
            )
        )
        inc.priority_score = assessment.score
        inc.priority_level = assessment.level
        inc.priority_reasons_json = json.dumps([f.model_dump() for f in assessment.factors])
        inc.recommended_unit_type = assessment.recommended_unit_type
        inc.recommended_hospital_tier = assessment.recommended_hospital_tier
        inc.golden_hour_target_min = assessment.golden_hour_target_min
        inc.status = "ASSESSED"
        log_event(
            db,
            inc.id,
            "ASSESSED",
            f"Auto-Assessed: {assessment.level_label}",
            f"Score {assessment.score}/100. Recommended {assessment.recommended_unit_type} unit & {assessment.recommended_hospital_tier.replace('_', ' ').title()}.",
            actor="ROADRESQ Priority Engine",
        )

    db.commit()
    db.refresh(inc)
    return serialize_incident(inc)


@router.get("/{incident_id}", response_model=IncidentOut)
def get_incident(incident_id: int, db: Session = Depends(get_db)) -> IncidentOut:
    return serialize_incident(_get_incident_or_404(db, incident_id))


@router.patch("/{incident_id}", response_model=IncidentOut)
def update_incident(incident_id: int, payload: IncidentUpdate, db: Session = Depends(get_db)) -> IncidentOut:
    inc = _get_incident_or_404(db, incident_id)
    updates = payload.model_dump(exclude_unset=True)
    new_injured = updates.get("injured_count", inc.injured_count)
    new_critical = updates.get("critical_count", inc.critical_count)
    if new_critical > new_injured:
        raise HTTPException(status_code=400, detail="critical_count cannot exceed injured_count.")
    for key, value in updates.items():
        setattr(inc, key, value)
    inc.updated_at = datetime.now(timezone.utc)
    log_event(db, inc.id, "UPDATED", "Incident Details Updated", f"Modified fields: {', '.join(updates.keys())}.", actor="Command Operator")
    db.commit()
    db.refresh(inc)
    return serialize_incident(inc)


@router.delete("/{incident_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_incident(incident_id: int, db: Session = Depends(get_db)) -> None:
    inc = _get_incident_or_404(db, incident_id)
    if inc.assigned_ambulance and inc.status != "CLOSED":
        inc.assigned_ambulance.status = "AVAILABLE"
        inc.assigned_ambulance.last_updated = datetime.now(timezone.utc)
    db.delete(inc)
    db.commit()


@router.post("/{incident_id}/assess", response_model=IncidentOut)
def assess_incident(incident_id: int, db: Session = Depends(get_db)) -> IncidentOut:
    inc = _get_incident_or_404(db, incident_id)
    assessment = evaluate_priority(
        PriorityAssessmentRequest(
            severity_reported=inc.severity_reported,  # type: ignore[arg-type]
            road_type=inc.road_type,  # type: ignore[arg-type]
            injured_count=inc.injured_count,
            critical_count=inc.critical_count,
            trapped_victims=inc.trapped_victims,
            fire_hazard=inc.fire_hazard,
            unconscious_reported=inc.unconscious_reported,
            active_bleeding=inc.active_bleeding,
            vulnerable_road_user=inc.vulnerable_road_user,
            multi_vehicle=inc.multi_vehicle,
        )
    )
    inc.priority_score = assessment.score
    inc.priority_level = assessment.level
    inc.priority_reasons_json = json.dumps([f.model_dump() for f in assessment.factors])
    inc.recommended_unit_type = assessment.recommended_unit_type
    inc.recommended_hospital_tier = assessment.recommended_hospital_tier
    inc.golden_hour_target_min = assessment.golden_hour_target_min
    if inc.status == "REPORTED":
        inc.status = "ASSESSED"
    inc.updated_at = datetime.now(timezone.utc)
    log_event(
        db,
        inc.id,
        "ASSESSED",
        f"Priority Assessed: {assessment.level_label}",
        f"Score {assessment.score}/100. Recommended {assessment.recommended_unit_type} unit & {assessment.recommended_hospital_tier.replace('_', ' ').title()}.",
        actor="ROADRESQ Priority Engine",
    )
    db.commit()
    db.refresh(inc)
    return serialize_incident(inc)


@router.get("/{incident_id}/ambulance-recommendations", response_model=list[AmbulanceRecommendation])
def get_ambulance_recommendations(incident_id: int, db: Session = Depends(get_db)) -> list[AmbulanceRecommendation]:
    inc = _get_incident_or_404(db, incident_id)
    return recommend_ambulances(db, inc)


@router.post("/{incident_id}/assign-ambulance", response_model=IncidentOut)
def assign_ambulance(
    incident_id: int, payload: AssignAmbulanceRequest, db: Session = Depends(get_db)
) -> IncidentOut:
    inc = _get_incident_or_404(db, incident_id)
    if inc.status == "CLOSED":
        raise HTTPException(status_code=400, detail="Cannot assign an ambulance to a closed incident.")

    amb = db.query(Ambulance).filter(Ambulance.id == payload.ambulance_id).first()
    if not amb:
        raise HTTPException(status_code=404, detail=f"Ambulance #{payload.ambulance_id} not found.")

    if inc.assigned_ambulance_id == amb.id:
        raise HTTPException(
            status_code=409,
            detail=f"Ambulance {amb.code} is already assigned to {inc.code}.",
        )

    if amb.status != "AVAILABLE":
        raise HTTPException(
            status_code=409,
            detail=f"Ambulance {amb.code} is currently {amb.status} and not available for assignment.",
        )

    # Extra integrity guard: ensure ambulance is not actively linked to another open incident
    conflicting_inc = (
        db.query(Incident)
        .filter(
            Incident.assigned_ambulance_id == amb.id,
            Incident.status != "CLOSED",
            Incident.id != inc.id,
        )
        .first()
    )
    if conflicting_inc:
        raise HTTPException(
            status_code=409,
            detail=f"Ambulance {amb.code} is actively linked to open incident {conflicting_inc.code}.",
        )

    now = datetime.now(timezone.utc)
    previous_amb = inc.assigned_ambulance
    is_reassignment = previous_amb is not None and previous_amb.id != amb.id

    # Release previously assigned ambulance if reassigning
    if is_reassignment and previous_amb is not None:
        previous_amb.status = "AVAILABLE"
        previous_amb.last_updated = now

    dist = haversine_km(amb.current_lat, amb.current_lng, inc.latitude, inc.longitude)
    eta = estimate_eta_minutes(dist, amb.unit_type)

    inc.assigned_ambulance_id = amb.id
    inc.ambulance_distance_km = dist
    inc.response_eta_min = eta

    if inc.status in ("REPORTED", "ASSESSED"):
        inc.status = "AMBULANCE_ASSIGNED"
    inc.updated_at = now

    amb.status = AMB_STATUS_MAP.get(inc.status, "ASSIGNED")
    amb.last_updated = now

    if is_reassignment and previous_amb is not None:
        log_event(
            db,
            inc.id,
            "AMBULANCE_REASSIGNED",
            f"Simulated Reassignment: {previous_amb.code} → {amb.code}",
            (
                f"Reassigned {inc.code} from {previous_amb.code} (released to AVAILABLE) to "
                f"{amb.code} ({amb.callsign}, {amb.unit_type}). "
                f"Distance {dist:.1f} km, simulated ETA ~{eta} min."
            ),
            actor=payload.actor,
        )
    else:
        log_event(
            db,
            inc.id,
            "AMBULANCE_ASSIGNED",
            f"Simulated Assignment: {amb.code}",
            f"{amb.callsign} ({amb.unit_type}) assigned to {inc.code}. Distance {dist:.1f} km, simulated ETA ~{eta} min.",
            actor=payload.actor,
        )

    db.flush()
    db.commit()
    db.refresh(inc)
    db.refresh(amb)
    if is_reassignment and previous_amb is not None:
        db.refresh(previous_amb)
    return serialize_incident(inc)


@router.get("/{incident_id}/hospital-suggestions", response_model=list[HospitalSuggestion])
def get_hospital_suggestions(incident_id: int, db: Session = Depends(get_db)) -> list[HospitalSuggestion]:
    inc = _get_incident_or_404(db, incident_id)
    return recommend_hospitals(db, inc)


@router.post("/{incident_id}/suggest-hospital", response_model=IncidentOut)
def suggest_hospital(
    incident_id: int, payload: SuggestHospitalRequest, db: Session = Depends(get_db)
) -> IncidentOut:
    inc = _get_incident_or_404(db, incident_id)
    if inc.status == "CLOSED":
        raise HTTPException(status_code=400, detail="Cannot update hospital suggestion for a closed incident.")
    hosp = db.query(Hospital).filter(Hospital.id == payload.hospital_id).first()
    if not hosp:
        raise HTTPException(status_code=404, detail=f"Hospital #{payload.hospital_id} not found.")

    dist = haversine_km(inc.latitude, inc.longitude, hosp.latitude, hosp.longitude)
    eta = estimate_eta_minutes(dist, "TRANSPORT")

    inc.suggested_hospital_id = hosp.id
    inc.hospital_distance_km = dist
    inc.hospital_eta_min = eta
    if inc.status in ("REPORTED", "ASSESSED", "AMBULANCE_ASSIGNED"):
        inc.status = "HOSPITAL_SUGGESTED"
    inc.updated_at = datetime.now(timezone.utc)

    log_event(
        db,
        inc.id,
        "HOSPITAL_SUGGESTED",
        f"Suggested Hospital: {hosp.code}",
        f"{hosp.name} ({dist:.1f} km, sim transport ETA ~{eta} min). ER bays open (sim): {hosp.er_bays_available}/{hosp.er_bays_total}.",
        actor=payload.actor,
    )
    db.commit()
    db.refresh(inc)
    return serialize_incident(inc)


@router.post("/{incident_id}/status", response_model=IncidentOut)
def update_incident_status(
    incident_id: int, payload: StatusUpdateRequest, db: Session = Depends(get_db)
) -> IncidentOut:
    inc = _get_incident_or_404(db, incident_id)
    prev_status = inc.status

    if prev_status == "CLOSED":
        raise HTTPException(
            status_code=400,
            detail=f"Incident {inc.code} is already closed and its status cannot be changed.",
        )

    if prev_status == payload.status:
        raise HTTPException(
            status_code=409,
            detail=f"Duplicate status update ignored: {inc.code} is already {payload.status.replace('_', ' ')}.",
        )

    allowed_next = ALLOWED_STATUS_TRANSITIONS.get(prev_status, set())
    if payload.status not in allowed_next:
        raise HTTPException(
            status_code=409,
            detail=(
                f"Invalid status transition: {prev_status.replace('_', ' ')} → "
                f"{payload.status.replace('_', ' ')} is not allowed."
            ),
        )

    now = datetime.now(timezone.utc)
    inc.status = payload.status
    inc.updated_at = now

    if payload.status == "CLOSED":
        inc.closed_at = now
        if payload.note:
            inc.closure_notes = payload.note

    if inc.assigned_ambulance and payload.status in AMB_STATUS_MAP:
        inc.assigned_ambulance.status = AMB_STATUS_MAP[payload.status]
        inc.assigned_ambulance.last_updated = now

    log_event(
        db,
        inc.id,
        "STATUS_CHANGED",
        f"Status: {prev_status.replace('_', ' ').title()} → {payload.status.replace('_', ' ').title()}",
        payload.note or f"Workflow transitioned to {payload.status.replace('_', ' ').title()}.",
        actor=payload.actor,
    )
    db.commit()
    db.refresh(inc)
    if inc.assigned_ambulance:
        db.refresh(inc.assigned_ambulance)
    return serialize_incident(inc)


@router.post("/{incident_id}/close", response_model=IncidentOut)
def close_incident(incident_id: int, payload: CloseIncidentRequest, db: Session = Depends(get_db)) -> IncidentOut:
    inc = _get_incident_or_404(db, incident_id)
    if inc.status == "CLOSED":
        raise HTTPException(status_code=400, detail="Incident is already closed.")
    now = datetime.now(timezone.utc)
    inc.status = "CLOSED"
    inc.closure_notes = payload.closure_notes.strip()
    inc.closed_at = now
    inc.updated_at = now

    if inc.assigned_ambulance:
        released_code = inc.assigned_ambulance.code
        inc.assigned_ambulance.status = "AVAILABLE"
        inc.assigned_ambulance.last_updated = now
        detail = f"{inc.closure_notes} (Simulated unit {released_code} returned to AVAILABLE.)"
    else:
        detail = inc.closure_notes

    log_event(db, inc.id, "CLOSED", "Incident Closed", detail, actor=payload.actor)
    db.commit()
    db.refresh(inc)
    return serialize_incident(inc)


@router.post("/{incident_id}/notes", response_model=IncidentOut)
def add_note(incident_id: int, payload: AddNoteRequest, db: Session = Depends(get_db)) -> IncidentOut:
    inc = _get_incident_or_404(db, incident_id)
    inc.updated_at = datetime.now(timezone.utc)
    log_event(db, inc.id, "NOTE", payload.title.strip(), payload.detail.strip(), actor=payload.actor)
    db.commit()
    db.refresh(inc)
    return serialize_incident(inc)
