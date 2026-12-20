from __future__ import annotations

from typing import Any

from fastapi import APIRouter

router = APIRouter(prefix="/api/first-responder", tags=["First Responder Assistance"])


@router.get("/protocols")
def get_first_responder_protocols() -> dict[str, Any]:
    return {
        "disclaimer": (
            "Educational emergency-preparedness guidance ONLY. This module does NOT provide medical "
            "diagnosis or replace trained paramedic/physician instructions. Always call 112 in India."
        ),
        "emergency_contacts_india": [
            {
                "number": "112",
                "name": "National Emergency Response Support System (ERSS)",
                "description": "Single pan-India emergency number for police, fire, and ambulance dispatch.",
                "priority": "PRIMARY",
            },
            {
                "number": "108",
                "name": "Emergency Ambulance Service",
                "description": "Dedicated free emergency medical response ambulance helpline in most Indian states.",
                "priority": "HIGH",
            },
            {
                "number": "1033",
                "name": "National Highway Helpline (NHAI)",
                "description": "24×7 assistance for crashes, breakdowns, and hazards on National Highways.",
                "priority": "HIGH",
            },
            {
                "number": "1073",
                "name": "Road Accident Emergency Service",
                "description": "Dedicated traffic police / road accident emergency helpline in supported cities.",
                "priority": "STANDARD",
            },
        ],
        "scene_safety_checklist": [
            {
                "id": "safe_stop",
                "step": 1,
                "title": "Protect Yourself First",
                "detail": "Park safely off the lane with hazard lights on. Watch for oncoming traffic before stepping out.",
                "category": "Scene Safety",
            },
            {
                "id": "call_112",
                "step": 2,
                "title": "Call 112 Immediately",
                "detail": "Give exact landmark, direction of travel, number of vehicles/injured, and visible hazards (fire, trapped).",
                "category": "Emergency Call",
            },
            {
                "id": "warn_traffic",
                "step": 3,
                "title": "Warn Approaching Vehicles",
                "detail": "Place a warning triangle or have another bystander signal traffic from a safe distance if safe to do so.",
                "category": "Scene Safety",
            },
            {
                "id": "hazards",
                "step": 4,
                "title": "Check for Fire or Fuel Hazards",
                "detail": "Stay well clear of smoke, leaking fuel, or downed electrical cables. Do not light matches or smoke near the scene.",
                "category": "Hazard Check",
            },
            {
                "id": "avoid_moving",
                "step": 5,
                "title": "Avoid Unnecessary Movement",
                "detail": "Do not move a crash victim or remove a helmet unless there is immediate danger (e.g., active fire).",
                "category": "Victim Support",
            },
            {
                "id": "reassure",
                "step": 6,
                "title": "Check Responsiveness & Reassure",
                "detail": "Speak calmly to confirm if the person is alert and breathing. Keep bystanders back to leave space for responders.",
                "category": "Victim Support",
            },
            {
                "id": "bleeding",
                "step": 7,
                "title": "Control Visible External Bleeding",
                "detail": "If trained and wearing gloves/barrier protection, apply gentle firm pressure using a clean cloth while awaiting EMS.",
                "category": "Victim Support",
            },
            {
                "id": "guide_ems",
                "step": 8,
                "title": "Flag Down & Brief Responders",
                "detail": "Keep your phone free for dispatcher callbacks. Guide arriving ambulance crew clearly and share what you observed.",
                "category": "Handover",
            },
        ],
        "do_dont_guidance": [
            {
                "do": "Share GPS coordinates or the nearest highway km marker/pillar number with 112.",
                "dont": "Do not hang up before the emergency operator confirms your location and instructions.",
            },
            {
                "do": "Keep the victim warm, calm, and still until trained responders arrive.",
                "dont": "Do not give water, food, or oral medicine to an injured or drowsy crash victim.",
            },
            {
                "do": "Keep onlookers away to preserve fresh air and clear an access lane for ambulances.",
                "dont": "Do not pull trapped victims out forcefully unless the vehicle is actively burning or submerging.",
            },
            {
                "do": "Protect your privacy and remember your rights under India's Good Samaritan protection.",
                "dont": "Do not film victims or block the road while waiting for help.",
            },
        ],
        "good_samaritan_note": {
            "title": "India Good Samaritan Protection (MoRTH / Motor Vehicles Act)",
            "summary": (
                "Under Section 134A of the Motor Vehicles (Amendment) Act, 2019, a Good Samaritan who assists "
                "a road crash victim in good faith is protected from civil or criminal liability for accidental "
                "harm and cannot be compelled to disclose personal identity at hospitals."
            ),
        },
    }
