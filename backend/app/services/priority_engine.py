from __future__ import annotations

from ..schemas import (
    AmbulanceType,
    HospitalTier,
    PriorityAssessmentRequest,
    PriorityAssessmentResponse,
    PriorityFactor,
    PriorityLevel,
)

SEVERITY_POINTS = {
    "CRITICAL": (24, "Caller/reporter flagged incident as critical life-threatening crash."),
    "HIGH": (16, "Caller/reporter flagged incident as high-severity crash."),
    "MODERATE": (8, "Moderate severity reported; requires timely triage confirmation."),
    "LOW": (3, "Low initial severity reported; monitor for hidden trauma."),
}

ROAD_RISK_POINTS = {
    "EXPRESSWAY": (10, "Expressway crash carries very high kinetic energy and secondary-collision risk."),
    "HIGHWAY": (9, "Highway speeds increase severe polytrauma and delayed-access risk."),
    "FLYOVER": (8, "Elevated flyover complicates responder access and lane clearance."),
    "ARTERIAL": (5, "Major urban arterial road with moderate-to-high traffic speed."),
    "RURAL": (6, "Rural road may have longer EMS transit times and limited lighting."),
    "URBAN_STREET": (2, "Lower-speed urban street; verify pedestrian/cyclist involvement."),
}

DISCLAIMER = (
    "SIMULATION NOTICE: Explainable rule-based prioritization aid built for the IIT Madras CoERS "
    "Hackathon prototype. It is NOT a medical diagnosis, clinical triage certification, or live "
    "emergency dispatch tool. Always call 112 in real emergencies in India."
)


