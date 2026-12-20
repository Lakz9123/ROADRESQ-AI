from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Ambulance, Hospital, Incident
from ..services.coordination import serialize_ambulance, serialize_hospital, serialize_incident

router = APIRouter(prefix="/api/map", tags=["Interactive Map"])


@router.get("/layers")
def get_map_layers(
    include_closed: bool = Query(default=False),
    db: Session = Depends(get_db),
) -> dict[str, Any]:
    inc_query = db.query(Incident)
    if not include_closed:
        inc_query = inc_query.filter(Incident.status != "CLOSED")
    incidents = inc_query.order_by(Incident.priority_score.desc().nullslast()).all()
    ambulances = db.query(Ambulance).order_by(Ambulance.code.asc()).all()
    hospitals = db.query(Hospital).order_by(Hospital.code.asc()).all()

    routes: list[dict[str, Any]] = []
    for inc in incidents:
        if inc.status == "CLOSED":
            continue
        if inc.assigned_ambulance:
            routes.append(
                {
                    "id": f"route-amb-{inc.id}-{inc.assigned_ambulance.id}",
                    "kind": "AMBULANCE_DISPATCH",
                    "incident_id": inc.id,
                    "incident_code": inc.code,
                    "unit_code": inc.assigned_ambulance.code,
                    "eta_min": inc.response_eta_min,
                    "distance_km": inc.ambulance_distance_km,
                    "positions": [
                        [inc.assigned_ambulance.current_lat, inc.assigned_ambulance.current_lng],
                        [inc.latitude, inc.longitude],
                    ],
                }
            )
        if inc.suggested_hospital:
            routes.append(
                {
                    "id": f"route-hosp-{inc.id}-{inc.suggested_hospital.id}",
                    "kind": "HOSPITAL_TRANSPORT",
                    "incident_id": inc.id,
                    "incident_code": inc.code,
                    "unit_code": inc.suggested_hospital.code,
                    "eta_min": inc.hospital_eta_min,
                    "distance_km": inc.hospital_distance_km,
                    "positions": [
                        [inc.latitude, inc.longitude],
                        [inc.suggested_hospital.latitude, inc.suggested_hospital.longitude],
                    ],
                }
            )

    return {
        "center": [12.9960, 80.2320],  # IIT Madras / Adyar / Guindy / OMR corridor
        "incidents": [serialize_incident(i).model_dump(mode="json") for i in incidents],
        "ambulances": [serialize_ambulance(a).model_dump(mode="json") for a in ambulances],
        "hospitals": [serialize_hospital(h).model_dump(mode="json") for h in hospitals],
        "routes": routes,
        "is_simulated": True,
    }
