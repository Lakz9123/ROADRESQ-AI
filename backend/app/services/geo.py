from __future__ import annotations

import math

EARTH_RADIUS_KM = 6371.0

# Average simulated response speeds (km/h) considering mixed Chennai urban traffic
UNIT_SPEED_KMH = {
    "ALS": 42.0,
    "BLS": 38.0,
    "RESCUE": 34.0,
    "TRANSPORT": 36.0,
}


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Calculate great-circle distance between two lat/lng points in kilometres."""
    r_lat1, r_lng1 = math.radians(lat1), math.radians(lng1)
    r_lat2, r_lng2 = math.radians(lat2), math.radians(lng2)
    d_lat = r_lat2 - r_lat1
    d_lng = r_lng2 - r_lng1
    a = math.sin(d_lat / 2) ** 2 + math.cos(r_lat1) * math.cos(r_lat2) * math.sin(d_lng / 2) ** 2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    # Multiply by 1.24 road-curvature factor for more realistic urban estimate
    return round(EARTH_RADIUS_KM * c * 1.24, 2)


def estimate_eta_minutes(distance_km: float, unit_type: str = "BLS") -> int:
    """Estimate simulated ETA in minutes (minimum 3 min for dispatch/turnout)."""
    speed = UNIT_SPEED_KMH.get(unit_type.upper(), 38.0)
    travel_min = (distance_km / speed) * 60.0
    turnout_min = 2.0
    return max(3, int(round(travel_min + turnout_min)))
