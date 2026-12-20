"""Backend tests for incident status transition validation and duplicate prevention.

Uses an isolated temporary SQLite database so backend/roadresq.db is never modified.
Run with:
    python -m unittest backend/tests/test_status_transitions.py -v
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

_TEMP_DIR = tempfile.TemporaryDirectory()
os.environ["ROADRESQ_DB_PATH"] = str(Path(_TEMP_DIR.name) / "test_status_roadresq.db")

from app.database import engine  # noqa: E402
from app.main import app  # noqa: E402


class TestIncidentStatusTransitions(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.client_ctx = TestClient(app)
        cls.client = cls.client_ctx.__enter__()

    @classmethod
    def tearDownClass(cls) -> None:
        cls.client_ctx.__exit__(None, None, None)
        engine.dispose()
        _TEMP_DIR.cleanup()

    def _create_assigned_incident(self) -> dict:
        resp = self.client.post(
            "/api/incidents",
            json={
                "title": "Status Transition Validation Test",
                "location_name": "Guindy Demo Junction",
                "road_type": "ARTERIAL",
                "latitude": 13.006,
                "longitude": 80.22,
                "severity_reported": "HIGH",
                "vehicle_types": ["Car"],
                "injured_count": 2,
                "critical_count": 1,
                "trapped_victims": False,
                "fire_hazard": False,
                "unconscious_reported": False,
                "active_bleeding": True,
                "vulnerable_road_user": False,
                "multi_vehicle": False,
                "reporter_name": "QA Tester",
                "auto_assess": True,
            },
        )
        self.assertEqual(resp.status_code, 201, resp.text)
        inc = resp.json()
        recs = self.client.get(f"/api/incidents/{inc['id']}/ambulance-recommendations").json()
        amb_id = recs[0]["ambulance"]["id"]
        assigned = self.client.post(
            f"/api/incidents/{inc['id']}/assign-ambulance",
            json={"ambulance_id": amb_id, "actor": "QA Dispatcher"},
        )
        self.assertEqual(assigned.status_code, 200, assigned.text)
        return assigned.json()

    def _status_event_count(self, incident_id: int) -> int:
        inc = self.client.get(f"/api/incidents/{incident_id}").json()
        return sum(1 for e in inc["events"] if e["event_type"] == "STATUS_CHANGED")

    def test_01_valid_forward_transitions_create_one_event_each(self) -> None:
        inc = self._create_assigned_incident()
        iid = inc["id"]
        self.assertEqual(self._status_event_count(iid), 0)

        # AMBULANCE_ASSIGNED -> EN_ROUTE
        r1 = self.client.post(f"/api/incidents/{iid}/status", json={"status": "EN_ROUTE", "note": "Unit rolling"})
        self.assertEqual(r1.status_code, 200, r1.text)
        self.assertEqual(r1.json()["status"], "EN_ROUTE")
        self.assertEqual(r1.json()["assigned_ambulance"]["status"], "DISPATCHED")
        self.assertEqual(self._status_event_count(iid), 1)

        # EN_ROUTE -> ON_SCENE
        r2 = self.client.post(f"/api/incidents/{iid}/status", json={"status": "ON_SCENE", "note": "Arrived"})
        self.assertEqual(r2.status_code, 200, r2.text)
        self.assertEqual(r2.json()["status"], "ON_SCENE")
        self.assertEqual(r2.json()["assigned_ambulance"]["status"], "ON_SCENE")
        self.assertEqual(self._status_event_count(iid), 2)

        # ON_SCENE -> TRANSPORTING
        r3 = self.client.post(f"/api/incidents/{iid}/status", json={"status": "TRANSPORTING", "note": "To hospital"})
        self.assertEqual(r3.status_code, 200, r3.text)
        self.assertEqual(r3.json()["status"], "TRANSPORTING")
        self.assertEqual(r3.json()["assigned_ambulance"]["status"], "TRANSPORTING")
        self.assertEqual(self._status_event_count(iid), 3)

        # TRANSPORTING -> CLOSED
        r4 = self.client.post(f"/api/incidents/{iid}/status", json={"status": "CLOSED", "note": "Completed"})
        self.assertEqual(r4.status_code, 200, r4.text)
        self.assertEqual(r4.json()["status"], "CLOSED")
        self.assertEqual(r4.json()["assigned_ambulance"]["status"], "AVAILABLE")
        self.assertEqual(self._status_event_count(iid), 4)

    def test_02_duplicate_and_backward_transitions_rejected_without_events(self) -> None:
        inc = self._create_assigned_incident()
        iid = inc["id"]

        # Move to EN_ROUTE
        r = self.client.post(f"/api/incidents/{iid}/status", json={"status": "EN_ROUTE"})
        self.assertEqual(r.status_code, 200, r.text)
        count_after_en_route = self._status_event_count(iid)
        self.assertEqual(count_after_en_route, 1)

        # Duplicate EN_ROUTE -> EN_ROUTE rejected (409)
        dup1 = self.client.post(f"/api/incidents/{iid}/status", json={"status": "EN_ROUTE"})
        self.assertEqual(dup1.status_code, 409, dup1.text)
        self.assertEqual(self._status_event_count(iid), count_after_en_route)

        # Backward EN_ROUTE -> ASSESSED rejected (409)
        back1 = self.client.post(f"/api/incidents/{iid}/status", json={"status": "ASSESSED"})
        self.assertEqual(back1.status_code, 409, back1.text)
        self.assertEqual(self._status_event_count(iid), count_after_en_route)

        # Advance to ON_SCENE
        r2 = self.client.post(f"/api/incidents/{iid}/status", json={"status": "ON_SCENE"})
        self.assertEqual(r2.status_code, 200, r2.text)
        count_after_on_scene = self._status_event_count(iid)
        self.assertEqual(count_after_on_scene, 2)

        # Duplicate ON_SCENE -> ON_SCENE rejected (409)
        dup2 = self.client.post(f"/api/incidents/{iid}/status", json={"status": "ON_SCENE"})
        self.assertEqual(dup2.status_code, 409, dup2.text)
        self.assertEqual(self._status_event_count(iid), count_after_on_scene)

        # Backward ON_SCENE -> EN_ROUTE rejected (409)
        back2 = self.client.post(f"/api/incidents/{iid}/status", json={"status": "EN_ROUTE"})
        self.assertEqual(back2.status_code, 409, back2.text)
        self.assertEqual(self._status_event_count(iid), count_after_on_scene)

        # Advance to TRANSPORTING, then backward to ON_SCENE rejected (409)
        r3 = self.client.post(f"/api/incidents/{iid}/status", json={"status": "TRANSPORTING"})
        self.assertEqual(r3.status_code, 200, r3.text)
        back3 = self.client.post(f"/api/incidents/{iid}/status", json={"status": "ON_SCENE"})
        self.assertEqual(back3.status_code, 409, back3.text)
        self.assertEqual(self._status_event_count(iid), 3)

    def test_03_closed_incident_rejects_status_changes(self) -> None:
        incidents = self.client.get("/api/incidents").json()
        closed_inc = next(i for i in incidents if i["status"] == "CLOSED")
        before = self._status_event_count(closed_inc["id"])

        res = self.client.post(
            f"/api/incidents/{closed_inc['id']}/status",
            json={"status": "EN_ROUTE", "note": "Should fail"},
        )
        self.assertEqual(res.status_code, 400, res.text)
        self.assertEqual(self._status_event_count(closed_inc["id"]), before)


if __name__ == "__main__":
    unittest.main()
