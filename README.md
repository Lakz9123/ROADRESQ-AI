# ROADRESQ AI

**AI-Powered Road Accident Emergency Response & Coordination System**  
Built for the **IIT Madras CoERS Road Safety Hackathon** — *Theme 3: Emergency Care that Saves Crash Victims*.

> **IMPORTANT SAFETY & SIMULATION NOTICE:**  
> This prototype uses **clearly labelled fictional sample data** stored locally in SQLite (`backend/roadresq.db`). It does **NOT** dispatch real ambulances, reflect live hospital bed availability, provide medical diagnosis, or integrate with real emergency services.  
> **For real emergencies in India, call `112` (ERSS), `108` (Ambulance), `1033` (NHAI Highway Helpline), or `1073` (Road Accident Emergency Service).**

---

## Core Workflow

```
Accident Reported → Incident Assessment → Ambulance Assignment → Hospital Suggestion → Response Tracking → Incident Closure
```

Every transition and coordination action is persisted in SQLite with a timestamped audit timeline.

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons
- **Data Visualization:** Recharts
- **Interactive Maps:** Leaflet + OpenStreetMap
- **Backend:** Python FastAPI, Pydantic v2, SQLAlchemy 2.0
- **Database:** SQLite (auto-created and auto-seeded on first startup)

## Modules Included (10)

1. **Emergency Command Centre Dashboard** — KPIs, pipeline counters, priority/road charts, mini situation map, active queue, and recent audit log.
2. **Accident Reporting** — Validated form with interactive Leaflet pin picker, Chennai/IIT Madras corridor presets, hazard flags, and live priority score preview.
3. **Incident Management** — Searchable/filterable table + slide-over coordination drawer for assessment, ranked ambulance assignment, ranked hospital suggestion, status tracking, notes, closure, and deletion.
4. **AI Incident Priority Assessment** — Transparent, explainable 10-rule deterministic scoring workbench (`0–100`) with contribution bar chart, scenario presets, and one-click apply to active incidents.
5. **Ambulance Management** — Fictional ALS/BLS/Rescue unit fleet board, filters, status toggling, and add-unit modal.
6. **Hospital Management** — Simulated trauma-centre bed, ICU, ER bay, surgeon-on-call, and blood-bank monitor with capacity update & add-facility modals.
7. **Interactive Incident Map** — Full-viewport Leaflet map with custom SVG markers (pulsing ring for P1 Critical), layer toggles, priority filters, and dashed dispatch/transport route polylines.
8. **First Responder Assistance** — Interactive scene-safety checklist, India official helplines (`112`, `108`, `1033`, `1073`), Good Samaritan law note, DO/DON'T reminders, and copyable 112 call script generator.
9. **Analytics and Reports** — Interactive Recharts dashboard (status, priority, stacked road severity, hourly trend, hospital capacity), print view, and real **Export CSV Report** download from SQLite.
10. **About Project** — Hackathon alignment, Golden Hour workflow, architecture, explainability methodology, and safety disclosures.

---

## Project Structure

```
ROADRESQ-AI/
├── backend/
│   ├── app/
│   │   ├── main.py                # FastAPI entrypoint, CORS, auto-seed lifespan
│   │   ├── database.py            # SQLite SQLAlchemy engine & session
│   │   ├── models.py              # Incident, Ambulance, Hospital, IncidentEvent
│   │   ├── schemas.py             # Pydantic v2 validation schemas
│   │   ├── seed.py                # Fictional Chennai / IIT Madras demo seed data
│   │   ├── routers/               # REST API route modules
│   │   └── services/              # geo, priority_engine, coordination, analytics
│   ├── requirements.txt
│   └── roadresq.db                # Created automatically on startup
├── frontend/
│   ├── src/
│   │   ├── api.ts                 # Typed fetch API client
│   │   ├── types.ts               # Shared TypeScript interfaces
│   │   ├── utils.ts               # Badge styles, labels, presets, formatters
│   │   ├── components/            # Sidebar, TopBar, Badges, Stepper, LeafletMap
│   │   └── views/                 # All 10 functional application modules
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.ts             # Dev proxy /api -> http://127.0.0.1:8000
└── README.md
```

---

## Setup & Run Instructions

### 1. Start the Backend (FastAPI + SQLite)

From `e:\Desktop\ROADRESQ-AI\backend`:

```powershell
# Optional: create & activate a virtual environment
python -m venv .venv
.\.venv\Scripts\Activate.ps1

# Install dependencies
pip install -r requirements.txt

# Run the FastAPI server (auto-creates & seeds roadresq.db)
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

- API Health Check: http://127.0.0.1:8000/api/health
- Interactive Swagger Docs: http://127.0.0.1:8000/docs

### 2. Start the Frontend (React + Vite)

In a second terminal, from `e:\Desktop\ROADRESQ-AI\frontend`:

```powershell
npm install
npm run dev
```

- Open the application at: http://localhost:5173

> **Note:** On Windows, if `python` points to the Microsoft Store alias, use your installed Python binary path (for example `C:\Users\<you>\AppData\Local\Python\bin\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000`).

---

## Key Backend Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Service health & simulation flag |
| `GET` | `/api/dashboard/overview` | KPIs, active priority queue, recent timeline |
| `GET / POST` | `/api/incidents` | Search/filter/sort incidents or create new |
| `GET / PATCH / DELETE` | `/api/incidents/{id}` | Retrieve, update, or remove incident |
| `POST` | `/api/incidents/{id}/assess` | Run explainable rule-based triage engine |
| `GET` | `/api/incidents/{id}/ambulance-recommendations` | Rank available ambulances by ETA & type |
| `POST` | `/api/incidents/{id}/assign-ambulance` | Assign ambulance & update simulated status |
| `GET` | `/api/incidents/{id}/hospital-suggestions` | Rank hospitals by tier, capacity & ETA |
| `POST` | `/api/incidents/{id}/suggest-hospital` | Save suggested receiving hospital |
| `POST` | `/api/incidents/{id}/status` | Transition tracking status |
| `POST` | `/api/incidents/{id}/close` | Close case & release assigned unit |
| `POST` | `/api/incidents/{id}/notes` | Append operator audit note |
| `POST` | `/api/assessment/evaluate` | Standalone rule-based priority simulator |
| `GET / POST / PATCH` | `/api/ambulances` | Fleet listing, creation & status edits |
| `GET / POST / PATCH` | `/api/hospitals` | Simulated hospital capacity management |
| `GET` | `/api/map/layers` | Combined markers & dispatch route polylines |
| `GET` | `/api/first-responder/protocols` | Helplines, checklist & Good Samaritan note |
| `GET` | `/api/analytics/summary` | Aggregated chart metrics |
| `GET` | `/api/analytics/export-csv` | Download incidents CSV from SQLite |
