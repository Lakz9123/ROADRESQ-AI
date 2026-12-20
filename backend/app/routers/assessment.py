from __future__ import annotations

from fastapi import APIRouter

from ..schemas import PriorityAssessmentRequest, PriorityAssessmentResponse
from ..services.priority_engine import evaluate_priority

router = APIRouter(prefix="/api/assessment", tags=["Priority Assessment"])


@router.post("/evaluate", response_model=PriorityAssessmentResponse)
def run_assessment(payload: PriorityAssessmentRequest) -> PriorityAssessmentResponse:
    """Evaluate explainable rule-based incident priority without saving to DB."""
    return evaluate_priority(payload)
