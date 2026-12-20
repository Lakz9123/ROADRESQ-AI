from __future__ import annotations

import csv
import io
from collections import Counter, defaultdict
from typing import Any

from sqlalchemy.orm import Session

from ..models import Ambulance, Hospital, Incident


def build_analytics_summary(db: Session) -> dict[str, Any]:
    incidents = db.query(Incident).order_by(Incident.reported_at.desc()).all()
    ambulances = db.query(Ambulance).all()
    hospitals = db.query(Hospital).all()

    total_incidents = len(incidents)
    active_incidents = sum(1 for i in incidents if i.status != "CLOSED")
    closed_incidents = total_incidents - active_incidents
    p1_critical_active = sum(1 for i in incidents if i.status != "CLOSED" and i.priority_level == "P1_CRITICAL")
    p2_high_active = sum(1 for i in incidents if i.status != "CLOSED" and i.priority_level == "P2_HIGH")
    total_injured = sum(i.injured_count for i in incidents)
    active_injured = sum(i.injured_count for i in incidents if i.status != "CLOSED")

    eta_values = [i.response_eta_min for i in incidents if i.response_eta_min is not None]
    avg_eta_min = round(sum(eta_values) / len(eta_values), 1) if eta_values else 0.0
    within_golden_target = sum(
        1 for i in incidents if i.response_eta_min is not None and i.response_eta_min <= i.golden_hour_target_min
    )
    golden_hour_rate = round((within_golden_target / len(eta_values)) * 100, 1) if eta_values else 0.0

    # Fleet metrics
    amb_status_counts = Counter(a.status for a in ambulances)
    amb_type_counts = Counter(a.unit_type for a in ambulances)

    # Hospital metrics
    total_beds = sum(h.total_beds for h in hospitals)
    available_beds = sum(h.available_beds for h in hospitals)
    icu_total = sum(h.icu_total for h in hospitals)
    icu_available = sum(h.icu_available for h in hospitals)
    er_total = sum(h.er_bays_total for h in hospitals)
    er_available = sum(h.er_bays_available for h in hospitals)

    # Incident distributions
    status_order = [
        "REPORTED",
        "ASSESSED",
        "AMBULANCE_ASSIGNED",
        "HOSPITAL_SUGGESTED",
        "EN_ROUTE",
        "ON_SCENE",
        "TRANSPORTING",
        "CLOSED",
    ]
    status_counter = Counter(i.status for i in incidents)
    by_status = [
        {"status": s, "label": s.replace("_", " ").title(), "count": status_counter.get(s, 0)}
        for s in status_order
    ]

    priority_order = ["P1_CRITICAL", "P2_HIGH", "P3_MODERATE", "P4_LOW", "UNASSESSED"]
    priority_counter = Counter(i.priority_level or "UNASSESSED" for i in incidents)
    by_priority = [
        {"level": p, "label": p.replace("_", " ").title(), "count": priority_counter.get(p, 0)}
        for p in priority_order
        if priority_counter.get(p, 0) > 0 or p != "UNASSESSED"
    ]

    # Road type breakdown with priority stacks
    road_buckets: dict[str, dict[str, Any]] = defaultdict(
        lambda: {"road_type": "", "total": 0, "critical": 0, "high": 0, "moderate": 0, "low": 0}
    )
    for inc in incidents:
        rt = inc.road_type.replace("_", " ").title()
        b = road_buckets[rt]
        b["road_type"] = rt
        b["total"] += 1
        if inc.priority_level == "P1_CRITICAL":
            b["critical"] += 1
        elif inc.priority_level == "P2_HIGH":
            b["high"] += 1
        elif inc.priority_level == "P3_MODERATE":
            b["moderate"] += 1
        else:
            b["low"] += 1
    by_road_type = sorted(road_buckets.values(), key=lambda x: -x["total"])

    # Hourly trend (sum into 2-hour windows for cleaner visual chart)
    hour_counts = Counter(i.reported_at.hour for i in incidents)
    by_hour = [
        {"window": f"{h:02d}:00", "incidents": hour_counts.get(h, 0) + hour_counts.get(h + 1, 0)}
        for h in range(0, 24, 2)
    ]

    # Hospital utilization chart rows
    hospital_capacity = [
        {
            "name": h.name.replace("[Demo] ", ""),
            "code": h.code,
            "tier": h.tier,
            "available_beds": h.available_beds,
            "occupied_beds": max(0, h.total_beds - h.available_beds),
            "icu_available": h.icu_available,
            "icu_total": h.icu_total,
            "er_available": h.er_bays_available,
            "er_total": h.er_bays_total,
            "occupancy_pct": round(((h.total_beds - h.available_beds) / max(1, h.total_beds)) * 100, 1),
        }
        for h in hospitals
    ]

    ambulance_status = [
        {"status": st, "label": st.replace("_", " ").title(), "count": amb_status_counts.get(st, 0)}
        for st in ["AVAILABLE", "ASSIGNED", "DISPATCHED", "ON_SCENE", "TRANSPORTING", "MAINTENANCE"]
    ]

    return {
        "kpis": {
            "total_incidents": total_incidents,
            "active_incidents": active_incidents,
            "closed_incidents": closed_incidents,
            "p1_critical_active": p1_critical_active,
            "p2_high_active": p2_high_active,
            "total_injured": total_injured,
            "active_injured": active_injured,
            "avg_eta_min": avg_eta_min,
            "golden_hour_target_rate": golden_hour_rate,
            "ambulances_total": len(ambulances),
            "ambulances_available": amb_status_counts.get("AVAILABLE", 0),
            "ambulances_active": amb_status_counts.get("ASSIGNED", 0)
            + amb_status_counts.get("DISPATCHED", 0)
            + amb_status_counts.get("ON_SCENE", 0)
            + amb_status_counts.get("TRANSPORTING", 0),
            "hospitals_total": len(hospitals),
            "available_beds": available_beds,
            "total_beds": total_beds,
            "icu_available": icu_available,
            "icu_total": icu_total,
            "er_available": er_available,
            "er_total": er_total,
        },
        "by_status": by_status,
        "by_priority": by_priority,
        "by_road_type": by_road_type,
        "by_hour": by_hour,
        "hospital_capacity": hospital_capacity,
        "ambulance_status": ambulance_status,
        "ambulance_types": [{"type": k, "count": v} for k, v in amb_type_counts.items()],
        "is_simulated": True,
    }


