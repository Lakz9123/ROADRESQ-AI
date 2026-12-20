from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Ambulance(Base):
    __tablename__ = "ambulances"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    callsign: Mapped[str] = mapped_column(String(100), nullable=False)
    unit_type: Mapped[str] = mapped_column(String(20), nullable=False, default="BLS")  # ALS, BLS, RESCUE
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="AVAILABLE")
    base_station: Mapped[str] = mapped_column(String(120), nullable=False)
    current_lat: Mapped[float] = mapped_column(Float, nullable=False)
    current_lng: Mapped[float] = mapped_column(Float, nullable=False)
    crew_lead: Mapped[str] = mapped_column(String(100), nullable=False)
    crew_size: Mapped[int] = mapped_column(Integer, nullable=False, default=2)
    equipment_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    is_simulated: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    last_updated: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    assigned_incidents: Mapped[list["Incident"]] = relationship(
        "Incident",
        back_populates="assigned_ambulance",
        foreign_keys="Incident.assigned_ambulance_id",
    )


class Hospital(Base):
    __tablename__ = "hospitals"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    tier: Mapped[str] = mapped_column(String(30), nullable=False, default="LEVEL_2_TRAUMA")
    address: Mapped[str] = mapped_column(String(220), nullable=False)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    total_beds: Mapped[int] = mapped_column(Integer, nullable=False, default=100)
    available_beds: Mapped[int] = mapped_column(Integer, nullable=False, default=20)
    icu_total: Mapped[int] = mapped_column(Integer, nullable=False, default=20)
    icu_available: Mapped[int] = mapped_column(Integer, nullable=False, default=5)
    er_bays_total: Mapped[int] = mapped_column(Integer, nullable=False, default=12)
    er_bays_available: Mapped[int] = mapped_column(Integer, nullable=False, default=4)
    ambulance_bays: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    trauma_surgeon_on_call: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    blood_bank_status: Mapped[str] = mapped_column(String(20), nullable=False, default="ADEQUATE")
    specialties_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    contact_simulated: Mapped[str] = mapped_column(String(40), nullable=False, default="SIM-044-0000-0000")
    is_simulated: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    last_updated: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

    suggested_incidents: Mapped[list["Incident"]] = relationship(
        "Incident",
        back_populates="suggested_hospital",
        foreign_keys="Incident.suggested_hospital_id",
    )


class Incident(Base):
    __tablename__ = "incidents"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    location_name: Mapped[str] = mapped_column(String(200), nullable=False)
    road_type: Mapped[str] = mapped_column(String(40), nullable=False, default="ARTERIAL")
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)

    severity_reported: Mapped[str] = mapped_column(String(20), nullable=False, default="MODERATE")
    vehicle_types_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    injured_count: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    critical_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    trapped_victims: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    fire_hazard: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    unconscious_reported: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    active_bleeding: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    vulnerable_road_user: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    multi_vehicle: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    reporter_name: Mapped[str] = mapped_column(String(120), nullable=False)
    reporter_phone: Mapped[str] = mapped_column(String(40), nullable=False, default="Not Provided")
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")

    status: Mapped[str] = mapped_column(String(30), nullable=False, default="REPORTED", index=True)
    priority_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    priority_level: Mapped[str | None] = mapped_column(String(24), nullable=True, index=True)
    priority_reasons_json: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    recommended_unit_type: Mapped[str | None] = mapped_column(String(20), nullable=True)
    recommended_hospital_tier: Mapped[str | None] = mapped_column(String(30), nullable=True)
    golden_hour_target_min: Mapped[int] = mapped_column(Integer, nullable=False, default=15)

    assigned_ambulance_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("ambulances.id", ondelete="SET NULL"), nullable=True
    )
    suggested_hospital_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("hospitals.id", ondelete="SET NULL"), nullable=True
    )
    response_eta_min: Mapped[int | None] = mapped_column(Integer, nullable=True)
    ambulance_distance_km: Mapped[float | None] = mapped_column(Float, nullable=True)
    hospital_distance_km: Mapped[float | None] = mapped_column(Float, nullable=True)
    hospital_eta_min: Mapped[int | None] = mapped_column(Integer, nullable=True)
    closure_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_simulated: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    reported_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    assigned_ambulance: Mapped[Ambulance | None] = relationship(
        "Ambulance", back_populates="assigned_incidents", foreign_keys=[assigned_ambulance_id]
    )
    suggested_hospital: Mapped[Hospital | None] = relationship(
        "Hospital", back_populates="suggested_incidents", foreign_keys=[suggested_hospital_id]
    )
    events: Mapped[list["IncidentEvent"]] = relationship(
        "IncidentEvent",
        back_populates="incident",
        cascade="all, delete-orphan",
        order_by="IncidentEvent.created_at.desc()",
    )


class IncidentEvent(Base):
    __tablename__ = "incident_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    incident_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False, index=True
    )
    event_type: Mapped[str] = mapped_column(String(40), nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    detail: Mapped[str] = mapped_column(Text, nullable=False, default="")
    actor: Mapped[str] = mapped_column(String(80), nullable=False, default="System")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    incident: Mapped[Incident] = relationship("Incident", back_populates="events")