def evaluate_priority(data: PriorityAssessmentRequest) -> PriorityAssessmentResponse:
    factors: list[PriorityFactor] = []

    # 1. Reported severity (max 24)
    sev_pts, sev_note = SEVERITY_POINTS.get(data.severity_reported, (8, "Moderate baseline."))
    factors.append(
        PriorityFactor(
            rule_id="R01_SEVERITY",
            label=f"Reported Severity: {data.severity_reported}",
            category="Initial Report",
            points=sev_pts,
            max_points=24,
            triggered=True,
            explanation=sev_note,
        )
    )

    # 2. Critical victim count (max 14)
    if data.critical_count >= 2:
        crit_pts = 14
        crit_note = f"{data.critical_count} victims reported in critical condition (mass/multi-critical load)."
    elif data.critical_count == 1:
        crit_pts = 10
        crit_note = "1 victim reported in critical condition."
    else:
        crit_pts = 0
        crit_note = "No victims explicitly flagged as critical."
    factors.append(
        PriorityFactor(
            rule_id="R02_CRITICAL_VICTIMS",
            label="Critical Victims Reported",
            category="Casualty Load",
            points=crit_pts,
            max_points=14,
            triggered=crit_pts > 0,
            explanation=crit_note,
        )
    )

    # 3. Total injured count (max 10)
    if data.injured_count >= 5:
        inj_pts = 10
        inj_note = f"{data.injured_count} injured — multi-casualty coordination advised."
    elif data.injured_count >= 3:
        inj_pts = 7
        inj_note = f"{data.injured_count} injured — consider backup unit readiness."
    elif data.injured_count >= 1:
        inj_pts = 3
        inj_note = f"{data.injured_count} injured victim(s) reported."
    else:
        inj_pts = 0
        inj_note = "No injured persons currently reported (property-only unless updated)."
    factors.append(
        PriorityFactor(
            rule_id="R03_CASUALTY_COUNT",
            label="Total Injured Count",
            category="Casualty Load",
            points=inj_pts,
            max_points=10,
            triggered=inj_pts > 0,
            explanation=inj_note,
        )
    )

    # 4. Trapped victims (max 16)
    factors.append(
        PriorityFactor(
            rule_id="R04_TRAPPED",
            label="Trapped / Extrication Required",
            category="Hazard & Access",
            points=16 if data.trapped_victims else 0,
            max_points=16,
            triggered=data.trapped_victims,
            explanation=(
                "Victim entrapment slows golden-hour extraction; rescue equipment recommended."
                if data.trapped_victims
                else "No trapped victims reported."
            ),
        )
    )

    # 5. Fire / fuel spill hazard (max 14)
    factors.append(
        PriorityFactor(
            rule_id="R05_FIRE_HAZARD",
            label="Fire / Fuel Spill Hazard",
            category="Hazard & Access",
            points=14 if data.fire_hazard else 0,
            max_points=14,
            triggered=data.fire_hazard,
            explanation=(
                "Active fire or fuel spill risk requires immediate scene-safety escalation."
                if data.fire_hazard
                else "No fire or fuel spill hazard reported."
            ),
        )
    )

    # 6. Unconscious reported (max 14)
    factors.append(
        PriorityFactor(
            rule_id="R06_UNCONSCIOUS",
            label="Unconscious Victim Reported",
            category="Clinical Red Flag",
            points=14 if data.unconscious_reported else 0,
            max_points=14,
            triggered=data.unconscious_reported,
            explanation=(
                "Unresponsiveness signals potential airway, head, or shock emergency."
                if data.unconscious_reported
                else "All reported victims responsive."
            ),
        )
    )

    # 7. Active bleeding (max 10)
    factors.append(
        PriorityFactor(
            rule_id="R07_BLEEDING",
            label="Severe / Active Bleeding",
            category="Clinical Red Flag",
            points=10 if data.active_bleeding else 0,
            max_points=10,
            triggered=data.active_bleeding,
            explanation=(
                "Hemorrhage is a leading preventable cause of crash fatality within the golden hour."
                if data.active_bleeding
                else "No severe bleeding reported."
            ),
        )
    )

    # 8. Road environment risk (max 10)
    road_pts, road_note = ROAD_RISK_POINTS.get(data.road_type, (5, "Urban arterial risk."))
    factors.append(
        PriorityFactor(
            rule_id="R08_ROAD_CONTEXT",
            label=f"Road Environment: {data.road_type.replace('_', ' ').title()}",
            category="Crash Mechanics",
            points=road_pts,
            max_points=10,
            triggered=True,
            explanation=road_note,
        )
    )

    # 9. Vulnerable road user (max 8)
    factors.append(
        PriorityFactor(
            rule_id="R09_VRU",
            label="Vulnerable Road User (2W / Pedestrian / Cyclist)",
            category="Crash Mechanics",
            points=8 if data.vulnerable_road_user else 0,
            max_points=8,
            triggered=data.vulnerable_road_user,
            explanation=(
                "Unprotected road users sustain higher trauma severity at lower impact speeds."
                if data.vulnerable_road_user
                else "No vulnerable road user flagged."
            ),
        )
    )

    # 10. Multi-vehicle collision (max 6)
    factors.append(
        PriorityFactor(
            rule_id="R10_MULTI_VEHICLE",
            label="Multi-Vehicle Collision",
            category="Crash Mechanics",
            points=6 if data.multi_vehicle else 0,
            max_points=6,
            triggered=data.multi_vehicle,
            explanation=(
                "Multiple vehicles increase secondary hazards, traffic obstruction, and hidden casualties."
                if data.multi_vehicle
                else "Single-vehicle or non-pileup event."
            ),
        )
    )

    raw_score = sum(f.points for f in factors)
    score = min(100, max(0, raw_score))

    level: PriorityLevel
    level_label: str
    golden_hour_target_min: int
    recommended_unit_type: AmbulanceType
    recommended_hospital_tier: HospitalTier

    if score >= 70 or (data.unconscious_reported and data.active_bleeding) or data.fire_hazard and data.trapped_victims:
        level = "P1_CRITICAL"
        level_label = "P1 · Critical (Immediate)"
        golden_hour_target_min = 8
        recommended_unit_type = "RESCUE" if data.trapped_victims else "ALS"
        recommended_hospital_tier = "LEVEL_1_TRAUMA"
        summary = (
            "Immediate priority escalation. Multiple high-risk crash or victim red flags triggered. "
            "Recommend nearest ALS/Rescue unit and Level-1 Trauma Centre coordination."
        )
    elif score >= 48:
        level = "P2_HIGH"
        level_label = "P2 · High (Urgent)"
        golden_hour_target_min = 12
        recommended_unit_type = "RESCUE" if data.trapped_victims else "ALS"
        recommended_hospital_tier = "LEVEL_1_TRAUMA" if data.critical_count > 0 else "LEVEL_2_TRAUMA"
        summary = (
            "Urgent emergency response indicated. Prioritize rapid arrival within the golden hour "
            "and prepare trauma-capable hospital handover."
        )
    elif score >= 26:
        level = "P3_MODERATE"
        level_label = "P3 · Moderate (Standard)"
        golden_hour_target_min = 20
        recommended_unit_type = "BLS"
        recommended_hospital_tier = "LEVEL_2_TRAUMA"
        summary = (
            "Standard EMS response appropriate based on reported details. Continue verifying scene "
            "status in case injuries escalate."
        )
    else:
        level = "P4_LOW"
        level_label = "P4 · Low (Monitor)"
        golden_hour_target_min = 30
        recommended_unit_type = "BLS"
        recommended_hospital_tier = "EMERGENCY_CARE"
        summary = (
            "Lower immediate risk score based on available report. Maintain situational monitoring "
            "and keep 112 guidance accessible."
        )

    return PriorityAssessmentResponse(
        score=score,
        level=level,
        level_label=level_label,
        golden_hour_target_min=golden_hour_target_min,
        recommended_unit_type=recommended_unit_type,
        recommended_hospital_tier=recommended_hospital_tier,
        summary=summary,
        factors=factors,
        disclaimer=DISCLAIMER,
    )
