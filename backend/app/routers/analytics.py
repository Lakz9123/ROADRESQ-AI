from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends
from fastapi.responses import Response
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Incident, IncidentEvent
from ..services.analytics import build_analytics_summary, generate_incidents_csv
from ..services.coordination import serialize_incident

router = APIRouter(tags=["Analytics & Dashboard"])


@router.get("/api/analytics/summary")
def analytics_summary(db: Session = Depends(get_db)) -> dict[str, Any]:
    return build_analytics_summary(db)


@router.get("/api/analytics/export-csv")
def export_csv(db: Session = Depends(get_db)) -> Response:
    csv_content = generate_incidents_csv(db)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M")
    return Response(
        content=csv_content,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="roadresq_incidents_simulated_{stamp}.csv"'},
    )


@router.get("/api/dashboard/overview")
def dashboard_overview(db: Session = Depends(get_db)) -> dict[str, Any]:
    summary = build_analytics_summary(db)
    active_incidents = (
        db.query(Incident)
        .filter(Incident.status != "CLOSED")
        .order_by(Incident.priority_score.desc().nullslast(), Incident.reported_at.desc())
        .limit(6)
        .all()
    )
    recent_events = (
        db.query(IncidentEvent).order_by(IncidentEvent.created_at.desc()).limit(10).all()
    )
    events_payload = []
    for ev in recent_events:
        events_payload.append(
            {
                "id": ev.id,
                "incident_id": ev.incident_id,
                "incident_code": ev.incident.code if ev.incident else f"#{ev.incident_id}",
                "event_type": ev.event_type,
                "title": ev.title,
                "detail": ev.detail,
                "actor": ev.actor,
                "created_at": ev.created_at.isoformat() if ev.created_at else None,
            }
        )
    return {
        "summary": summary,
        "priority_queue": [serialize_incident(i).model_dump(mode="json") for i in active_incidents],
        "recent_events": events_payload,
        "is_simulated": True,
    }
