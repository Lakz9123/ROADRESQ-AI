"""Backend tests for ambulance assignment, reassignment, and conflict handling.

Uses an isolated temporary SQLite database so backend/roadresq.db is never modified.
Run with:
    python -m unittest backend/tests/test_ambulance_assignment.py -v
"""

from __future__ import annotations

import os
import sys
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# Create isolated temp DB before importing app.database / app.main
_TEMP_DIR = tempfile.TemporaryDirectory()
os.environ["ROADRESQ_DB_PATH"] = str(Path(_TEMP_DIR.name) / "test_roadresq.db")

from app.database import engine  # noqa: E402
from app.main import app  # noqa: E402


class TestAmbulanceAssignmentWorkflow(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.client_ctx = TestClient(app)
        cls.client = cls.client_ctx.__enter__()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.client_ctx.__exit__(None, None, None)
        engine.dispose()
        _TEMP_DIR.cleanup()

    def _create_test_incident(self, title: str) -> dict:
        resp = self.client.post(
            "/api/incidents",
            json={
                "title": title,
                "location_name": "IIT Madras Demo Corridor",
                "road_type": "ARTERIAL",
                "latitude": 12.9916,
                "longitude": 80.2337,
                "severity_reported": "HIGH",
                "vehicle_types": ["Car", "Two-Wheeler"],
                "injured_count": 2,
                "critical_count": 1,
                "trapped_victims": False,
                "fire_hazard": False,
                "unconscious_reported": False,
                "active_bleeding": True,
                "vulnerable_road_user": True,
                "multi_vehicle": True,
                "reporter_name": "Test Operator",
                "auto_assess": True,
            },
        )
        self.assertEqual(resp.status_code, 201, resp.text)
        return resp.json()

    def test_01_initial_assignment_reassignment_and_conflicts(self) -> None:
        inc = self._create_test_incident("Assignment Lifecycle Test Crash")
        inc_id = inc["id"]
        inc_code = inc["code"]

        recs = self.client.get(f"/api/incidents/{inc_id}/ambulance-recommendations")
        self.assertEqual(recs.status_code, 200, recs.text)
        available = recs.json()
        self.assertGreaterEqual(len(available), 2)

        amb1 = available[0]["ambulance"]
        amb2 = available[1]["ambulance"]

        # 1. Initial assignment -> AMBULANCE_ASSIGNED
        r1 = self.client.post(
            f"/api/incidents/{inc_id}/assign-ambulance",
            json={"ambulance_id": amb1["id"], "actor": "QA Dispatcher"},
        )
        self.assertEqual(r1.status_code, 200, r1.text)
        d1 = r1.json()
        self.assertEqual(d1["status"], "AMBULANCE_ASSIGNED")
        self.assertEqual(d1["assigned_ambulance_id"], amb1["id"])
        self.assertEqual(d1["assigned_ambulance"]["id"], amb1["id"])
        self.assertEqual(d1["assigned_ambulance"]["status"], "ASSIGNED")
        self.assertEqual(d1["assigned_ambulance"]["active_incident_id"], inc_id)
        self.assertEqual(d1["assigned_ambulance"]["active_incident_code"], inc_code)
        event_types_after_init = [e["event_type"] for e in d1["events"]]
        self.assertIn("AMBULANCE_ASSIGNED", event_types_after_init)
        self.assertNotIn("AMBULANCE_REASSIGNED", event_types_after_init)

        # 2. Re-assigning the SAME ambulance returns 409 Conflict
        dup = self.client.post(
            f"/api/incidents/{inc_id}/assign-ambulance",
            json={"ambulance_id": amb1["id"], "actor": "QA Dispatcher"},
        )
        self.assertEqual(dup.status_code, 409, dup.text)

        # 3. Assigning the already-assigned ambulance to a DIFFERENT incident returns 409 Conflict
        other_inc = self._create_test_incident("Conflict Check Crash")
        conflict = self.client.post(
            f"/api/incidents/{other_inc['id']}/assign-ambulance",
            json={"ambulance_id": amb1["id"], "actor": "QA Dispatcher"},
        )
        self.assertEqual(conflict.status_code, 409, conflict.text)

        # 4. Reassignment to amb2 -> releases amb1 to AVAILABLE, logs distinct AMBULANCE_REASSIGNED event
        r2 = self.client.post(
            f"/api/incidents/{inc_id}/assign-ambulance",
            json={"ambulance_id": amb2["id"], "actor": "QA Supervisor"},
        )
        self.assertEqual(r2.status_code, 200, r2.text)
        d2 = r2.json()
        self.assertEqual(d2["assigned_ambulance_id"], amb2["id"])
        self.assertEqual(d2["assigned_ambulance"]["id"], amb2["id"])
        self.assertEqual(d2["assigned_ambulance"]["status"], "ASSIGNED")
        self.assertEqual(d2["assigned_ambulance"]["active_incident_id"], inc_id)
        self.assertEqual(d2["assigned_ambulance"]["active_incident_code"], inc_code)

        # Previous ambulance is AVAILABLE and no longer retains the incident
        amb_list = self.client.get("/api/ambulances").json()
        prev_after = next(a for a in amb_list if a["id"] == amb1["id"])
        curr_after = next(a for a in amb_list if a["id"] == amb2["id"])
        self.assertEqual(prev_after["status"], "AVAILABLE")
        self.assertIsNone(prev_after["active_incident_id"])
        self.assertIsNone(prev_after["active_incident_code"])
        self.assertEqual(curr_after["status"], "ASSIGNED")
        self.assertEqual(curr_after["active_incident_id"], inc_id)
        self.assertEqual(curr_after["active_incident_code"], inc_code)

        # Both historical AMBULANCE_ASSIGNED and new AMBULANCE_REASSIGNED events are preserved
        event_types_after_reassign = [e["event_type"] for e in d2["events"]]
        self.assertIn("AMBULANCE_ASSIGNED", event_types_after_reassign)
        self.assertIn("AMBULANCE_REASSIGNED", event_types_after_reassign)
        reassign_event = next(e for e in d2["events"] if e["event_type"] == "AMBULANCE_REASSIGNED")
        self.assertIn(amb1["code"], reassign_event["title"])
        self.assertIn(amb2["code"], reassign_event["title"])
        self.assertIn("AVAILABLE", reassign_event["detail"])

        # Released ambulance can now be assigned to the other incident
        r3 = self.client.post(
            f"/api/incidents/{other_inc['id']}/assign-ambulance",
            json={"ambulance_id": amb1["id"], "actor": "QA Dispatcher"},
        )
        self.assertEqual(r3.status_code, 200, r3.text)
        self.assertEqual(r3.json()["assigned_ambulance_id"], amb1["id"])

    def test_02_cannot_assign_to_closed_incident_or_maintenance_unit(self) -> None:
        incidents = self.client.get("/api/incidents").json()
        closed_inc = next(i for i in incidents if i["status"] == "CLOSED")
        ambs = self.client.get("/api/ambulances").json()
        avail_amb = next(a for a in ambs if a["status"] == "AVAILABLE")
        maint_amb = next(a for a in ambs if a["status"] == "MAINTENANCE")

        r_closed = self.client.post(
            f"/api/incidents/{closed_inc['id']}/assign-ambulance",
            json={"ambulance_id": avail_amb["id"]},
        )
        self.assertEqual(r_closed.status_code, 400, r_closed.text)

        open_inc = self._create_test_incident("Maintenance Unit Guard Crash")
        r_maint = self.client.post(
            f"/api/incidents/{open_inc['id']}/assign-ambulance",
            json={"ambulance_id": maint_amb["id"]},
        )
        self.assertEqual(r_maint.status_code, 409, r_maint.text)

    def test_03_reassignment_syncs_ambulance_status_with_incident_stage(self) -> None:
        inc = self._create_test_incident("Stage-Synced Reassignment Test")
        inc_id = inc["id"]
        self.assertEqual(inc["status"], "ASSESSED")

        ambs = [a for a in self.client.get("/api/ambulances").json() if a["status"] == "AVAILABLE"]
        self.assertGreaterEqual(len(ambs), 2)
        amb_a, amb_b = ambs[0], ambs[1]

        # 1. ASSESSED -> assigns ambulance as ASSIGNED and moves incident to AMBULANCE_ASSIGNED
        r_assessed = self.client.post(
            f"/api/incidents/{inc_id}/assign-ambulance",
            json={"ambulance_id": amb_a["id"], "actor": "QA Dispatcher"},
        )
        self.assertEqual(r_assessed.status_code, 200, r_assessed.text)
        self.assertEqual(r_assessed.json()["status"], "AMBULANCE_ASSIGNED")
        self.assertEqual(r_assessed.json()["assigned_ambulance"]["status"], "ASSIGNED")

        # 2. Advance to EN_ROUTE, then reassign to amb_b -> amb_b should be DISPATCHED, amb_a AVAILABLE
        s1 = self.client.post(f"/api/incidents/{inc_id}/status", json={"status": "EN_ROUTE"})
        self.assertEqual(s1.status_code, 200, s1.text)
        r_en_route = self.client.post(
            f"/api/incidents/{inc_id}/assign-ambulance",
            json={"ambulance_id": amb_b["id"], "actor": "QA Supervisor"},
        )
        self.assertEqual(r_en_route.status_code, 200, r_en_route.text)
        self.assertEqual(r_en_route.json()["status"], "EN_ROUTE")
        self.assertEqual(r_en_route.json()["assigned_ambulance"]["id"], amb_b["id"])
        self.assertEqual(r_en_route.json()["assigned_ambulance"]["status"], "DISPATCHED")

        # 3. Advance to ON_SCENE, then reassign to amb_a -> amb_a should be ON_SCENE, amb_b AVAILABLE
        s2 = self.client.post(f"/api/incidents/{inc_id}/status", json={"status": "ON_SCENE"})
        self.assertEqual(s2.status_code, 200, s2.text)
        r_on_scene = self.client.post(
            f"/api/incidents/{inc_id}/assign-ambulance",
            json={"ambulance_id": amb_a["id"], "actor": "QA Supervisor"},
        )
        self.assertEqual(r_on_scene.status_code, 200, r_on_scene.text)
        self.assertEqual(r_on_scene.json()["status"], "ON_SCENE")
        self.assertEqual(r_on_scene.json()["assigned_ambulance"]["id"], amb_a["id"])
        self.assertEqual(r_on_scene.json()["assigned_ambulance"]["status"], "ON_SCENE")

        # 4. Advance to TRANSPORTING, then reassign to amb_b -> amb_b should be TRANSPORTING, amb_a AVAILABLE
        s3 = self.client.post(f"/api/incidents/{inc_id}/status", json={"status": "TRANSPORTING"})
        self.assertEqual(s3.status_code, 200, s3.text)
        r_transport = self.client.post(
            f"/api/incidents/{inc_id}/assign-ambulance",
            json={"ambulance_id": amb_b["id"], "actor": "QA Supervisor"},
        )
        self.assertEqual(r_transport.status_code, 200, r_transport.text)
        d_transport = r_transport.json()
        self.assertEqual(d_transport["status"], "TRANSPORTING")
        self.assertEqual(d_transport["assigned_ambulance"]["id"], amb_b["id"])
        self.assertEqual(d_transport["assigned_ambulance"]["status"], "TRANSPORTING")

        # Verify previous ambulance is released to AVAILABLE and current is TRANSPORTING
        all_ambs = {a["id"]: a for a in self.client.get("/api/ambulances").json()}
        self.assertEqual(all_ambs[amb_a["id"]]["status"], "AVAILABLE")
        self.assertEqual(all_ambs[amb_b["id"]]["status"], "TRANSPORTING")

        # Verify reassignment audit events are preserved
        reassign_events = [e for e in d_transport["events"] if e["event_type"] == "AMBULANCE_REASSIGNED"]
        self.assertEqual(len(reassign_events), 3)


if __name__ == "__main__":
    unittest.main()
