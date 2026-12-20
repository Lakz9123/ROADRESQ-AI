from __future__ import annotations

import json
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Ambulance, Incident
from ..schemas import AmbulanceCreate, AmbulanceOut, AmbulanceRecommendation, AmbulanceUpdate
from ..services.coordination import recommend_ambulances, serialize_ambulance

router = APIRouter(prefix="/api/ambulances", tags=["Ambulances"])


@router.get("", response_model=list[AmbulanceOut])
def list_ambulances(
    status_filter: str | None = Query(default=None, alias="status"),
    unit_type: str | None = Query(default=None),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[AmbulanceOut]:
    query = db.query(Ambulance)
    if status_filter and status_filter != "ALL":
        query = query.filter(Ambulance.status == status_filter)
    if unit_type and unit_type != "ALL":
        query = query.filter(Ambulance.unit_type == unit_type)
    units = query.order_by(Ambulance.code.asc()).all()
    if search and search.strip():
        q = search.strip().lower()
        units = [
            u
            for u in units
            if q in u.code.lower()
            or q in u.callsign.lower()
            or q in u.base_station.lower()
            or q in u.crew_lead.lower()
        ]
    return [serialize_ambulance(u) for u in units]


@router.post("", response_model=AmbulanceOut, status_code=status.HTTP_201_CREATED)
def create_ambulance(payload: AmbulanceCreate, db: Session = Depends(get_db)) -> AmbulanceOut:
    existing = db.query(Ambulance).filter(Ambulance.code == payload.code.strip().upper()).first()
    if existing:
        raise HTTPException(status_code=409, detail=f"Ambulance code '{payload.code}' already exists.")
    amb = Ambulance(
        code=payload.code.strip().upper(),
        callsign=payload.callsign.strip(),
        unit_type=payload.unit_type,
        status=payload.status,
        base_station=payload.base_station.strip(),
        current_lat=payload.current_lat,
        current_lng=payload.current_lng,
        crew_lead=payload.crew_lead.strip(),
        crew_size=payload.crew_size,
        equipment_json=json.dumps(payload.equipment),
        is_simulated=True,
        last_updated=datetime.now(timezone.utc),
    )
    db.add(amb)
    db.commit()
    db.refresh(amb)
    return serialize_ambulance(amb)


@router.patch("/{ambulance_id}", response_model=AmbulanceOut)
def update_ambulance(
    ambulance_id: int, payload: AmbulanceUpdate, db: Session = Depends(get_db)
) -> AmbulanceOut:
    amb = db.query(Ambulance).filter(Ambulance.id == ambulance_id).first()
    if not amb:
        raise HTTPException(status_code=404, detail=f"Ambulance #{ambulance_id} not found.")
    updates = payload.model_dump(exclude_unset=True)
    if "equipment" in updates:
        amb.equipment_json = json.dumps(updates.pop("equipment"))
    for k, v in updates.items():
        setattr(amb, k, v)
    amb.last_updated = datetime.now(timezone.utc)
    db.commit()
    db.refresh(amb)
    return serialize_ambulance(amb)


@router.get("/recommendations/{incident_id}", response_model=list[AmbulanceRecommendation])
def recommendations_for_incident(incident_id: int, db: Session = Depends(get_db)) -> list[AmbulanceRecommendation]:
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail=f"Incident #{incident_id} not found.")
    return recommend_ambulances(db, inc)
