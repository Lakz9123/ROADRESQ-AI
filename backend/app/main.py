from __future__ import annotations

from contextlib import asynccontextmanager
from typing import AsyncGenerator

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .database import Base, SessionLocal, engine
from .routers import (
    ambulances,
    analytics,
    assessment,
    first_responder,
    hospitals,
    incidents,
    map_data,
)
from .seed import seed_database


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="ROADRESQ AI API",
    description=(
        "IIT Madras CoERS Road Safety Hackathon — Theme 3 Prototype API. "
        "Uses clearly labelled FICTIONAL simulation data only. Not a live emergency dispatch system."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def generic_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error while processing simulation request.", "error": str(exc)},
    )


@app.get("/api/health", tags=["Health"])
def health_check() -> dict[str, object]:
    return {
        "status": "ok",
        "service": "ROADRESQ AI Backend",
        "simulation_mode": True,
        "emergency_number_india": "112",
    }


app.include_router(incidents.router)
app.include_router(assessment.router)
app.include_router(ambulances.router)
app.include_router(hospitals.router)
app.include_router(analytics.router)
app.include_router(map_data.router)
app.include_router(first_responder.router)
