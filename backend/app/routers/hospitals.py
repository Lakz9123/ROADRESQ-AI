from __future__ import annotations

import json
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Hospital
from ..schemas import HospitalCreate, HospitalOut, HospitalUpdate
from ..services.coordination import serialize_hospital

router = APIRouter(prefix="/api/hospitals", tags=["Hospitals"])


@router.get("", response_model=list[HospitalOut])
def list_hospitals(
    tier: str | None = Query(default=None),
    blood_bank: str | None = Query(default=None),
    search: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[HospitalOut]:
    query = db.query(Hospital)
    if tier and tier != "ALL":
        query = query.filter(Hospital.tier == tier)
    if blood_bank and blood_bank != "ALL":
        query = query.filter(Hospital.blood_bank_status == blood_bank)
    hospitals = query.order_by(Hospital.code.asc()).all()
    if search and search.strip():
        q = search.strip().lower()
        hospitals = [
            h for h in hospitals if q in h.name.lower() or q in h.address.lower() or q in h.code.lower()
        ]
    return [serialize_hospital(h) for h in hospitals]


@router.post("", response_model=HospitalOut, status_code=status.HTTP_201_CREATED)
def create_hospital(payload: HospitalCreate, db: Session = Depends(get_db)) -> HospitalOut:
    code = payload.code.strip().upper()
    if db.query(Hospital).filter(Hospital.code == code).first():
        raise HTTPException(status_code=409, detail=f"Hospital code '{code}' already exists.")
    hosp = Hospital(
        code=code,
        name=payload.name.strip(),
        tier=payload.tier,
        address=payload.address.strip(),
        latitude=payload.latitude,
        longitude=payload.longitude,
        total_beds=payload.total_beds,
        available_beds=payload.available_beds,
        icu_total=payload.icu_total,
        icu_available=payload.icu_available,
        er_bays_total=payload.er_bays_total,
        er_bays_available=payload.er_bays_available,
        ambulance_bays=payload.ambulance_bays,
        trauma_surgeon_on_call=payload.trauma_surgeon_on_call,
        blood_bank_status=payload.blood_bank_status,
        specialties_json=json.dumps(payload.specialties),
        contact_simulated=payload.contact_simulated,
        is_simulated=True,
        last_updated=datetime.now(timezone.utc),
    )
    db.add(hosp)
    db.commit()
    db.refresh(hosp)
    return serialize_hospital(hosp)


@router.patch("/{hospital_id}", response_model=HospitalOut)
def update_hospital(hospital_id: int, payload: HospitalUpdate, db: Session = Depends(get_db)) -> HospitalOut:
    hosp = db.query(Hospital).filter(Hospital.id == hospital_id).first()
    if not hosp:
        raise HTTPException(status_code=404, detail=f"Hospital #{hospital_id} not found.")
    updates = payload.model_dump(exclude_unset=True)

    total_beds = updates.get("total_beds", hosp.total_beds)
    available_beds = updates.get("available_beds", hosp.available_beds)
    icu_total = updates.get("icu_total", hosp.icu_total)
    icu_available = updates.get("icu_available", hosp.icu_available)
    er_total = updates.get("er_bays_total", hosp.er_bays_total)
    er_available = updates.get("er_bays_available", hosp.er_bays_available)

    if available_beds > total_beds:
        raise HTTPException(status_code=400, detail="available_beds cannot exceed total_beds.")
    if icu_available > icu_total:
        raise HTTPException(status_code=400, detail="icu_available cannot exceed icu_total.")
    if er_available > er_total:
        raise HTTPException(status_code=400, detail="er_bays_available cannot exceed er_bays_total.")

    if "specialties" in updates:
        hosp.specialties_json = json.dumps(updates.pop("specialties"))
    for k, v in updates.items():
        setattr(hosp, k, v)
    hosp.last_updated = datetime.now(timezone.utc)
    db.commit()
    db.refresh(hosp)
    return serialize_hospital(hosp)
