"""Request bodies. Every request carries the CV itself: nothing is stored (D19, D23)."""
from __future__ import annotations

from pydantic import BaseModel, Field

from . import config


class CVInput(BaseModel):
    text: str = Field(..., min_length=20, max_length=config.MAX_CV_CHARS)
    added_skills: list[str] = Field(default_factory=list, max_length=100)
    removed_skills: list[str] = Field(default_factory=list, max_length=200)
    quiz: dict[str, float] = Field(default_factory=dict)


class JobFilters(BaseModel):
    query: str = ""
    family: str = ""
    remote: bool | None = None
    location: str = ""
    # Seniority scale 0 intern .. 4 lead. None = show all levels.
    # -1 = "up to one level above mine" (worked out from the CV).
    max_seniority: int | None = Field(None, ge=-1, le=4)


class MatchRequest(BaseModel):
    cv: CVInput
    filters: JobFilters = Field(default_factory=JobFilters)
    limit: int = Field(30, ge=1, le=200)


class JobRequest(BaseModel):
    cv: CVInput
    job_id: str


class WhatIfRequest(JobRequest):
    add_skills: list[str] = Field(default_factory=list, max_length=20)
    add_years: float = Field(0.0, ge=0, le=20)
    edu_level: int | None = Field(None, ge=0, le=5)


class PlanRequest(BaseModel):
    cv: CVInput
    job_ids: list[str] = Field(default_factory=list, max_length=100)
    top_n: int = Field(8, ge=1, le=20)


class MovesRequest(BaseModel):
    cv: CVInput
    n: int = Field(6, ge=1, le=15)
    code: str | None = None     # compare with one chosen occupation instead of the nearest