def generate_incidents_csv(db: Session) -> bytes:
    incidents = db.query(Incident).order_by(Incident.reported_at.desc()).all()
    buf = io.StringIO(newline="")
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Incident Code",
            "Title",
            "Location",
            "Road Type",
            "Latitude",
            "Longitude",
            "Status",
            "Reported Severity",
            "Priority Level",
            "Priority Score",
            "Injured Count",
            "Critical Count",
            "Trapped Victims",
            "Fire Hazard",
            "Unconscious",
            "Active Bleeding",
            "Vulnerable Road User",
            "Multi Vehicle",
            "Assigned Ambulance",
            "Simulated Amb ETA (min)",
            "Suggested Hospital",
            "Simulated Hosp Distance (km)",
            "Reported At (UTC)",
            "Closed At (UTC)",
            "Simulated Data Notice",
        ]
    )
    for inc in incidents:
        writer.writerow(
            [
                inc.code,
                inc.title,
                inc.location_name,
                inc.road_type,
                inc.latitude,
                inc.longitude,
                inc.status,
                inc.severity_reported,
                inc.priority_level or "UNASSESSED",
                inc.priority_score if inc.priority_score is not None else "",
                inc.injured_count,
                inc.critical_count,
                "Yes" if inc.trapped_victims else "No",
                "Yes" if inc.fire_hazard else "No",
                "Yes" if inc.unconscious_reported else "No",
                "Yes" if inc.active_bleeding else "No",
                "Yes" if inc.vulnerable_road_user else "No",
                "Yes" if inc.multi_vehicle else "No",
                inc.assigned_ambulance.code if inc.assigned_ambulance else "",
                inc.response_eta_min if inc.response_eta_min is not None else "",
                inc.suggested_hospital.name if inc.suggested_hospital else "",
                inc.hospital_distance_km if inc.hospital_distance_km is not None else "",
                inc.reported_at.isoformat() if inc.reported_at else "",
                inc.closed_at.isoformat() if inc.closed_at else "",
                "FICTIONAL SIMULATION RECORD",
            ]
        )
    return buf.getvalue().encode("utf-8-sig")
